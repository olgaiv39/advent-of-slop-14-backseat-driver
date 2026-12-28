import { test } from 'node:test';
import assert from 'node:assert/strict';

export async function registerIntegrity(vite, {model,economy,persistence,routes,voice,config,simulate}){
  const key='five-stars-warsaw-v1';
  const saveShape=(state,original=null)=>({version:1,lang:'en',state,original,config,reduced:true,wipers:'normal',paused:false});
  const read=(state,original)=>persistence.decodeSave(JSON.stringify(saveShape(state,original)));
  const storage=(raw=null)=>{
    let readError=false,writeError=false;
    const port={getItem:k=>{assert.equal(k,key);if(readError)throw Error('read');return raw;},
      setItem:(k,value)=>{assert.equal(k,key);if(writeError)throw Error('quota');raw=value;}};
    return {port,readError:v=>readError=v,writeError:v=>writeError=v,bytes:()=>raw,replace:v=>raw=v};
  };

  test('D14-17-01 / 05 / 07: reject broken live, route and historical data while preserving a sound shift',()=>{
    const s=model.begin(config);
    assert.deepEqual(read(s).value.state,s);
    for(const broken of [
      {...s,ride:null},{...s,location:'missing'},{...s,journeys:null},
      {...s,ride:{...s.ride,pickup:{...s.ride.pickup,nodes:[]}}},
      {...s,ride:{...s.ride,pickup:{...s.ride.pickup,km:-4}}},
      {...s,ride:{...s.ride,pickup:{...s.ride.pickup,nodes:['central','airport']}}},
      {...s,phase:'end'},
    ])assert.equal(read(broken).kind,'damaged');
    assert.equal(model.apply({...s,ride:null},'accept').log.length,0);
    const end=simulate(s);
    assert.equal(read({...end,ledger:{...end.ledger,gross:end.ledger.gross+7}}).kind,'damaged');
    const invalidOriginal=read(end,{...end,ledger:null});
    assert.equal(invalidOriginal.kind,'protected');
    assert.deepEqual(invalidOriginal.value.state,end);
    assert.equal(invalidOriginal.value.original,null);
    assert.equal(read(end,end).kind,'valid');
    const historyOnly=read({...s,ride:null},end);
    assert.equal(historyOnly.kind,'protected');
    assert.deepEqual(historyOnly.value.state,end);
    assert.equal(historyOnly.value.original,null);
    const noPolicy=read({...end,policy:[null]});
    assert.equal(noPolicy.kind,'protected');
    assert.equal(noPolicy.value.state.replayIncomplete,true);
    assert.deepEqual(noPolicy.value.state.ledger,end.ledger);
  });

  test('legacy route migration is stable and preserves finances and decisions',()=>{
    let s=model.begin({...config,start:'nowy',itinerary:'original'});
    for(let i=0;i<60&&(s.phase!=='offer'||s.ride.id!==5);i++){
      s=model.apply(s,s.phase==='offer'?'decline':'wait');
    }
    assert.equal(s.ride.id,5);
    const original=s;
    s=structuredClone(s);
    delete s.settings.itinerary;
    s.ride.pickup={nodes:['nowy','stadium'],streets:['Most Poniatowskiego'],km:2.65,baseMinutes:8};
    const out=read(s);
    assert.equal(out.kind,'legacy');
    assert.equal(out.value.state.settings.itinerary,'original');
    assert.deepEqual(out.value.state.ride.pickup,routes.route('nowy','stadium',s.minute,model.events(s)));
    assert.deepEqual(out.value.state.ledger,original.ledger);
    assert.deepEqual(out.value.state.policy,original.policy);
    assert.deepEqual(read(out.value.state).value.state,out.value.state);
  });

  test('D14-17-02 / 03 / 06: unavailable read, stale update/deletion and failed write protect existing bytes',()=>{
    const s=saveShape(model.begin(config));
    const bytes=JSON.stringify(s);
    const io=storage(bytes);
    io.readError(true);
    const first=persistence.openCheckpoint(()=>io.port);
    assert.equal(first.status.kind,'unavailable');
    io.readError(false);
    assert.equal(first.write({...s,lang:'pl'}),'conflict');
    assert.equal(io.bytes(),bytes);
    assert.equal(first.retry().kind,'valid');
    const other=persistence.openCheckpoint(()=>io.port);
    assert.equal(other.write({...s,lang:'ru'}),'saved');
    assert.equal(first.write(s),'conflict');
    io.replace(null);
    assert.equal(first.write(s),'conflict');
    assert.equal(io.bytes(),null);
    const checkpoint=persistence.openCheckpoint(()=>io.port);
    io.writeError(true);
    assert.equal(checkpoint.write(s),'failed');
    assert.equal(io.bytes(),null);
    io.writeError(false);
    assert.equal(checkpoint.write(s),'saved');
  });

  test('replacement consent is bound to the reviewed record and can be retried after quota failure',()=>{
    const io=storage('broken!\n');
    const s=saveShape(model.begin(config));
    const checkpoint=persistence.openCheckpoint(()=>io.port);
    const consent=checkpoint.consent();
    assert.equal(consent.raw,'broken!\n');
    assert.equal(checkpoint.write(s),'protected');
    io.replace('new external bytes');
    assert.equal(checkpoint.replace(s,consent),'conflict');
    assert.equal(io.bytes(),'new external bytes');
    const updated=checkpoint.consent();
    io.writeError(true);
    assert.equal(checkpoint.replace(s,updated),'failed');
    assert.equal(io.bytes(),'new external bytes');
    io.writeError(false);
    assert.equal(checkpoint.replace(s,updated),'saved');
    assert.equal(JSON.parse(io.bytes()).state.phase,'offer');
    assert.equal(checkpoint.replace(s,updated),'conflict');
  });

  test('raw backups preserve ordinary bytes and malformed UTF-16 units',async()=>{
    assert.equal(await persistence.backupBlob('invalid!\n').text(),'invalid!\n');
    const odd=await persistence.backupBlob('a\ud800').arrayBuffer();
    const view=new DataView(odd);
    assert.deepEqual([view.getUint16(0,true),view.getUint16(2,true),view.getUint16(4,true)],[0xfeff,97,0xd800]);
  });

  test('D14-17-04: same-stop physical accounting stays nonnegative and ordinary faster pickups are preserved',()=>{
    for(const vehicle of economy.vehicles)for(const mode of ['clear','rain','heavy','snow'])for(const factor of [.25,1,4]){
      const settings={...config,mode,vehicle,economy:{...economy.profiles[vehicle]},weatherTuning:{[mode]:{time:factor}}};
      const s=model.apply(model.begin(settings),'accept');
      assert(s.minute>=0 && s.ledger.unpaid>=0 && s.ledger.energy>=0 && s.ledger.wear>=0);
      if(factor<=1)assert.equal(s.ledger.unpaid,0);
      const real=model.begin({...settings,start:'onz'});
      const distance=real.ride.pickup.km+.26*(factor-1);
      const driven=model.apply(real,'accept');
      assert.equal(driven.ledger.unpaid,distance);
    }
  });

  test('closing prevents new work and accepted rides settle exactly once through overtime',()=>{
    const offer=model.begin({...config,start:'onz'});
    const late={...offer,minute:539.999,ride:{...offer.ride,started:539.999,pickup:routes.route('onz','central',539.999,[])}};
    assert(!model.actions({...late,minute:540}).includes('accept'));
    assert(!model.actions({...late,minute:540,phase:'dispatch',ride:null}).includes('wait'));
    const pickup=model.apply(late,'accept');
    assert(pickup.minute>540 && pickup.phase==='pickup');
    assert.equal(read(pickup).kind,'valid');
    const cancelled=model.apply(pickup,'cancel');
    assert.equal(cancelled.cancelled,1);
    assert.equal(model.apply(cancelled,'cancel'),cancelled);
    const route=model.apply(pickup,'meet');
    assert(route.minute>pickup.minute);
    const pickupBeforeClosing={...pickup,minute:539.999,ride:{...pickup.ride,started:538}};
    const waitingOvertime=model.apply(pickupBeforeClosing,'meet');
    assert(waitingOvertime.minute>540 && waitingOvertime.phase==='route');
    assert(waitingOvertime.ledger.waiting>pickup.ledger.waiting);
    const voice=model.apply(route,'fast');
    assert.equal(read(voice).kind,'valid');
    const receipt=model.apply(voice,'explain');
    assert.equal(receipt.finished.length,1);
    assert(receipt.minute>voice.minute);
    assert.equal(model.apply(receipt,'explain'),receipt);
    const end=model.apply(receipt,'next');
    assert.equal(end.phase,'end');
    assert.equal(end.minute,receipt.minute);
    assert.equal(model.totals(end).hourly,economy.cents(model.totals(end).net*60/end.minute));
  });

  test('D14-17-08: report counts matched, substitute and unused decisions independently',()=>{
    const s=simulate(model.begin(config));
    const same=model.policyReplay(s,'clear');
    assert.equal(same.matched,s.policy.length);
    assert.equal(same.substituted,0);
    assert.equal(same.unused,0);
    const result=model.policyReplay(s,'snow');
    assert.equal(result.substituted,result.fallbacks.length);
    assert.equal(result.matched+result.substituted,result.shift.policy.length);
    assert(result.substituted>0);
  });

  test('D14-17-09: concurrent starts and callbacks from stopped recognition do not issue commands',async()=>{
    let release;
    const availability=new Promise(resolve=>{release=resolve;});
    const instances=[];
    class Recognition {
      static available(){return availability;}
      processLocally=false;
      constructor(){instances.push(this);}
      start(){}
      stop(){}
    }
    const oldWindow=globalThis.window;
    globalThis.window={SpeechRecognition:Recognition};
    try{
      const commands=[];
      const v=new voice.Voice(command=>{commands.push(command);return true;},()=>{});
      const a=v.start('en'), b=v.start('pl');
      release('available');
      await Promise.all([a,b]);
      assert.equal(instances.length,1);
      const callback=instances[0].onresult;
      v.stop();
      callback({resultIndex:0,results:[[{transcript:'one'}]]});
      assert.deepEqual(commands,[]);
    }finally{globalThis.window=oldWindow;}
  });

  test('historical physical credits stay visible in a protected completed report',()=>{
    const historical=model.begin({...config,weatherTuning:{clear:{time:.25}}});
    const complete=model.apply(model.apply(model.apply(historical,'accept'),'cancel'),'end');
    complete.minute=-.151125;
    complete.ledger.unpaid=-.195;
    complete.ledger.waiting=-.151125;
    complete.ledger.energy=-.10;
    complete.ledger.wear=-.07;
    complete.log[1].minute=complete.minute;
    complete.log[2].minute=complete.minute;
    const result=read(complete);
    assert.equal(result.kind,'protected');
    assert.equal(result.value.state.historicalAccounting,true);
    assert.deepEqual(result.value.state.ledger,complete.ledger);
    assert.deepEqual(model.totals(result.value.state),model.totals(complete));
  });

  test('D14-17-10: paused visual travel ignores a hidden frame gap',async()=>{
    const {Cockpit}=await vite.ssrLoadModule('/src/cockpit.ts');
    const before={document:globalThis.document,Image:globalThis.Image,requestAnimationFrame:globalThis.requestAnimationFrame};
    const callbacks=[];
    Object.assign(globalThis,{document:{hidden:false},Image:class {},requestAnimationFrame:fn=>callbacks.push(fn)});
    try{
      const view=new Cockpit();
      view.canvas={dataset:{}};view.ctx={};view.w=500;view.h=240;view.paint=()=>{};
      view.drive({nodes:['central','onz'],paid:false,minutes:3});
      const tick=time=>callbacks.shift()(time);
      tick(1000);tick(1100);
      const progress=view.progress;
      assert(progress>0);
      view.paused=true;document.hidden=true;tick(2000);
      document.hidden=false;view.paused=false;tick(20000);
      assert.equal(view.progress,progress);
      tick(20100);
      assert(view.progress>progress&&view.progress<1);
    }finally{Object.assign(globalThis,before);}
  });

  test('D14-17-11: a rejected clipboard operation has localized feedback',async()=>{
    const before=Object.fromEntries(['HTMLElement','customElements','document','location','navigator'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
    const nodes=[];
    let Badge;
    class Element {
      constructor(){this.listeners={};nodes.push(this);}
      append(){}
      setAttribute(){}
      getAttribute(name){return name==='day'?'14':'Backseat driver';}
      attachShadow(){return new Element();}
      addEventListener(name,fn){this.listeners[name]=fn;}
    }
    const nav={clipboard:{writeText:async()=>{}}};
    for(const [key,value] of Object.entries({HTMLElement:Element,
      customElements:{define(name,klass){assert.equal(name,'advent-badge');Badge=klass;}},
      document:{createElement:()=>new Element(),createElementNS:()=>new Element(),addEventListener(){},title:'Day 14',documentElement:{lang:'pl'}},
      location:{origin:'http://127.0.0.1',pathname:'/day14/'},navigator:nav})){
      Object.defineProperty(globalThis,key,{configurable:true,value});
    }
    try{
      await vite.ssrLoadModule('/src/badge.ts');
      new Badge().connectedCallback();
      const copy=nodes.find(node=>node.textContent==='Copy link');
      await copy.listeners.click();
      assert.equal(copy.textContent,'Link copied');
      nav.clipboard.writeText=async()=>{throw new Error('denied');};
      await copy.listeners.click();
      assert.equal(copy.textContent,'Nie udało się skopiować');
      let failOld;
      nav.clipboard.writeText=()=>new Promise((_,reject)=>{failOld=reject;});
      const old=copy.listeners.click();
      nav.clipboard.writeText=async()=>{};
      await copy.listeners.click();
      failOld(Error('late failure'));
      await old;
      assert.equal(copy.textContent,'Link copied');
    }finally{
      for(const [key,descriptor] of Object.entries(before)){
        if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
      }
    }
  });

}
