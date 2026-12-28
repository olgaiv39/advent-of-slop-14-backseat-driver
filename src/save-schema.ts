import { wiperModes } from './cockpit';
import type { Wipers } from './cockpit';
import { apply, begin, conditions, endMinute, events, planned } from './engine';
import type { Settings, State } from './engine';
import { commission, fare, vehicles } from './economy';
import { languages } from './i18n';
import type { Language } from './i18n';
import { passengers, passengerFor, pool, responses } from './passengers';
import { canDrive, edgeBetween, hubs, pathGeometry, places, roads, route, routeAlong } from './roads';
import type { Place, Route } from './roads';
import { factors, weatherModes } from './weather';

export type Saved={
  version:1; lang:Language; state:State|null; original:State|null; config:Settings;
  reduced:boolean; wipers:Wipers; paused:boolean;
};
export type DecodedSave={kind:'valid'|'legacy'|'protected';value:Saved}|{kind:'damaged'|'unsupported'};
type Row=Record<string,unknown>;
const row=(value:unknown):value is Row=>typeof value==='object'&&value!==null&&!Array.isArray(value);
const finite=(value:unknown,min:number,max=Number.MAX_SAFE_INTEGER):value is number=>
  typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;
const integer=(value:unknown,min:number,max=Number.MAX_SAFE_INTEGER):value is number=>
  finite(value,min,max)&&Number.isSafeInteger(value);
const oneOf=<T extends string>(values:readonly T[],value:unknown):value is T=>
  typeof value==='string'&&values.some(item=>item===value);
const place=(value:unknown):value is Place=>typeof value==='string'&&Object.hasOwn(places,value);
const person=(value:unknown):value is number=>integer(value,0,passengers.length-1);
const bool=(value:unknown):value is boolean=>typeof value==='boolean';
const near=(a:number,b:number)=>Math.abs(a-b)<1e-7;
const same=(a:readonly unknown[],b:readonly unknown[])=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sum=<T>(values:T[],get:(x:T)=>number)=>values.reduce((total,x)=>total+get(x),0);
const routeShape=(value:unknown):value is Route=>row(value)&&Array.isArray(value.nodes)
  &&value.nodes.length>0&&value.nodes.every(place)&&new Set(value.nodes).size===value.nodes.length&&Array.isArray(value.streets)
  &&value.streets.length===value.nodes.length-1&&value.streets.every(x=>typeof x==='string')
  &&finite(value.km,0)&&finite(value.baseMinutes,0);

// These are the editable bounds from setup. Input steps do not constrain saved values.
export const economyBounds={
  unitPrice:[.05,30],efficiency:[.5,50],commission:[0,.5],wear:[0,5],rental:[0,600],base:[0,75],perKm:[.1,15],
} as const;
const phases=['offer','pickup','route','voice','receipt','dispatch','end'] as const;
const offsets=['tram','train','concert','closure','airport'] as const;
const actionsByPhase={
  offer:['accept','decline','end'],pickup:['meet','loop','cancel'],route:['fast','short'],
  voice:[...new Set(Object.values(responses).flat())],receipt:['next','end'],
  dispatch:['wait','shortBreak','tea','meal','end',...hubs.map(h=>'move:'+h)],
  end:[],
} satisfies Record<State['phase'],string[]>;
const actionNames=Object.values(actionsByPhase).flat();
// Less than 0.16 minutes is possible only for a few passenger transitions.
// Even a minimum-speed graph move for all 540 minutes fits in this budget.
const historyLimit=4096;
const maxSimpleRoadKm=sum(roads,r=>r.km);
const ledgerFields=['gross','tips','cancellation','commission','energy','wear','paid','unpaid','waiting','idle'] as const;

function settings(value:unknown):value is Settings {
  if(!row(value)||!integer(value.seed,-Number.MAX_SAFE_INTEGER)||!oneOf(weatherModes,value.mode)
    ||!place(value.start)||!oneOf(vehicles,value.vehicle)||!row(value.economy)
    ||!(value.itinerary===undefined||oneOf(['original','east-bank'],value.itinerary)))return false;
  const economy=value.economy;
  if(!Object.entries(economyBounds).every(([key,[min,max]])=>finite(economy[key],min,max)))return false;
  return value.weatherTuning===undefined||row(value.weatherTuning)
    &&Object.entries(value.weatherTuning).every(([mode,coefficients])=>Object.hasOwn(factors,mode)
      &&row(coefficients)&&Object.entries(coefficients).every(([name,n])=>Object.hasOwn(factors.clear,name)&&finite(n,.25,4)));
}

