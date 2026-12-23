import type { Place } from './roads';
import { randomAt } from './weather';
export type Prompt='shortcut'|'price'|'speed'|'cabin'|'quiet'|'drop'|'bridge'|'confirm';
export type Issue='exit'|'airport'|'bags'|'wrong'|'event'|'none';
export type Passenger={name:string;pickup:Place;dest:Place;alternate?:Place;slot:number;patience:number;chat:number;urgency:number;confidence:number;price:number;tip:number;prompt:Prompt;issue:Issue; advice:boolean };
export const passengers:Passenger[]=[
  {name:'Iga',pickup:'central',dest:'airport',slot:0,patience:26,chat:.55,urgency:.92,confidence:.67,price:.27,tip:.67,prompt:'shortcut',issue:'exit',advice:true},
  {name:'Jonas',pickup:'central',dest:'nowy',slot:35,patience:33,chat:.83,urgency:.23,confidence:.18,price:.63,tip:.51,prompt:'confirm',issue:'exit',advice:false},
  {name:'Teresa',pickup:'konst',dest:'targowa',slot:70,patience:28,chat:.94,urgency:.49,confidence:.95,price:.57,tip:.47,prompt:'shortcut',issue:'none',advice:false},
  {name:'Maks',pickup:'daszyn',dest:'mokotow',slot:105,patience:39,chat:.35,urgency:.31,confidence:.62,price:.36,tip:.65,prompt:'cabin',issue:'none',advice:true},
  {name:'Emil',pickup:'airport',dest:'wola',slot:148,patience:39,chat:.55,urgency:.32,confidence:.32,price:.47,tip:.72,prompt:'confirm',issue:'bags',advice:true},
  {name:'Nina',pickup:'stadium',dest:'konst',slot:290,patience:24,chat:.81,urgency:.4,confidence:.67,price:.54,tip:.66,prompt:'bridge',issue:'event',advice:true},
  {name:'Ada',pickup:'mokotow',dest:'saska',slot:218,patience:36,chat:.18,urgency:.23,confidence:.42,price:.3,tip:.79,prompt:'quiet',issue:'none',advice:false},
  {name:'Leon',pickup:'nowy',dest:'wiatraczna',slot:254,patience:34,chat:.67,urgency:.46,confidence:.48,price:.94,tip:.22,prompt:'price',issue:'none',advice:false},
  {name:'Basia',pickup:'wola',dest:'palace',slot:180,patience:32,chat:.05,urgency:.29,confidence:.19,price:.27,tip:.68,prompt:'quiet',issue:'none',advice:false},
  {name:'Renata',pickup:'koneser',dest:'ochota',alternate:'konst',slot:337,patience:28,chat:.77,urgency:.57,confidence:.46,price:.56,tip:.33,prompt:'drop',issue:'wrong',advice:true},
  {name:'Milan',pickup:'praga',dest:'central',slot:392,patience:32,chat:.74,urgency:.87,confidence:.26,price:.46,tip:.62,prompt:'speed',issue:'wrong',advice:false},
  {name:'Ola',pickup:'zabkowska',dest:'bialo',slot:444,patience:52,chat:.51,urgency:.38,confidence:.70,price:.32,tip:.74,prompt:'bridge',issue:'none',advice:true},
];
const originalStops:Partial<Record<number,Partial<Pick<Passenger,'pickup'|'dest'>>>>={
  2:{dest:'praga'},6:{dest:'ochota'},7:{dest:'praga'},9:{pickup:'onz'},11:{pickup:'nowy'},
};
export const passengerFor=(id:number,original=false):Passenger=>{
  const passenger=passengers[id]!;
  return original&&originalStops[id]?{...passenger,...originalStops[id]}:passenger;
};

export const pool=(seed:number)=>passengers.map((p,id)=>({id,at:p.slot+(id===0?0:Math.floor(randomAt(seed,0,id)*13)-6)})).sort((a,b)=>a.at-b.at);

export type Response='follow'|'explain'|'check'|'safe'|'cabin'|'change'|'quiet';
export const responses:Record<Prompt,Response[]>={
  shortcut:['follow','explain','check'], price:['explain','check','quiet'], speed:['safe','check','quiet'],
  cabin:['cabin','explain','quiet'],quiet:['quiet','cabin','explain'],drop:['change','check','explain'],
  bridge:['follow','explain','check'],confirm:['explain','quiet','check'],
};
export function reaction(passenger:Passenger,response:Response,seed:number,id:number,impatience:number){
  const p=passenger;
  let mood=0, minutes=0, stress=0;
  switch(response){
    case 'follow': mood=p.advice?.42+p.confidence*.35:-.42;stress=p.advice?-.8:4;break;
    case 'explain': mood=.24+p.chat*.34-p.urgency*.22;if(p.prompt==='price')mood+=p.price*.30;if(p.prompt==='quiet')mood-=.38;minutes=.35;break;
    case 'check': mood=.28+p.confidence*.22-p.urgency*.20;minutes=1.5;break;
    case 'safe': mood=.49-p.urgency*.22;minutes=.35;stress=-1.5;break;
    case 'cabin': mood=p.prompt==='cabin'?.76:.23;stress=-1;break;
    case 'change': mood=.56;minutes=1.2;break;
    case 'quiet': mood=p.prompt==='quiet'?.75:p.prompt==='speed'?-.56:.11-p.chat*.36;break;
  }
  mood+=(randomAt(seed,4,id)-.5)*.24;
  mood-=(impatience-1)*minutes*.16;
  return {mood,minutes,stress};
}
