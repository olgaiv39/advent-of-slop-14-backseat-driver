import { decodeSave } from './save-schema';
import type { DecodedSave, Saved } from './save-schema';
export { decodeSave } from './save-schema';
export type { Saved } from './save-schema';
export const saveKey='five-stars-warsaw-v1';

type Port=Pick<Storage,'getItem'|'setItem'>;
type Current={kind:'empty';raw:null}|{kind:'unavailable';raw:undefined}|(DecodedSave&{raw:string});
type Consent={raw:string|null;generation:number};
type WriteResult='saved'|'protected'|'unavailable'|'failed'|'conflict';

function readRaw(access:()=>Port):string|null|undefined{
  try{return access().getItem(saveKey);}catch{return undefined;}
}
function read(access:()=>Port):Current{
  const raw=readRaw(access);
  if(raw===undefined)return {kind:'unavailable',raw};
  return raw===null?{kind:'empty',raw}:{...decodeSave(raw),raw};
}

// UTF-8 is convenient for ordinary JSON. UTF-16LE also preserves lone code units
// if an unreadable record was written to local storage with malformed Unicode.
export function backupBlob(raw:string){
  const utf8=new TextEncoder().encode(raw);
  if(new TextDecoder('utf-8',{ignoreBOM:true}).decode(utf8)===raw)return new Blob([utf8],{type:'text/plain;charset=utf-8'});
  const data=new Uint8Array(2+raw.length*2);
  const bytes=new DataView(data.buffer);
  bytes.setUint16(0,0xfeff,true);
  for(let i=0;i<raw.length;i++)bytes.setUint16(2+i*2,raw.charCodeAt(i),true);
  return new Blob([data],{type:'application/octet-stream'});
}
const writable=(status:Current)=>status.kind==='empty'||status.kind==='valid'||status.kind==='legacy';

/** Compare-before-write detects observed changes. Local storage cannot make it atomic. */
export function openCheckpoint(access:()=>Port=()=>localStorage){
  let status=read(access);
  let generation=0;
  let external=false;
  let pending:Saved|null=null;
  const update=(next:Current)=>{
    if(next.raw!==status.raw)generation++;
    status=next;
    return status;
  };
  const writeBytes=(saved:Saved):WriteResult=>{
    try{
      const raw=JSON.stringify(saved);
      access().setItem(saveKey,raw);
      if(access().getItem(saveKey)!==raw){external=true;return 'conflict';}
      update({kind:'valid',raw,value:saved});
      pending=null;
      external=false;
      return 'saved';
    }catch{return 'failed';}
  };
  const write=(saved:Saved):WriteResult=>{
    const raw=readRaw(access);
    pending=saved;
    if(raw===undefined)return 'unavailable';
    if(external||raw!==status.raw){external=true;return 'conflict';}
    return writable(status)?writeBytes(saved):'protected';
  };
  return {
    get status(){return status;},
    write,
    retryWrite:()=>pending?write(pending):null,
    retry(){
      const next=read(access);
      update(next);
      external=false;
      pending=null;
      generation++;
      return next;
    },
    observe(){
      generation++;
      // A delayed event can describe a checkpoint already loaded by this tab.
      // It still invalidates consent, including a change back to the same bytes.
      const raw=readRaw(access);
      if(raw===undefined||raw!==status.raw)external=true;
      return external;
    },
    consent():Consent|null{
      const raw=readRaw(access);
      return raw===undefined?null:{raw,generation};
    },
    replace(saved:Saved,consent:Consent):WriteResult{
      const raw=readRaw(access);
      if(raw===undefined)return 'unavailable';
      if(consent.generation!==generation||raw!==consent.raw){external=true;return 'conflict';}
      return writeBytes(saved);
    },
  };
}

export function load(){
  const current=read(()=>localStorage);
  return 'value' in current?current.value:null;
}

export function save(value:Saved){
  return openCheckpoint().write(value);
}
