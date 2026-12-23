import type { State,Settings } from './engine';
import type { Language } from './i18n';
import type { Wipers } from './cockpit';
const key='five-stars-warsaw-v1';
export type Saved={
  version:1; lang:Language; state:State|null; original:State|null; config:Settings;
  reduced:boolean; wipers:Wipers; paused:boolean;
};
export function load():Saved|null{
  try {
    const s=JSON.parse(localStorage.getItem(key)??'null') as Saved|null;
    if(!s||s.version!==1||!['en','pl','ru'].includes(s.lang)||!s.config?.economy)return null;
    if(s.state&&(s.state.version!==1||!Array.isArray(s.state.finished)||!Array.isArray(s.state.policy)))return null;
    return s;
  }catch{return null;}
}
export function save(value:Saved){try{localStorage.setItem(key,JSON.stringify(value));}catch{/* storage can be disabled */}}
