import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite=await createServer({server:{middlewareMode:true,watch:null,ws:false},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom'});
const economy=await vite.ssrLoadModule('/src/economy.ts');
const model=await vite.ssrLoadModule('/src/engine.ts');
const weather=await vite.ssrLoadModule('/src/weather.ts');
const people=await vite.ssrLoadModule('/src/passengers.ts');
const routes=await vite.ssrLoadModule('/src/roads.ts');
const voice=await vite.ssrLoadModule('/src/voice.ts');
const persistence=await vite.ssrLoadModule('/src/persistence.ts');
const junction=await vite.ssrLoadModule('/src/wilenski-traffic.ts');
const config={mode:'clear',seed:141217,start:'central',vehicle:'petrol',economy:{...economy.profiles.petrol}};
const simulate=(s)=>{
  for(let i=0;i<240&&s.phase!=='end';i++){
    const options=model.actions(s);
    const preference={offer:'accept',pickup:'meet',route:'fast',voice:'explain',receipt:'next',dispatch:'wait'}[s.phase];
    s=model.apply(s,options.includes(preference)?preference:options.includes('tea')?'tea':options[0]);
  }
  assert.equal(s.phase,'end');
  return s;
};

test('quotes, commission, energy costs and margins are arithmetically consistent',()=>{
  const e={...config.economy,rental:40};
  const l=economy.initialLedger();
  assert.equal(economy.fare(10,1.3,e),54.6);
  assert.equal(economy.commission(54.6,e),12.01);
  assert.equal(economy.energyExpense(10,1.1,e),5.91);
  economy.distance(l,10,true,1.1,e);economy.distance(l,4,false,1,e);
  Object.assign(l,{gross:54.6,commission:12.01,tips:5,cancellation:7});
  assert.equal(l.paid,10);assert.equal(l.unpaid,4);
  assert.deepEqual(economy.earnings(l,120,e),{rental:40,net:1.77,hourly:.89});
});
test('all fixed weather coefficients and dynamic weather interpolation are correct',()=>{
  assert.equal(weather.factors.clear.fare,1);
  assert.equal(weather.factors.rain.demand,1.4);
  assert.equal(weather.factors.heavy.time,1.5);
  assert.equal(weather.factors.snow.energy,1.3);
  assert.equal(weather.factors.snow.impatience,1.8);
  assert.equal(weather.factors.rain.fatigue,1.1);
  const a=weather.weatherSchedule('dynamic',141217);
  const onset=a[1].minute;
  assert.equal(weather.weatherAt('dynamic',141217,onset).factor.fare,1);
  assert(weather.weatherAt('dynamic',141217,onset+10).factor.fare>1);
  assert.equal(weather.weatherAt('dynamic',141217,530).weather,'fog');
  assert.equal(weather.weatherAt('snow',0,0,{snow:{fare:2.4}}).factor.fare,2.4);
});
test('bridge and closure routing stays connected over the actual road graph',()=>{
  const p=routes.route('konst','stadium',110,[]);
  assert(p.streets.some(x=>x.startsWith('Most')));
  const detour=routes.route('nowy','wisla',190,['closure']);
  assert(detour.nodes.length>2);
  assert.equal(new Set(people.pool(config.seed).map(x=>x.id)).size,12);
});
test('shift duration, both distances and net operating account include unpaid work',()=>{
  const s=simulate(model.begin(config));
  assert.equal(s.minute,540);
  assert(s.finished.length>=8);
  assert(s.ledger.paid>0&&s.ledger.unpaid>0&&s.ledger.idle>0&&s.ledger.waiting>0);
  assert(model.totals(s).net<s.ledger.gross+s.ledger.tips);
  assert.equal(model.totals(s).hourly,economy.cents(model.totals(s).net/9));
});
test('a same-weather replay is deterministic; weather comparisons preserve unrelated streams',()=>{
  const original=simulate(model.begin(config));
  const identical=model.policyReplay(original,'clear');
  assert.deepEqual(identical.shift,original);
  assert.equal(identical.fallbacks.length,0);
  const snowy=model.policyReplay(original,'snow');
  assert.deepEqual(snowy.shift.shifts,original.shifts);
  assert.deepEqual(people.pool(snowy.shift.settings.seed),people.pool(original.settings.seed));
  assert.notEqual(model.totals(snowy.shift).hourly,model.totals(original).hourly);
  assert(snowy.shift.finished.length!==original.finished.length||snowy.shift.ledger.energy!==original.ledger.energy);
});
test('rest makes a fatigued driver eligible again and prevents exhausted pickups',()=>{
  let s=model.begin(config);s={...s,phase:'dispatch',ride:null,fatigue:88};
  assert(!model.actions(s).includes('wait'));
  assert(!model.actions(s).some(a=>a.startsWith('move:')));
  const rest=model.apply(s,'tea');
  assert.equal(rest.minute-s.minute,14);
  assert(rest.fatigue<82&&model.actions(rest).includes('wait'));
});
test('passenger motivations change reactions and unsafe options remain unavailable',()=>{
  const seed=config.seed,p=people.passengers;
  assert(people.reaction(p[8],'quiet',seed,8,1).mood>people.reaction(p[8],'explain',seed,8,1).mood);
  assert(people.reaction(p[0],'follow',seed,0,1).mood>people.reaction(p[2],'follow',seed,2,1).mood);
  assert(people.reaction(p[0],'check',seed,0,1.5).mood<people.reaction(p[0],'check',seed,0,1).mood);
  assert.deepEqual(people.responses.speed,['safe','check','quiet']);
});
test('saved game restoration keeps exact state and language',()=>{
  const storage=new Map();
  globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
  const original={version:1,lang:'pl',state:model.apply(model.begin(config),'accept'),original:null,config,reduced:true,wipers:'fastWipe',paused:false};
  persistence.save(original);
  assert.deepEqual(persistence.load(),original);
  storage.set('five-stars-warsaw-v1','invalid json');
  assert.equal(persistence.load(),null);
});
test('spoken numbers and commands resolve in all interface languages',()=>{
  assert.equal(voice.commandFor('number one.'),'1');
  assert.equal(voice.commandFor('Numer trzy'),'3');
  assert.equal(voice.commandFor('Номер четыре'),'4');
  assert.equal(voice.commandFor('быстрые дворники'),'wipers:fastWipe');
  assert.equal(voice.commandFor('totally unrelated sentence'),null);
});

test('all mapped stops remain reachable across the expanded network',()=>{
  const stops=Object.keys(routes.places);
  for(const minute of [0,119,120,190,309,509]){
    for(const from of stops)for(const to of stops){
      const trip=routes.route(from,to,minute,['closure','concert']);
      assert.equal(trip.nodes[0],from);
      assert.equal(trip.nodes.at(-1),to);
      assert(trip.nodes.slice(1).every((n,i)=>routes.canDrive(routes.edgeBetween(trip.nodes[i],n),trip.nodes[i],minute)));
    }
  }
  for(const edge of routes.roads){
    const from=routes.places[edge.a],to=routes.places[edge.b];
    assert(edge.km>=Math.hypot((from.lon-to.lon)*68.2,(from.lat-to.lat)*111.2),edge.street);
  }
  assert.equal(new Set(routes.startingAreas.map(stop=>routes.places[stop].art)).size,routes.startingAreas.length);
});
test('river crossings, car access and the concert detour match the mapped roads',()=>{
  const sideOfRiver=([lon,lat])=>{
    const i=routes.river.findIndex(([,y])=>y<=lat);
    const [a,y1]=routes.river[i-1],[b,y2]=routes.river[i];
    return Math.sign(lon-(a+(b-a)*(lat-y1)/(y2-y1)));
  };
  const crossings=routes.roads.filter(e=>e.kind==='bridge');
  assert.equal(crossings.length,6);
  assert.equal(new Set(crossings.map(e=>e.deck)).size,6);
  for(const road of routes.roads){
    const coords=routes.edgeGeometry(road.a,road.b);
    const banks=coords.flatMap(([lon,lat],i)=>{
      if(!i)return [sideOfRiver([lon,lat])];
      const [x,y]=coords[i-1];
      return Array.from({length:10},(_,step)=>sideOfRiver([x+(lon-x)*(step+1)/10,y+(lat-y)*(step+1)/10]));
    });
    assert.equal(new Set(banks).size,road.kind==='bridge'?2:1,road.street);
  }
  const tunnel=routes.edgeBetween('bankowy','wzwest');
  assert(!routes.canDrive(tunnel,'bankowy',119));
  assert(routes.canDrive(tunnel,'bankowy',120));
  const ramp=routes.edgeBetween('wisla','wzwest');
  assert(routes.canDrive(ramp,'wisla',30));
  assert(!routes.canDrive(ramp,'wzwest',300));
  assert(!routes.edgeBetween('targowa','zabkowska'));
  assert.equal(routes.otherCrossings.length,3);
  const fastest=routes.route('stadium','konst',295,['concert']);
  const shortest=routes.route('stadium','konst',295,['concert'],'distance');
  assert(fastest.streets.includes('Most Świętokrzyski'));
  assert(shortest.streets.includes('Most Poniatowskiego'));
  assert(fastest.baseMinutes<shortest.baseMinutes&&fastest.km>shortest.km);
  const via=routes.viaBridge('konst','targowa',75,[],'bridge-wz');
  assert(via.streets.includes('Most Śląsko-Dąbrowski'));
  assert(via.streets.some(x=>x.includes('Nowy Zjazd')));
  assert.equal(routes.viaBridge('praga','central',70,[],'bridge-wz'),null);
  const deck=routes.travelLegs(fastest.nodes).find(leg=>leg.deck);
  assert.equal(deck.deck,'bridge');
});
test('east-bank requests reuse the existing dispatch slots and update the trip ledger',()=>{
  let s=model.begin(config);
  for(let i=0;i<200&&s.ride?.id!==11&&s.phase!=='end';i++){
    const choices=model.actions(s);
    let preferred={offer:'accept',pickup:'loop',route:'fast',voice:'explain',receipt:'next',dispatch:'wait'}[s.phase];
    if(s.phase==='offer'&&[9,10].includes(s.ride.id))preferred='decline';
    s=model.apply(s,choices.includes(preferred)?preferred:choices.includes('tea')?'tea':choices[0]);
  }
  assert.equal(s.ride?.from,'zabkowska');
  assert.equal(s.ride.to,'bialo');
  const before=s.ledger;
  for(const choice of ['accept','meet','fast','follow'])s=model.apply(s,choice);
  assert.equal(s.location,'bialo');
  assert.equal(s.finished.at(-1).destination,'bialo');
  assert(s.ledger.paid>before.paid&&s.ledger.unpaid>before.unpaid);
  assert.equal(economy.cents(s.ledger.gross-before.gross),s.finished.at(-1).gross);
});
test('legacy saves repair pending road geometry while retaining the original itinerary and ledger',()=>{
  // Build an internally consistent historical stop and retain representative old map geometry.
  let legacy;
  for(let seed=0;seed<64;seed++){
    let trial=model.begin({...config,start:'nowy',seed,itinerary:'original'});
    for(let i=0;i<70&&!(trial.phase==='offer'&&trial.ride.id===5);i++){
      const options=model.actions(trial);
      const preferred={offer:trial.ride?.id===1?'accept':'decline',pickup:'meet',route:'fast',voice:'explain',receipt:'next',dispatch:'wait'}[trial.phase];
      trial=model.apply(trial,options.includes(preferred)?preferred:options[0]);
    }
    if(trial.ride?.id===5&&trial.ledger.gross>0&&trial.ride.pickup.nodes.join()==='nowy,ponwest,poneast,stadium'){
      legacy=trial;
      break;
    }
  }
  assert(legacy);
  assert.equal(legacy.ride.id,5);
  assert(legacy.ledger.gross>0);
  delete legacy.settings.itinerary;
  legacy.ride.pickup={nodes:['nowy','stadium'],streets:['Most Poniatowskiego'],km:2.65,baseMinutes:8};
  legacy.journeys.unshift({nodes:['wisla','praga','north'],paid:true,minutes:20});
  const store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  persistence.save({version:1,lang:'ru',state:legacy,original:null,config,reduced:true,wipers:'normal',paused:false});
  const restored=persistence.load().state;
  assert.equal(restored.settings.itinerary,'original');
  assert.equal(restored.ride.quoted,legacy.ride.quoted);
  assert.deepEqual(restored.ledger,legacy.ledger);
  assert.deepEqual(restored.journeys,legacy.journeys);
  assert.deepEqual(restored.ride.pickup.nodes,['nowy','ponwest','poneast','stadium']);
  assert.deepEqual(routes.pathGeometry(legacy.journeys[0].nodes),['wisla','swietwest','swieteast','kijowska','targowa','praga','gdeast','north']);
  assert.equal(people.passengerFor(11,true).pickup,'nowy');
});

test('Targowa traffic stays in its corridor and clears the junction before conflicting signals',()=>{
  const sizes={tram:2.28,bus:2.52,car:1.82};
  function footprint(vehicle,{front,rear}){
    const dx=front[0]-rear[0],dz=front[1]-rear[1],length=Math.hypot(dx,dz);
    const side=[-dz/length,dx/length],half=sizes[vehicle.kind]/2;
    const points=[front,rear].flatMap(([x,z])=>[-1,1].map(sign=>[x+sign*side[0]*half,z+sign*side[1]*half]));
    return {points,axes:[[dx/length,dz/length],side]};
  }
  function overlap(a,b){
    return [...a.axes,...b.axes].every(([x,z])=>{
      const p=a.points.map(([u,v])=>x*u+z*v),q=b.points.map(([u,v])=>x*u+z*v);
      return Math.max(...p)>Math.min(...q)+.01&&Math.max(...q)>Math.min(...p)+.01;
    });
  }
  const spans=({front,rear},lo,hi)=>Math.max(front[1],rear[1])>=lo&&Math.min(front[1],rear[1])<=hi;
  assert(junction.taxiLane[0][0]-junction.railMedian[0][0]>6);
  for(let step=0;step<junction.cycleSeconds*20;step++){
    const t=step/20,phase=junction.phaseAt(t),vehicles=junction.trafficAt(t),walkers=junction.crossingAt(t);
    if(walkers.length)assert.equal(phase,'walk');
    for(const [i,v] of vehicles.entries()){
      for(const section of v.sections){
        for(const other of vehicles.slice(i+1)){
          assert(!other.sections.some(q=>overlap(footprint(v,section),footprint(other,q))),v.id+' / '+other.id+' at '+t);
        }
        if(walkers.length)assert(!spans(section,59.2,63),v.id+' at pedestrian crossing');
        if(!spans(section,55,74))continue;
        assert((v.kind==='tram'?['through-trams','turning-tram','clear']:['road','amber']).includes(phase),v.id+' under '+phase);
      }
    }
  }
  for(const [time,id] of [[5,'north-tram'],[8,'south-tram'],[16,'turn-tram'],[45,'bus-in']]){
    assert(junction.trafficAt(time).some(v=>v.id===id&&v.stopped),id+' dwell');
  }
  assert(junction.trafficAt(16).filter(v=>v.kind==='tram'&&!v.stopped).length>=2);
});

const {registerIntegrity}=await import('./integrity.mjs');
await registerIntegrity(vite,{model,economy,persistence,routes,voice,config,simulate});
const {registerReview}=await import('./review.mjs');
await registerReview(vite,{model,persistence,config,simulate});
const {registerMaintenance}=await import('./maintenance.mjs');
await registerMaintenance(vite,{model,persistence,config,simulate,economy,routes});
after(()=>vite.close());
