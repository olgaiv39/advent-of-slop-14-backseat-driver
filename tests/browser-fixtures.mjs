import assert from 'node:assert/strict';
import { createServer } from 'vite';

export async function browserFixtures(){
  const vite=await createServer({server:{middlewareMode:true,watch:null,ws:false},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom'});
  try{
    const engine=await vite.ssrLoadModule('/src/engine.ts');
    const economy=await vite.ssrLoadModule('/src/economy.ts');
    const roads=await vite.ssrLoadModule('/src/roads.ts');
    const people=await vite.ssrLoadModule('/src/passengers.ts');
    const {decodeSave}=await vite.ssrLoadModule('/src/save-schema.ts');
    const seed=141217;
    const settings=(start='central',mode='clear',itinerary='east-bank',override={})=>
      ({seed,start,mode,itinerary,vehicle:'hybrid',economy:{...economy.profiles.hybrid},...override});
    const save=(state,reduced=true)=>({version:1,lang:'en',state,original:null,config:state.settings,reduced,wipers:'intermittent',paused:false});
    const seek=(id,config)=>{
      let s=engine.begin(config);
      for(let i=0;i<30&&s.phase!=='end';i++){
        if(s.phase==='offer'&&s.ride.id===id)return s;
        s=engine.apply(s,s.phase==='offer'?'decline':'wait');
      }
      return null;
    };
    const accepted=(s)=>s&&engine.apply(s,'accept');
    const arrivals={};
    for(const [pickup,id,start,mode] of [['praga',10,'targowa','clear'],['koneser',9,'koneser','clear'],['stadium',5,'stadium','heavy']]){
      const offer=seek(id,settings(start,mode));
      const s=accepted(offer);
      assert.equal(s?.phase,'pickup');
      assert.equal(s.location,pickup);
      arrivals[pickup]=save(s);
    }
    const crossing={};
    for(const deck of ['bridge-gd','bridge-wz','bridge-siek']){
      for(const origin of Object.keys(roads.places)){
        for(const [id,p] of people.passengers.entries()){
          const s=seek(id,settings(origin));
          if(!s||!roads.travelLegs(s.ride.pickup.nodes).some(leg=>leg.deck===deck)||accepted(s)?.phase!=='pickup')continue;
          crossing[deck]={data:save(s,false),destination:p.pickup};
          break;
        }
        if(crossing[deck])break;
      }
      assert(crossing[deck],deck);
    }
    let old;
    for(let n=0;n<40;n++){
      const s=seek(5,settings('nowy','clear','original',{seed:n}));
      if(s?.ride.pickup.nodes.join()==='nowy,ponwest,poneast,stadium'&&accepted(s)?.phase==='pickup'){old=s;break;}
    }
    assert(old);
    delete old.settings.itinerary;
    old.ride.pickup={nodes:['nowy','stadium'],streets:['Most Poniatowskiego'],baseMinutes:8,km:2.65};
    const overtime=engine.begin(settings('onz'));
    overtime.minute=539.999;
    overtime.ride.started=overtime.minute;
    overtime.ride.pickup=roads.route('onz','central',overtime.minute,[]);
    const current=accepted(overtime);
    assert(current.minute>540 && current.phase==='pickup');
    const early=engine.apply(engine.begin(settings()),'end');
    const fixtures={arrivals,crossing,legacy:save(old,false),approaching:save(seek(10,settings('targowa')),false),
      overtime:save(current),negativeAccess:save(engine.begin(settings('central','clear','east-bank',{weatherTuning:{clear:{time:.25}}}))),
      incomplete:save({...early,policy:[null]}),offer:save(engine.begin(settings())),validPickup:save(accepted(engine.begin(settings())))};
    for(const f of [...Object.values(arrivals),...Object.values(crossing).map(x=>x.data),fixtures.approaching,
      fixtures.overtime,fixtures.negativeAccess,fixtures.offer,fixtures.validPickup]){
      assert.equal(decodeSave(JSON.stringify(f)).kind,'valid',`${f.state.location} ${f.state.phase}`);
    }
    assert.equal(decodeSave(JSON.stringify(fixtures.legacy)).kind,'legacy');
    assert.equal(decodeSave(JSON.stringify(fixtures.incomplete)).kind,'protected');
    return fixtures;
  }finally{await vite.close();}
}