function validPolicy(value:unknown):value is State['policy'] {
  return Array.isArray(value)&&value.length<=historyLimit&&value.every(choice=>{
    if(!row(choice)||typeof choice.key!=='string')return false;
    const match=/^([a-z]+):(0|[1-9]\d*)$/.exec(choice.key);
    return match&&oneOf(phases,match[1])&&Number(match[2])<=passengers.length&&oneOf(actionsByPhase[match[1]],choice.action);
  });
}
function validLog(value:unknown,minimum:number,minute:number):value is State['log']{
  return Array.isArray(value)&&value.length<=historyLimit&&value.every(entry=>row(entry)&&finite(entry.minute,minimum,minute-minimum+1e-7)
    &&oneOf([...actionNames,'cancellation'],entry.action)&&(entry.person===null||person(entry.person)));
}

function trip(value:unknown,minimum:number):value is Omit<State['finished'][number],'net'>&{net?:unknown}{
  return row(value)&&person(value.id)&&(value.destination===undefined||place(value.destination))
    &&finite(value.gross,0)&&finite(value.tip,0)&&finite(value.rating,1,5)
    &&finite(value.km,0)&&finite(value.elapsed,minimum)&&bool(value.helpful)&&finite(value.demanding,0)
    &&(value.onTime===null||bool(value.onTime));
}
function rideShape(value:unknown):value is NonNullable<State['ride']>{
  return row(value)&&person(value.id)&&place(value.from)&&place(value.to)&&finite(value.quoted,0)&&finite(value.fareFactor,.25,4)
    &&routeShape(value.pickup)&&(value.trip===null||routeShape(value.trip))&&oneOf(['time','distance'],value.choice)
    &&finite(value.wait,0,24)&&finite(value.patience,0,100)&&(value.deadline===null||finite(value.deadline,0))
    &&finite(value.started,0)&&finite(value.costBefore,-Number.MAX_SAFE_INTEGER)
    &&finite(value.mood,-200,20)&&bool(value.advice);
}
function follows(nodes:readonly Place[],minute?:number){
  return nodes.slice(1).every((to,i)=>{
    const from=nodes[i]!;
    const edge=edgeBetween(from,to);
    return edge!==undefined&&(!edge.direction||edge.a===from)&&(minute===undefined||canDrive(edge,from,minute));
  });
}
function sameRoute(a:Route,b:Route){
  return same(a.nodes,b.nodes)&&same(a.streets,b.streets)&&near(a.km,b.km)&&near(a.baseMinutes,b.baseMinutes);
}

function checkRide(state:State,legacy:boolean){
  const {ride,phase,minute,location,settings:s}=state;
  if(!ride)return phase==='dispatch'||phase==='end';
  if(phase==='dispatch'||ride.started>minute+1e-7&&phase!=='end')return false;
  const passenger=passengerFor(ride.id,s.itinerary==='original');
  if(ride.id!==pool(s.seed)[state.index]?.id||ride.from!==passenger.pickup
    ||ride.to!==passenger.dest&&ride.to!==passenger.alternate)return false;
  if((phase==='pickup'||phase==='route'||phase==='voice')&&location!==ride.from)return false;
  if(phase!=='receipt'&&phase!=='end'){
    if(ride.to!==passenger.dest||ride.started>=endMinute||ride.costBefore<0
      ||ride.costBefore>state.ledger.energy+state.ledger.wear+1e-7)return false;
    if(s.itinerary!=='original'){
      const start={...state,minute:ride.started};
      const factor=conditions(start).factor;
      const priceFactor=factor.fare;
      const request=pool(s.seed)[state.index]!;
      const deadline=ride.id===0?37:ride.id===10?request.at+34:null;
      if(ride.deadline!==deadline||!near(ride.patience,passenger.patience/(1+(factor.impatience-1)*.54)))return false;
      const quotedRoute=route(ride.from,ride.to,ride.started,events(start),'distance');
      if(!near(ride.fareFactor,priceFactor)||!near(ride.quoted,fare(quotedRoute.km,priceFactor,s.economy)))return false;
    }
  }
  if(phase==='offer'){
    if(minute>=endMinute||ride.trip!==null||ride.wait!==0||ride.mood!==0||ride.advice||ride.choice!=='time'||!near(ride.started,minute)||!near(ride.costBefore,state.ledger.energy+state.ledger.wear)
      ||ride.pickup.nodes[0]!==location||ride.pickup.nodes.at(-1)!==ride.from)return false;
    const disruptions=events(state);
    const expected=routeAlong(ride.pickup.nodes,minute,disruptions);
    if(legacy&&!expected){
      const expanded=pathGeometry(ride.pickup.nodes);
      if(expanded.length===ride.pickup.nodes.length||!follows(expanded,minute))return false;
      ride.pickup=route(location,ride.from,minute,disruptions);
    }else if(!expected||!sameRoute(ride.pickup,expected)
      ||s.itinerary!=='original'&&!sameRoute(ride.pickup,route(location,ride.from,minute,disruptions)))return false;
  }
  if(phase==='voice'){
    if(!ride.trip||ride.trip.nodes[0]!==location||ride.trip.nodes.at(-1)!==ride.to)return false;
    const expected=routeAlong(ride.trip.nodes,minute,events(state));
    if(legacy&&!expected){
      const expanded=pathGeometry(ride.trip.nodes);
      if(expanded.length===ride.trip.nodes.length||!follows(expanded,minute))return false;
      ride.trip=planned(state,ride.choice);
    }else if(!expected||!sameRoute(ride.trip,expected)
      ||s.itinerary!=='original'&&!sameRoute(ride.trip,planned(state,ride.choice)))return false;
  }
  if((phase==='pickup'||phase==='route')&&ride.trip!==null)return false;
  return follows(pathGeometry(ride.pickup.nodes))&&(!ride.trip||follows(pathGeometry(ride.trip.nodes)));
}

