import {test} from 'node:test';
import assert from 'node:assert/strict';

export async function registerReview(vite,{model,persistence,config,simulate}){
  const shape=state=>({version:1,lang:'en',state,original:null,config,reduced:true,wipers:'normal',paused:false});
  const read=state=>persistence.decodeSave(JSON.stringify(shape(state)));
  const report=await vite.ssrLoadModule('/src/report.ts');

  test('a physically impossible stored ledger cannot alter the report or resume',()=>{
    const s=simulate(model.begin(config));
    assert.deepEqual(read(s).value.state,s);
    for(const field of ['wear','energy','unpaid']){
      const altered=structuredClone(s);
      altered.ledger[field]+=20000;
      assert.equal(read(altered).kind,'damaged',field);
    }
    const amended=structuredClone(s);
    amended.finished[0].gross+=20000;
    amended.ledger.gross+=20000;
    amended.ledger.commission+=4400;
    assert.equal(read(amended).kind,'damaged');
  });

  test('implausible present-ride decision inputs and oversized histories are protected',()=>{
    const offer=model.begin(config);
    assert.deepEqual(read(offer).value.state,offer);
    for(const [key,value] of [['patience',99999],['deadline',99999],['mood',10000],['wait',500],['advice',true]]){
      const changed={...offer,ride:{...offer.ride,[key]:value}};
      assert.equal(read(changed).kind,'damaged',key);
    }
    const history=Array.from({length:5000},()=>({minute:0,action:'wait',person:null}));
    assert.equal(read({...offer,log:history}).kind,'damaged');
  });

  test('a delayed storage event preserves an adopted checkpoint while invalidating consent',()=>{
    const s=shape(model.begin(config));
    let raw=JSON.stringify(s);
    const guard=persistence.openCheckpoint(()=>({getItem:()=>raw,setItem:(_,value)=>{raw=value;}}));
    const later={...s,lang:'pl'};
    raw=JSON.stringify(later);
    assert.equal(guard.retry().kind,'valid');
    const beforeEvent=guard.consent();
    assert.equal(guard.observe(),false);
    assert.equal(guard.replace(s,beforeEvent),'conflict');
    assert.equal(guard.retry().kind,'valid');
    assert.equal(guard.observe(),false);
    assert.equal(guard.write({...later,lang:'ru'}),'saved');
    raw=null;
    assert.equal(guard.observe(),true);
    assert.equal(guard.write(later),'conflict');
    assert.equal(raw,null);
  });

  test('an export abandoned while loading the report texture does not encode or download',async()=>{
    let resolveTexture;
    const texture=new Promise(resolve=>{resolveTexture=resolve;});
    let current=true;
    let painted=0;
    const documentBefore=globalThis.document, imageBefore=globalThis.Image;
    globalThis.Image=class { decode(){return texture;} };
    globalThis.document={createElement:()=>({
      getContext:()=>({fillRect(){painted++;throw Error('obsolete canvas paint');}}),
    })};
    try{
      const s=simulate(model.begin(config));
      const saving=report.exportReport(s,'en',()=>current);
      current=false;
      resolveTexture();
      assert.equal(await saving,false);
      assert.equal(painted,0);
    }finally{
      globalThis.document=documentBefore;
      globalThis.Image=imageBefore;
    }
  });

  test('comparison qualification ignores JSON object property order',()=>{
    const s=simulate(model.begin(config));
    const reordered=JSON.parse(JSON.stringify(s,(_,value)=>value&&typeof value==='object'&&!Array.isArray(value)
      ?Object.fromEntries(Object.entries(value).reverse()):value));
    assert.deepEqual(reordered,s);
    assert.equal(model.comparePolicy(reordered,'rain').historyMatches,true);
  });

}
