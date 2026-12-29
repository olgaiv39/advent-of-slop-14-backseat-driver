import { test } from 'node:test';
import assert from 'node:assert/strict';

export async function registerMaintenance(vite,{model,persistence,config,simulate,economy,routes}){
  const report=await vite.ssrLoadModule('/src/report.ts');
  const i18n=await vite.ssrLoadModule('/src/i18n.ts');
  const play=(settings,actions)=>actions.reduce((s,a)=>{
    assert(model.actions(s).includes(a),a);
    return model.apply(s,a);
  },model.begin(settings));
  const rides=['accept','meet','fast','follow','end'];
  const one=play(config,rides);
  const cancel=play({...config,start:'onz'},['accept','cancel','end']);
  const shape=(state,original=null)=>({version:1,lang:'en',state,original,config:state.settings,reduced:true,wipers:'normal',paused:false});
  const read=(state,original)=>persistence.decodeSave(JSON.stringify(shape(state,original)));
  const html=(state,lang='en',original=null)=>report.reportMarkup(state,lang,original,'clear',null);
  const amount=(text,label)=>new RegExp(`<dt>${label}</dt><dd>([^<]*)</dd>`).exec(text)?.[1];
  const rounded=x=>Math.round((x+Number.EPSILON)*100)/100;

  test('completed shift duration uses localized minutes below one hour and preserves earnings',()=>{
    const cases=[
      [0,'0 h','0 godz.','0 ч'],
      [0.0001,'<0.1 min','<0,1 min','<0,1 мин'],
      [2.5704,'2.6 min','2,6 min','2,6 мин'],
      [15,'15 min','15 min','15 мин'],
      [30,'30 min','30 min','30 мин'],
      [45,'45 min','45 min','45 мин'],
      [59.99,'59.9 min','59,9 min','59,9 мин'],
      [60,'1 h','1 godz.','1 ч'],
      [315,'5.3 h','5,3 godz.','5,3 ч'],
      [555,'9.3 h','9,3 godz.','9,3 ч'],
    ];
    for(const [minute,...expected] of cases){
      const state={...one,minute};
      const {net,hourly}=model.totals(state);
      assert.equal(hourly,minute?rounded(net*60/minute):0);
      for(const [i,lang] of ['en','pl','ru'].entries()){
        const markup=html(state,lang);
        assert.equal(amount(markup,i18n.t(lang,'duration'))?.replace('&lt;','<'),expected[i],`${minute} minutes in ${lang}`);
        assert.equal(amount(markup,i18n.t(lang,'net')),i18n.money(lang,net));
        assert.equal(amount(markup,i18n.t(lang,'hourly')),i18n.money(lang,hourly));
      }
    }
  });

  test('English ride and qualifying-rating counts inflect independently in the report',()=>{
    const expected=[
      [[],null],
      [[5],'1 ride, earned 1 rating'],
      [[3],'1 ride, earned 0 ratings'],
      [[5,3],'2 rides, earned 1 rating'],
      [[5,4.5,3],'3 rides, earned 2 ratings'],
      [[3,4],'2 rides, earned 0 ratings'],
    ];
    for(const [ratings,text] of expected){
      const state={...one,finished:ratings.map(rating=>({...one.finished[0],rating}))};
      const phrase=i18n.shiftSummary('en',state);
      if(text===null)assert.equal(phrase,i18n.t('en','summaryQuiet'));
      else assert.equal(phrase,`You completed ${text} of 4.5 or better, and drove 0 km without a passenger.`);
      assert(html(state).includes(phrase));
      if(ratings.length){
        const high=ratings.filter(rating=>rating>=4.5).length;
        assert.equal(i18n.shiftSummary('pl',state),`Ukończone kursy: ${ratings.length}. Ocen co najmniej 4,5: ${high}. Bez pasażera: 0 km.`);
        assert.equal(i18n.shiftSummary('ru',state),`Завершено поездок: ${ratings.length}. Оценок от 4,5: ${high}. Пробег без пассажира: 0 км.`);
      }
    }
  });

  test('recorded decisions reconstruct corrupted report details without changing the shift total or raw save',()=>{
    for(const [field,control,mutate] of [
      ['net',one,(s,x)=>{s.finished[0].net=x;}],
      ['cancellationLoss',cancel,(s,x)=>{s.ledger.cancellationLoss=x;}],
      ['cancellationLoss',one,(s,x)=>{s.ledger.cancellationLoss=x;}],
    ]){
      const expected=field==='net'?control.finished[0].net:control.ledger.cancellationLoss;
      for(const value of [20000,rounded(expected+.01),'3.14',{},undefined]){
        const edited=structuredClone(control);
        mutate(edited,value);
        const raw=JSON.stringify(shape(edited));
        let stored=raw;
        const checkpoint=persistence.openCheckpoint(()=>({getItem:()=>stored,setItem:(_,text)=>{stored=text;}}));
        assert.equal(checkpoint.status.kind,'protected',field);
        const {state:restored}=checkpoint.status.value;
        assert.equal(field==='net'?restored.finished[0].net:restored.ledger.cancellationLoss,expected);
        assert.deepEqual(model.totals(restored),model.totals(control));
        assert(html(restored).includes(i18n.t('en','supplementaryRecovered')));
        assert.equal(checkpoint.write(checkpoint.status.value),'protected');
        assert.equal(stored,raw);
        assert.deepEqual(read(restored).value.state,control);
      }
    }
  });

  test('unverifiable historical supplement is qualified and withheld independently of aggregates',()=>{
    const state=structuredClone(cancel);
    state.log=state.log.filter(row=>row.action!=='cancel');
    state.ledger.cancellationLoss=42;
    const restored=read(state).value.state;
    assert.equal(restored.ledger.cancellationLoss,42);
    assert.deepEqual(model.totals(restored),model.totals(cancel));
    for(const lang of ['en','pl','ru']){
      const markup=html(restored,lang);
      assert.equal(amount(markup,i18n.t(lang,'cancelLoss')),'—');
      assert(markup.includes(i18n.t(lang,'supplementaryUnavailable')));
    }
    const earlier=structuredClone(one);
    earlier.log=earlier.log.filter(row=>row.action!=='follow');
    earlier.finished[0].net=42;
    const snapshot=read(one,earlier).value.original;
    assert.equal(snapshot.finished[0].net,42);
    const markup=html(snapshot);
    assert.equal(amount(markup,'Most profitable ride'),'—');
    assert.equal(amount(markup,'Least profitable ride'),'—');
    assert.deepEqual(model.totals(snapshot),model.totals(one));
    assert.deepEqual(read(one,snapshot).value.original,snapshot);
    const comparisonRows=s=>/<tbody>.*<\/tbody>/.exec(report.compareMarkup(s,one,'en',null))?.[0];
    assert(comparisonRows(one));
    assert.equal(comparisonRows(snapshot),comparisonRows(one));

    const old=play({...config,itinerary:'original'},rides);
    old.finished[0].net=42;
    const historical=read(old);
    assert.equal(historical.kind,'protected');
    assert.equal(historical.value.state.finished[0].net,42);
    assert.equal(amount(html(historical.value.state),'Most profitable ride'),'—');
  });

  test('genuine booked costs, paid and negative contributions survive across profiles, repeats and legacy migration',()=>{
    for(const vehicle of ['petrol','hybrid','electric']){
      const settings={...config,vehicle,economy:{...economy.profiles[vehicle],wear:4.995,rental:250}};
      const s=play(settings,rides);
      const trip=s.finished[0];
      assert(trip.net<0);
      assert(model.totals(s).net<0);
      assert.equal(s.ledger.unpaid,0);
      const e=settings.economy;
      const km=trip.km;
      const wear=rounded(km*e.wear);
      const energy=rounded(km*e.efficiency/100*e.unitPrice);
      const cut=rounded(trip.gross*e.commission);
      assert.equal(trip.net,rounded(trip.gross+trip.tip-cut-(energy+wear)));
      assert.equal(model.totals(s).net,rounded(trip.gross+trip.tip-cut-energy-wear-e.rental));
      assert.deepEqual(read(read(s).value.state).value.state,s);
      assert.equal(amount(html(s),'Most profitable ride'),`Iga · ${i18n.money('en',trip.net)}`);
      const c=play({...settings,start:'onz'},['accept','cancel','end']);
      assert(c.ledger.cancellationLoss>0&&c.finished.length===0);
      assert.equal(rounded(c.ledger.cancellationLoss),rounded(c.ledger.wear+c.ledger.energy));
      assert.deepEqual(read(c).value.state,c);
    }
    const original=play({...config,itinerary:'original'},rides);
    const legacy=structuredClone(original);
    delete legacy.settings.itinerary;
    const restored=read(legacy,legacy);
    assert.equal(restored.kind,'legacy');
    assert.deepEqual(restored.value.state,original);
    assert.deepEqual(restored.value.original,original);
    assert.equal(model.comparePolicy(restored.value.state,'clear').historyMatches,true);
    assert.deepEqual(read(restored.value.state,restored.value.original).value.original,original);
    const full=simulate(model.begin(config));
    assert.deepEqual(read(full).value.state,full);
  });

  test('overtime report keeps actual earnings with incomplete supplemental history',()=>{
    const offer=model.begin({...config,start:'onz'});
    offer.minute=539.999;
    offer.ride.started=offer.minute;
    offer.ride.pickup=routes.route('onz','central',offer.minute,[]);
    const state=['accept','meet','fast','explain','next'].reduce((s,a)=>model.apply(s,a),offer);
    assert(state.minute>model.endMinute&&state.phase==='end');
    const restored=read(state).value.state;
    assert.deepEqual(model.totals(restored),model.totals(state));
    assert.equal(model.totals(restored).hourly,rounded(model.totals(state).net*60/state.minute));
    assert(html(restored).includes('id="shift-overtime"'));
    assert.equal(amount(html(restored),'Most profitable ride'),'—');
  });

  test('PNG and HTML share the short duration and reconstructed or withheld cancellation costs',async()=>{
    const documentBefore=globalThis.document, imageBefore=globalThis.Image, windowBefore=globalThis.window;
    const paint=[];
    const gradient={addColorStop(){}};
    const context=new Proxy({
      canvas:{width:525,height:382},
      fillText(...args){paint.push(args);},
      createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,measureText:()=>({width:10}),
    },{get(target,key){return target[key]??(()=>{});}});
    globalThis.Image=class { decode(){return Promise.resolve();} };
    globalThis.window={devicePixelRatio:1};
    globalThis.document={createElement:()=>({
      getContext:()=>context,
      toBlob(done){done(null);},
    })};
    try{
      for(const contextLost of [false,true]){
        const edited=structuredClone(cancel);
        edited.ledger.cancellationLoss=20000;
        if(contextLost)edited.log=edited.log.filter(row=>row.action!=='cancel');
        const state={...read(edited).value.state,minute:2.5704};
        for(const lang of ['en','pl','ru']){
          paint.length=0;
          let ownershipChecks=0;
          assert.equal(await report.exportReport(state,lang,()=>++ownershipChecks===1),false);
          const label=paint.find(([text])=>text===i18n.t(lang,'cancelLoss'));
          assert(label);
          const figure=paint.find(([,x,y])=>x===label[1]+231&&y===label[2])?.[0];
          assert.equal(figure,amount(html(state,lang),i18n.t(lang,'cancelLoss')));
          assert.equal(figure,contextLost?'—':i18n.money(lang,cancel.ledger.cancellationLoss));
          const durationLabel=paint.find(([text])=>text===i18n.t(lang,'duration'));
          assert(durationLabel);
          assert.equal(paint.find(([,x,y])=>x===durationLabel[1]+231&&y===durationLabel[2])?.[0],
            amount(html(state,lang),i18n.t(lang,'duration')));
          assert(paint.some(([text,y])=>text===i18n.t(lang,contextLost?'supplementaryUnavailable':'supplementaryRecovered')&&y===75));
        }
      }
    }finally{
      globalThis.document=documentBefore;
      globalThis.Image=imageBefore;
      globalThis.window=windowBefore;
    }
  });
}