function plausibleCosts(s:State){
  const {ledger:l,log,journeys,settings}=s;
  const {economy:{efficiency,unitPrice,wear},weatherTuning}=settings;
  const km=l.paid+l.unpaid;
  const base=efficiency*unitPrice/100;
  const accepted=log.filter(e=>e.action==='accept').length;
  const loops=log.filter(e=>e.action==='loop').length;
  const rounding=.005001*Math.max(log.length,journeys.length+2*passengers.length);
  const oldSignedDistance=s.phase==='end'&&Object.values(weatherTuning??{}).some(w=>(w.time??1)<1)
    ?accepted*.195:0;
  if(Math.abs(l.wear-km*wear)>rounding)return false;
  const energyLow=Math.min(km*.25,km*4)*base;
  const energyHigh=Math.max(km*.25,km*4)*base;
  const allowance=rounding+oldSignedDistance*3.75*base;
  if(l.energy<energyLow-allowance||l.energy>energyHigh+allowance)return false;
  // Original historical routes can contain earlier cartography and omit geometry.
  if(settings.itinerary==='original')return true;
  const deadheading=sum(journeys.filter(j=>!j.paid),j=>j.nodes.slice(1).reduce(
    (total,to,i)=>total+(edgeBetween(j.nodes[i]!,to)?.km??0),0));
  return l.unpaid>=deadheading-accepted*.195+loops*.57-1e-7
    &&l.unpaid<=deadheading+accepted*.78+loops*.76+1e-7;
}

function checkAccounting(s:State){
  const {ledger:l,finished,settings,index,ride,phase}=s;
  const ordered=pool(settings.seed).map(x=>x.id);
  if(new Set(finished.map(x=>x.id)).size!==finished.length||finished.length+s.cancelled>index+1)return false;
  const maxFare=(settings.economy.base+maxSimpleRoadKm*settings.economy.perKm)*4+.01;
  if(finished.some((trip,i)=>{
    const passenger=passengerFor(trip.id,settings.itinerary==='original');
    const order=ordered.indexOf(trip.id);
    return trip.gross>maxFare||trip.tip>trip.gross*.135+.01||trip.km>maxSimpleRoadKm
      ||order>index||order===index&&phase!=='receipt'&&phase!=='end'
      ||i>0&&ordered.indexOf(finished[i-1]!.id)>=order
      ||trip.destination!==undefined&&trip.destination!==passenger.dest&&trip.destination!==passenger.alternate;
  }))return false;
  if(phase==='receipt'){
    const completed=finished.at(-1);
    if(completed?.id===ride!.id){
      if(!near(completed.gross,ride!.quoted)||ride!.to!==s.location||!ride!.trip)return false;
    }else if(!s.cancelled||s.location!==ride!.from)return false;
  }
  return plausibleCosts(s)&&near(l.gross,sum(finished,t=>t.gross))&&near(l.tips,sum(finished,t=>t.tip))
    &&near(l.commission,sum(finished,t=>commission(t.gross,settings.economy)))&&near(l.paid,sum(finished,t=>t.km))
    &&near(s.quality,sum(finished,t=>t.rating))&&l.cancellation<=7*s.cancelled&&Number.isInteger(l.cancellation/7)
    &&ledgerFields.every(k=>!['waiting','idle'].includes(k)||l[k]<=Math.max(0,s.minute)+1e-7);
}

