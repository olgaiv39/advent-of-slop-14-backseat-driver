import { canDrive, edgeBetween, route } from './roads';
import { events, planned } from './engine';
import type { State,Settings } from './engine';
import type { Language } from './i18n';
import type { Wipers } from './cockpit';
const key='five-stars-warsaw-v1';
export type Saved={
  version:1; lang:Language; state:State|null; original:State|null; config:Settings;
  reduced:boolean; wipers:Wipers; paused:boolean;
};
function restoreNetwork(state:State|null) {
  if(!state||state.settings.itinerary)return;
  state.settings.itinerary='original';
  const ride=state.ride;
  if(!ride)return;
  const usable=(nodes:typeof ride.pickup.nodes)=>nodes.slice(1).every((to,i)=>{
    const from=nodes[i]!;
    const edge=edgeBetween(from,to);
    return edge&&canDrive(edge,from,state.minute);
  });
  if(state.phase==='offer'&&!usable(ride.pickup.nodes))
    ride.pickup=route(state.location,ride.from,state.minute,events(state));
  if(state.phase==='voice'&&ride.trip&&!usable(ride.trip.nodes))
    ride.trip=planned(state,ride.choice);
}
export function load():Saved|null{
  try {
    const s=JSON.parse(localStorage.getItem(key)??'null') as Saved|null;
    if(!s||s.version!==1||!['en','pl','ru'].includes(s.lang)||!s.config?.economy)return null;
    if(s.state&&(s.state.version!==1||!Array.isArray(s.state.finished)||!Array.isArray(s.state.policy)))return null;
    restoreNetwork(s.state);
    restoreNetwork(s.original);
    return s;
  }catch{return null;}
}
export function save(value:Saved){try{localStorage.setItem(key,JSON.stringify(value));}catch{/* storage can be disabled */}}
