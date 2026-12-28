export type Vehicle='petrol'|'hybrid'|'electric';
export const vehicles:Vehicle[]=['petrol','hybrid','electric'];
export type Economy={ unitPrice:number; efficiency:number; commission:number; wear:number; rental:number; base:number; perKm:number };
export const profiles:Record<Vehicle,Economy>={
  petrol:{unitPrice:6.4,efficiency:8.4,commission:.22,wear:.34,rental:0,base:11,perKm:3.1},
  hybrid:{unitPrice:6.4,efficiency:5.1,commission:.22,wear:.36,rental:0,base:11,perKm:3.1},
  electric:{unitPrice:1.85,efficiency:18,commission:.22,wear:.28,rental:0,base:11,perKm:3.1},
};
export type Ledger={gross:number; tips:number; cancellation:number; commission:number; energy:number; wear:number; paid:number; unpaid:number; waiting:number; idle:number; cancellationLoss:number|null};
export const initialLedger=():Ledger=>({gross:0,tips:0,cancellation:0,commission:0,energy:0,wear:0,paid:0,unpaid:0,waiting:0,idle:0,cancellationLoss:0});
export const cents=(x:number)=>Math.round((x+Number.EPSILON)*100)/100;
export const fare=(km:number,factor:number,econ:Economy)=>cents((econ.base+km*econ.perKm)*factor);
export const commission=(amount:number,econ:Economy)=>cents(amount*econ.commission);
export const energyExpense=(km:number,factor:number,econ:Economy)=>cents(km*econ.efficiency/100*econ.unitPrice*factor);
export function distance(ledger:Ledger,km:number,paid:boolean,weatherEnergy:number,econ:Economy) {
  ledger[paid?'paid':'unpaid']+=km;
  ledger.energy+=energyExpense(km,weatherEnergy,econ);
  ledger.wear+=cents(km*econ.wear);
}
export function earnings(ledger:Ledger,elapsed:number,econ:Economy) {
  const rental=elapsed>0?econ.rental:0;
  const net=cents(ledger.gross+ledger.tips+ledger.cancellation-ledger.commission-ledger.energy-ledger.wear-rental);
  return {net,hourly:elapsed>0?cents(net*60/elapsed):0,rental};
}