// Reconcile only an exact recorded trajectory. Policy replay can substitute
// decisions, and earlier game versions can use different geometry or rules.
function reproduceReportAccounting(s:State):State|null {
  if(s.log.length>320)return null;
  try{
    let replay=begin(s.settings);
    for(let i=0;i<s.log.length;){
      const {action}=s.log[i]!;
      if(action==='cancellation')return null;
      const next=apply(replay,action);
      if(next===replay||!next.log.slice(i).every((entry,j)=>{
        const saved=s.log[i+j];
        return saved&&entry.action===saved.action&&entry.person===saved.person&&near(entry.minute,saved.minute);
      }))return null;
      replay=next;
      i=next.log.length;
    }
    return replay.phase===s.phase&&replay.location===s.location&&replay.index===s.index
      &&near(replay.minute,s.minute)&&replay.cancelled===s.cancelled
      &&ledgerFields.every(k=>near(replay.ledger[k],s.ledger[k]))
      &&replay.finished.length===s.finished.length&&replay.finished.every((trip,i)=>{
        const saved=s.finished[i]!;
        return trip.id===saved.id&&trip.gross===saved.gross&&trip.tip===saved.tip&&near(trip.km,saved.km);
      })?replay:null;
  }catch{return null;}
}

function restoreReportAccounting(s:State,loss:unknown,contributions:unknown[]){
  const replay=s.finished.length||s.cancelled?reproduceReportAccounting(s):null;
  let protectedRecord=false;
  const restore=(stored:unknown,expected:number|null,min:number,preserveHistorical:boolean)=>{
    const value=finite(stored,min)?stored:null;
    const discrepant=expected!==null&&value!==null&&!near(expected,value);
    if(stored!==null&&value===null||discrepant)protectedRecord=true;
    if(discrepant&&preserveHistorical)return {value,status:'unavailable' as const};
    if(expected===null)return {value,status:'unavailable' as const};
    if(value===null||!near(expected,value))return {value:expected,status:'recovered' as const};
    return {value,status:undefined};
  };
  // An old itinerary may allocate costs differently even when the totals agree.
  const historical=s.settings.itinerary==='original';
  const cancellation=restore(loss,s.cancelled===0?0:replay?.ledger.cancellationLoss??null,0,historical&&s.cancelled>0);
  s.ledger={...s.ledger,cancellationLoss:cancellation.value};
  let trips:NonNullable<State['reportAccounting']>['trips'];
  s.finished=s.finished.map((trip,i)=>{
    const result=restore(contributions[i],replay?.finished[i]?.net??null,-Number.MAX_SAFE_INTEGER,historical);
    if(result.status==='unavailable')trips=result.status;
    else trips??=result.status;
    return {...trip,net:result.value};
  });
  delete s.reportAccounting;
  if(trips||cancellation.status)s.reportAccounting={trips,cancellation:cancellation.status};
  return protectedRecord;
}

