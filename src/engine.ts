import { activeEvents, hubs, places, route, viaBridge } from './roads';
import type { Place,Route,TrafficEvent } from './roads';
import { commission, distance, earnings, fare, initialLedger, cents } from './economy';
import type { Economy,Ledger,Vehicle } from './economy';
import { pool, passengerFor, reaction, responses } from './passengers';
import type { Response } from './passengers';
import { randomAt, weatherAt } from './weather';
import type { WeatherMode,WeatherTuning } from './weather';

export const endMinute=540;
export const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export type Settings={seed:number; mode:WeatherMode;start:Place;vehicle:Vehicle;economy:Economy;weatherTuning?:WeatherTuning;itinerary?:'original'|'east-bank'};
export type Phase='offer'|'pickup'|'route'|'voice'|'receipt'|'dispatch'|'end';
export type Action='accept'|'decline'|'meet'|'loop'|'cancel'|'fast'|'short'|Response|'next'|'wait'|'shortBreak'|'tea'|'meal'|'end'|`move:${Place}`;
export type Pay={id:number;destination?:Place;gross:number; tip:number;rating:number;net:number|null;km:number; elapsed:number;helpful:boolean;demanding:number; onTime:boolean|null};
export type Journey={nodes:Place[];paid:boolean;minutes:number};
export type Log={minute:number;action:Action|'cancellation';person:number|null};
export type Choice={key:string; action:Action};
export type Ride={
 id:number;from:Place;to:Place;quoted:number;fareFactor:number;pickup:Route;trip:Route|null;choice:'time'|'distance';wait:number;
 patience:number;deadline:number|null;started:number;costBefore:number;mood:number;advice:boolean;
};
export type State={
  version:1;replayIncomplete?:true;historicalAccounting?:true;settings:Settings; phase:Phase; minute:number; location:Place; index:number;ride:Ride|null;
  reportAccounting?:{trips?:'recovered'|'unavailable'; cancellation?:'recovered'|'unavailable'};
  ledger:Ledger;fatigue:number;stress:number;quality:number;cancelled:number;finished:Pay[];
  journeys:Journey[]; log:Log[]; policy:Choice[]; shifts:Record<TrafficEvent,number>;
};
export const policyKey=(s:State)=>s.phase+':'+s.index;
export const conditions=(s:State)=>weatherAt(s.settings.mode,s.settings.seed,s.minute,s.settings.weatherTuning);
export const events=(s:State)=>activeEvents(s.minute,s.shifts);

