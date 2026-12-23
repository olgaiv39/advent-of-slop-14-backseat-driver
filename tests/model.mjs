import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite=await createServer({server:{middlewareMode:true,watch:null},appType:'custom'});
after(()=>vite.close());
const economy=await vite.ssrLoadModule('/src/economy.ts');
const model=await vite.ssrLoadModule('/src/engine.ts');
const weather=await vite.ssrLoadModule('/src/weather.ts');
const people=await vite.ssrLoadModule('/src/passengers.ts');
const routes=await vite.ssrLoadModule('/src/roads.ts');
const voice=await vite.ssrLoadModule('/src/voice.ts');
const persistence=await vite.ssrLoadModule('/src/persistence.ts');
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