function decodeState(value:unknown):{state:State;legacy:boolean;protected:boolean}|null {
  if(!row(value)||value.version!==1||!settings(value.settings)||!oneOf(phases,value.phase)
    ||!place(value.location)||!integer(value.index,0,passengers.length)
    ||!finite(value.fatigue,0,100)||!finite(value.stress,0,100)||!finite(value.quality,0,passengers.length*5)
    ||!integer(value.cancelled,0,passengers.length)||!row(value.ledger)
    ||!(value.ride===null||rideShape(value.ride)))return null;
  // The old access adjustment could produce losses in physical totals. Completed reports
  // can display those original figures with a qualification; ongoing rides need recovery.
  const minimum=value.phase==='end'?-1:0;
  const ledger=value.ledger;
  // Conservative bounds for twelve possible historical access adjustments.
  const historicalFloor={energy:-141,wear:-12,unpaid:-2.34,waiting:-2.42} as const;
  if(!finite(value.minute,minimum,1440)||!ledgerFields.every(k=>finite(ledger[k],value.phase==='end'&&k in historicalFloor
    ?historicalFloor[k as keyof typeof historicalFloor]:0))
    ||!Array.isArray(value.finished)||value.finished.length>passengers.length||!value.finished.every(x=>trip(x,minimum))
    ||!Array.isArray(value.journeys)||value.journeys.length>historyLimit||!value.journeys.every(j=>row(j)&&Array.isArray(j.nodes)&&j.nodes.length>1&&j.nodes.length<=Object.keys(places).length
      &&j.nodes.every(place)&&follows(pathGeometry(j.nodes))&&bool(j.paid)&&finite(j.minutes,0))
    ||!row(value.shifts))return null;
  const shifts=value.shifts;
  if(!offsets.every(k=>integer(shifts[k],-11,11)))return null;
  const legacy=value.settings.itinerary===undefined;
  const originalSettings=value.settings;
  const state={...value,settings:legacy?{...originalSettings,itinerary:'original'}:originalSettings} as State;
  if(!validLog(state.log,minimum,state.minute))return null;
  if(state.phase==='end'&&state.minute<endMinute&&state.log.at(-1)?.action!=='end')return null;
  if(!checkRide(state,legacy)||!checkAccounting(state))return null;
  const protectedReport=restoreReportAccounting(state,ledger.cancellationLoss,value.finished.map(trip=>trip.net));
  const logged=state.log.filter(x=>x.action!=='cancellation');
  let index=0;
  const aligned=validPolicy(state.policy)&&state.policy.length===logged.length&&state.policy.every((choice,i)=>{
    const matches=choice.key.endsWith(':'+index)&&choice.action===logged[i]?.action;
    if(choice.action==='decline'||choice.action==='next')index++;
    return matches;
  });
  const incomplete=state.replayIncomplete===true||!aligned;
  if(incomplete){
    state.replayIncomplete=true;
    if(!validPolicy(state.policy))state.policy=[];
  }
  const accounting=state.phase==='end'&&(ledgerFields.some(k=>state.ledger[k]<0)||state.minute<0||state.finished.some(t=>t.elapsed<0));
  if(accounting)state.historicalAccounting=true;
  return {state,legacy,protected:incomplete||accounting||protectedReport};
}

function sameScenario(current:State,original:State){
  const {seed,start,itinerary,vehicle,economy,weatherTuning}=current.settings;
  const other=original.settings;
  return seed===other.seed&&start===other.start&&itinerary===other.itinerary&&vehicle===other.vehicle
    &&(Object.keys(economyBounds) as (keyof typeof economyBounds)[]).every(k=>economy[k]===other.economy[k])
    &&Object.entries(factors).every(([mode,defaults])=>{
      const w=mode as keyof typeof factors;
      return (Object.keys(defaults) as (keyof typeof defaults)[]).every(k=>weatherTuning?.[w]?.[k]===other.weatherTuning?.[w]?.[k]);
    });
}

export function decodeSave(raw:string):DecodedSave {
  try{
    const value:unknown=JSON.parse(raw);
    if(!row(value))return {kind:'damaged'};
    if(value.version!==1)return {kind:value.version===undefined?'damaged':'unsupported'};
    const current=value.state===null?null:decodeState(value.state);
    const history=value.original==null?null:decodeState(value.original);
    const historicReport=history?.state.phase==='end'?history.state:null;
    const currentDamaged=value.state!==null&&!current;
    const draft=settings(value.config)?value.config:null;
    const recoverable=current?.state??(currentDamaged?historicReport:null);
    if(!recoverable&&(currentDamaged||!draft))return {kind:'damaged'};
    const original=current&&historicReport&&sameScenario(current.state,historicReport)?historicReport:null;
    const badPreferences=!oneOf(languages,value.lang)
      ||value.reduced!==undefined&&!bool(value.reduced)||value.paused!==undefined&&!bool(value.paused)
      ||value.wipers!==undefined&&!oneOf(wiperModes,value.wipers);
    const protectedRecord=currentDamaged||!draft||badPreferences||current?.protected||history?.protected||value.original!=null&&!original;
    return {
      kind:protectedRecord?'protected':current?.legacy||history?.legacy?'legacy':'valid',
      value:{version:1,lang:oneOf(languages,value.lang)?value.lang:'en',state:recoverable,original,
        config:draft??recoverable!.settings,reduced:bool(value.reduced)?value.reduced:false,
        wipers:oneOf(wiperModes,value.wipers)?value.wipers:'intermittent',paused:bool(value.paused)?value.paused:false},
    };
  }catch{return {kind:'damaged'};}
}