const time=(s:State,minutes:number,kind:'drive'|'waiting'|'idle'|'rest')=>{
  const factor=conditions(s).factor;
  if(kind==='rest'||kind==='idle')minutes=Math.max(0,Math.min(minutes,endMinute-s.minute));
  s.minute+=minutes;
  if(kind==='idle'||kind==='rest')s.ledger.idle+=minutes;
  if(kind==='waiting')s.ledger.waiting+=minutes;
  const fatigue=kind==='drive'?minutes*.34*factor.fatigue:kind==='waiting'?minutes*.14:kind==='idle'?minutes*.045:0;
  s.fatigue=clamp(s.fatigue+fatigue,0,100);
  if(kind==='drive')s.stress=clamp(s.stress+minutes*.16+(factor.time-1)*minutes*.2,0,100);
};
const drive=(s:State,r:Route,paid:boolean,accessKm=0)=>{
  const segment=conditions(s).factor;
  const minutes=(r.baseMinutes+accessKm*3.1)*segment.time;
  distance(s.ledger,r.km+accessKm,paid,segment.energy,s.settings.economy);
  if(r.nodes.length>1)s.journeys.push({nodes:r.nodes,paid,minutes});
  s.location=r.nodes.at(-1)!;
  time(s,minutes,'drive');
};
const cost=(s:State)=>s.ledger.energy+s.ledger.wear;
export function begin(settings:Settings):State {
  const {seed}=settings;
  const s:State={version:1,settings:{...structuredClone(settings),itinerary:settings.itinerary??'east-bank'},phase:'dispatch',minute:0,location:settings.start,index:0,ride:null,
    ledger:initialLedger(),fatigue:11,stress:5,quality:0,cancelled:0,finished:[],journeys:[],log:[],policy:[],
    shifts:{tram:0,train:0,concert:0,closure:0,airport:0}};
  (Object.keys(s.shifts) as TrafficEvent[]).forEach((key,i)=>s.shifts[key]=Math.floor(randomAt(seed,3,i)*23)-11);
  offer(s);
  return s;
}
function offer(s:State){
  if(s.minute>=endMinute||s.fatigue>=82){s.ride=null;s.phase=s.minute>=endMinute?'end':'dispatch';return;}
  const entry=pool(s.settings.seed)[s.index];
  if(!entry){time(s,Math.max(0,endMinute-s.minute),'idle');s.ride=null;s.phase='end';return;}
  const p=passengerFor(entry.id,s.settings.itinerary==='original');
  const weather=conditions(s).factor;
  const search=(s.index===0?0:(6+randomAt(s.settings.seed,1,s.index)*10)/(places[s.location].demand*weather.demand));
  const idle=Math.max(0,entry.at-s.minute,search);
  time(s,Math.min(idle,Math.max(0,endMinute-s.minute)),'idle');
  if(s.minute>=endMinute){s.ride=null;s.phase='end';return;}
  const pickup=route(s.location,p.pickup,s.minute,events(s));
  const trip=route(p.pickup,p.dest,s.minute,events(s),'distance');
  const condition=conditions(s).factor;
  if(s.minute+(pickup.baseMinutes+trip.baseMinutes+5)*condition.time+13>endMinute){
    time(s,endMinute-s.minute,'idle');s.ride=null;s.phase='end';return;
  }
  s.ride={id:entry.id,from:p.pickup,to:p.dest,quoted:fare(trip.km,condition.fare,s.settings.economy),fareFactor:condition.fare,pickup,trip:null,choice:'time',wait:0,
    patience:p.patience/(1+(condition.impatience-1)*.54),deadline:entry.id===0?37:entry.id===10?entry.at+34:null,started:s.minute,costBefore:cost(s),mood:0,advice:false};
  s.phase='offer';
}
export const planned=(s:State,choice:'time'|'distance')=>{
  const r=s.ride!;
  return route(s.location,r.to,s.minute,events(s),choice);
};
export const pickupExtra=(s:State)=>{
  const p=passengerFor(s.ride!.id,s.settings.itinerary==='original');
  const pickup=s.ride!.pickup;
  const adjustment=(p.issue==='exit'||p.issue==='airport'||p.issue==='wrong'?.26:.08)*(conditions(s).factor.time-1);
  // Faster conditions can still shorten a real approach, within its distance and duration.
  return Math.max(adjustment,-Math.min(pickup.km,pickup.baseMinutes/3.1))||0;
};
export function actions(s:State):Action[]{
  const p=s.ride?passengerFor(s.ride.id,s.settings.itinerary==='original'):undefined;
  if(s.phase==='offer'&&s.minute>=endMinute||s.phase==='dispatch'&&s.minute>=endMinute)return ['end'];
  if(['offer','pickup','route','voice','receipt'].includes(s.phase)&&!p)return [];
  if(s.phase==='dispatch'&&s.ride)return [];
  switch(s.phase){
    case 'offer':return [...(s.fatigue<82?['accept' as const]:[]),'decline','end'];
    case 'pickup':return p?.issue==='none'?['meet','cancel']:['meet','loop','cancel'];
    case 'route':return ['fast','short'];
    case 'voice': return p?responses[p.prompt]:[];
    case 'receipt':return ['next','end'];
    case 'dispatch':return [...(s.fatigue<82?['wait' as const,...hubs.filter(h=>h!==s.location).map(h=>`move:${h}` as const)]:[]),'shortBreak','tea','meal','end'];
    case 'end':return [];
  }
}
function cancel(s:State,passengerCancelled:boolean){
  const r=s.ride!;
  const credit=passengerCancelled&&s.minute-r.started>=9?7:0;
  s.ledger.cancellation+=credit;
  if(s.ledger.cancellationLoss!==null)s.ledger.cancellationLoss+=Math.max(0,cost(s)-r.costBefore-credit);
  s.cancelled++;
  if(passengerCancelled)s.log.push({minute:s.minute,action:'cancellation',person:r.id});
  s.phase='receipt';
  s.stress=clamp(s.stress+3,0,100);
}
export function apply(state:State,action:Action):State {
  if(!actions(state).includes(action))return state;
  const s=structuredClone(state);
  const r=s.ride;
  const original=s.settings.itinerary==='original';
  const p=r?passengerFor(r.id,original):undefined;
  s.policy.push({key:policyKey(s),action});
  s.log.push({minute:s.minute,action,person:r?.id??null});
  if(action==='end'){s.phase='end';return s;}
  if(s.phase==='offer'&&r&&p){
    if(action==='decline'){s.index++;s.ride=null;s.phase='dispatch';time(s,2,'idle');}
    else{
      drive(s,r.pickup,false,pickupExtra(s));
      const impatience=conditions(s).factor.impatience;
      const elapsed=s.minute-r.started;
      s.ledger.waiting+=elapsed;
      const risk=clamp((elapsed-r.patience+4)/34,0,.92);
      if(elapsed>r.patience*1.72||randomAt(s.settings.seed,1,s.index+60)<risk){
        time(s,2,'waiting');cancel(s,true);
      }else{
        r.mood=elapsed===0?0:-.013*elapsed*p.urgency*impatience;
        s.phase='pickup';
      }
    }
  }else if(s.phase==='pickup'&&r&&p){
    if(action==='cancel')cancel(s,false);
    else{
      const issue=p.issue;
      const factor=conditions(s).factor;
      const waiting=issue==='none'?1.5:action==='loop'?(issue==='wrong'?2.4:3.1):(issue==='event'?8:issue==='wrong'?6:4.7);
      if(action==='loop'){
        const km=issue==='wrong'?.76:.57;
        distance(s.ledger,km,false,factor.energy,s.settings.economy);
        time(s,km*3*factor.time,'drive');
      }
      r.wait=waiting*(1+(factor.time-1)*.65);
      time(s,r.wait,'waiting');
      r.mood+=(action==='loop'&&issue==='wrong'?.27:issue==='bags'&&action==='meet'?.18:0)-r.wait*.025*p.urgency*factor.impatience;
      s.phase='route';
    }
  }else if(s.phase==='route'&&r){
    r.choice=action==='short'?'distance':'time';
    r.trip=planned(s,r.choice);
    s.phase='voice';
  }else if(s.phase==='voice'&&r&&p){
    const weather=conditions(s);
    const chosen=action as Response;
    const rx=reaction(p,chosen,s.settings.seed,r.id,weather.factor.impatience);
    r.mood+=rx.mood;
    s.stress=clamp(s.stress+rx.stress,0,100);
    time(s,rx.minutes,'waiting');
    let final=planned(s,r.choice);
    const quickest=planned(s,'time');
    const shortest=planned(s,'distance');
    const proposed=!original&&r.id===2?'bridge-wz':!original&&r.id===5?'bridge':null;
    const suggested=proposed&&(chosen==='follow'||chosen==='check')?viaBridge(s.location,r.to,s.minute,events(s),proposed):null;
    if(chosen==='follow'&&proposed){
      final=suggested??quickest;
      r.advice=Boolean(suggested&&suggested.baseMinutes<Math.max(quickest.baseMinutes,shortest.baseMinutes)+.01&&suggested.nodes.join()!==shortest.nodes.join());
      r.mood+=r.advice?.23:-.12;
      if(!suggested)time(s,1.3,'waiting');
    } else if(chosen==='follow'){
      final=p.advice?quickest:shortest;
      if(p.advice){r.advice=true;r.mood+=.23;}
      else {time(s,4.7*weather.factor.time,'waiting');r.mood-=.20;}
    } else if(chosen==='check'){
      final=quickest;
      r.advice=proposed
        ?Boolean(suggested&&suggested.nodes.join()===quickest.nodes.join()&&shortest.baseMinutes-quickest.baseMinutes>.5)
        :p.advice&&(p.prompt==='bridge'||p.prompt==='shortcut')&&quickest.baseMinutes<=shortest.baseMinutes;
    } else if(chosen==='change'&&p.alternate){
      r.to=p.alternate;
      final=planned(s,r.choice);
      r.quoted=fare(planned(s,'distance').km,r.fareFactor,s.settings.economy);
    }
    drive(s,final,true);
    const elapsed=s.minute-r.started;
    const late=Math.max(0,elapsed-r.patience*2.15);
    const missed=r.deadline===null?0:Math.max(0,s.minute-r.deadline);
    const raw=4.47+r.mood-late*.023*p.urgency*weather.factor.impatience-Math.min(.62,missed*.045)-Math.max(0,s.fatigue-60)*.014;
    const rating=cents(clamp(raw,1,5));
    const tip=rating>=4.05&&randomAt(s.settings.seed,4,r.id+50)<p.tip*(rating/5)?cents(r.quoted*(.045+p.tip*.09)):0;
    const cut=commission(r.quoted,s.settings.economy);
    s.ledger.gross+=r.quoted;s.ledger.tips+=tip;s.ledger.commission+=cut;
    s.quality+=rating;
    s.finished.push({id:r.id,destination:r.to,gross:r.quoted,tip,rating,net:cents(r.quoted+tip-cut-cost(s)+r.costBefore),
      km:final.km,elapsed,helpful:r.advice,demanding:late*.06+p.confidence+p.urgency+(5-rating),onTime:r.deadline===null?null:missed===0});
    s.phase='receipt';
  }else if(s.phase==='receipt'){
    s.index++;s.ride=null;s.phase=s.minute>=endMinute?'end':'dispatch';
  }else if(s.phase==='dispatch'){
    if(action==='wait')offer(s);
    else if(action.startsWith('move:')){
      drive(s,route(s.location,action.slice(5) as Place,s.minute,events(s)),false);
      s.phase=s.minute>=endMinute?'end':'dispatch';
    }else{
      const rest=action==='shortBreak'?[9,15,12]:action==='tea'?[14,24,15]:[26,37,22];
      time(s,rest[0]!,'rest');s.fatigue=clamp(s.fatigue-rest[1]!,0,100);s.stress=clamp(s.stress-rest[2]!,0,100);
      if(s.minute>=endMinute)s.phase='end';
    }
  }
  if(s.phase==='dispatch'&&s.minute>=endMinute)s.phase='end';
  return s;
}
export function totals(s:State){return {...earnings(s.ledger,s.minute,s.settings.economy), rating:s.finished.length?s.quality/s.finished.length:0};}
export function policyReplay(original:State,mode:WeatherMode){
  const decisions=new Map<string,Action[]>();
  for(const choice of original.policy){
    const row=decisions.get(choice.key)??[];
    row.push(choice.action);decisions.set(choice.key,row);
  }
  let s=begin({...original.settings,mode});
  let matched=0;
  const fallbacks:{minute:number;phase:Phase;original:Action|null;substitute:Action}[]=[];
  for(let i=0;i<320&&s.phase!=='end';i++){
    const expected=decisions.get(policyKey(s))?.shift()??null;
    const allowed=actions(s);
    const safe:Record<Phase,Action>={
      offer:'decline',pickup:'meet',route:'fast',voice:'explain',receipt:'next',dispatch:s.fatigue>=82?'shortBreak':'wait',end:'end'};
    const substitute=allowed.includes(safe[s.phase])?safe[s.phase]:allowed[0];
    const action=expected&&allowed.includes(expected)?expected:substitute;
    if(!action)break;
    if(action!==expected)fallbacks.push({minute:s.minute,phase:s.phase,original:expected,substitute:action});
    else matched++;
    s=apply(s,action);
  }
  const truncated=s.phase!=='end';
  if(truncated)s.phase='end';
  return {shift:s,fallbacks,matched,substituted:fallbacks.length,truncated,unused:[...decisions.values()].reduce((sum,list)=>sum+list.length,0)};
}

function historyJson(value:unknown){
  return JSON.stringify(value,(_key,entry)=>entry&&typeof entry==='object'&&!Array.isArray(entry)
    ?Object.fromEntries(Object.keys(entry).sort().map(key=>[key,entry[key]])):entry);
}

export function comparePolicy(original:State,mode:WeatherMode){
  const result=policyReplay(original,mode);
  const control=mode===original.settings.mode?result:policyReplay(original,original.settings.mode);
  const reproduced=control.shift;
  const historyMatches=!control.truncated&&control.substituted===0&&control.unused===0
    &&reproduced.minute===original.minute&&reproduced.location===original.location
    &&reproduced.cancelled===original.cancelled&&reproduced.fatigue===original.fatigue&&reproduced.stress===original.stress
    &&(['ledger','finished','log','journeys'] as const).every(k=>historyJson(reproduced[k])===historyJson(original[k]));
  return {...result,historyMatches};
}
