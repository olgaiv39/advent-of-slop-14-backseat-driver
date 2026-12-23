export type Point = readonly [x:number, depth:number];
export type VehicleKind='tram'|'bus'|'car';
export type Phase='road'|'amber'|'through-trams'|'turning-tram'|'walk'|'clear';
export const cycleSeconds=48;
const phases:readonly [number,Phase][]=[
  [9,'road'],[11,'amber'],[12,'clear'],[22,'through-trams'],
  [23,'clear'],[33,'turning-tram'],[34,'clear'],[45,'walk'],[48,'clear'],
];
export const localTime=(time:number)=>((time%cycleSeconds)+cycleSeconds)%cycleSeconds;
export const phaseAt=(time:number)=>phases.find(([end])=>localTime(time)<end)?.[1]??'clear';

// Depth increases north along Targowa. The camera sits at x=0 on the
// inner through lane. The separate right-turn lane is outside both through lanes.
export const taxiLane:readonly Point[]=[[-.1,10],[.15,27],[.95,44],[2.25,56],[4.2,73],[4.8,98],[5.3,146]];
export const railMedian:readonly Point[]=[[-7.6,10],[-6.85,32],[-6.3,52],[-5.7,85],[-5.2,140]];
const roadside:readonly Point[]=[[7,10],[7.25,28],[7.9,39],[9.1,53],[10.9,68],[12.15,86],[12.5,103],[13,150]];
const southbound:readonly Point[]=[[-17.1,148],[-17.2,106],[-17.7,75],[-18.5,50],[-19.8,24],[-20.9,10]];
const northRail:readonly Point[]=[[-6.0,12],[-5.6,28],[-5.3,39],[-5.0,52],[-4.8,69],[-4.3,84],[-4.1,114],[-4.05,161]];
const southRail:readonly Point[]=[[-7.3,161],[-7.5,115],[-7.7,88],[-7.95,72],[-8.3,53],[-8.6,38],[-9,23],[-9.4,12]];
// From al. Solidarności west, reach the northbound Targowa track via its own curve.
const westRail:readonly Point[]=[[-73,51],[-49,53],[-32,56],[-22,59],[-15,64],[-9.4,71],[-6.0,79],[-4.3,88],[-4.1,112],[-4.05,146]];
const secondLane=taxiLane.map(([x,z])=>[x+3.35,z] as const);

type Path={points:readonly Point[];distance:number[]};
function path(points:readonly Point[]):Path{
  const distance=[0];
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1]!,[x,z]=points[i]!;
    distance.push(distance[i-1]!+Math.hypot(x-a,z-b));
  }
  return {points,distance};
}
function at(route:Path,distance:number):Point{
  const d=Math.min(Math.max(0,distance),route.distance.at(-1)!);
  const i=route.distance.findIndex((length,index)=>index>0&&length>=d);
  const [a,b]=route.points[i-1]!,[x,z]=route.points[i]!;
  const t=(d-route.distance[i-1]!)/(route.distance[i]!-route.distance[i-1]!);
  return [a+(x-a)*t,b+(z-b)*t];
}
type Run={id:string;kind:VehicleKind;length:number;route:Path;poses:readonly (readonly [time:number,distance:number])[];line:string;hue:number};
const drives=[
  [taxiLane,'car-one','car',4.4,'',0,[[0,24],[9.8,130]]],
  [taxiLane,'car-two','car',4.4,'',1,[[0,12],[10.5,113]]],
  [secondLane,'car-three','car',4.4,'',2,[[0,19],[10.5,114]]],
  [southbound,'opposite','car',4.4,'',1,[[0,42],[8.5,112]]],
  [roadside,'bus-out','bus',12,'160',0,[[0,28],[10.5,113]]],
  [roadside,'bus-in','bus',12,'160',0,[[36,11],[43,28],[48,28]]],
  [taxiLane,'queue-one','car',4.4,'',2,[[32,4],[41,24],[48,24]]],
  [taxiLane,'queue-two','car',4.4,'',0,[[37,2],[45,12],[48,12]]],
  [secondLane,'queue-three','car',4.4,'',1,[[35,3],[43,19],[48,19]]],
  [northRail,'north-tram','tram',24.8,'6',0,[[0,13],[5,26],[12,26],[22.5,120]]],
  [southRail,'south-tram','tram',24.8,'3',0,[[0,47],[6,74],[12,74],[22.5,146]]],
  [westRail,'turn-tram','tram',24.8,'23',0,[[5,12],[12,27],[23,27],[33.5,131]]],
] as const;
const runs:Run[]=drives.map(([points,id,kind,length,line,hue,poses])=>({id,kind,length,route:path(points),poses,line,hue}));
const ease=(t:number)=>t*t*(3-2*t);
export function trafficAt(time:number){
  const second=localTime(time);
  return runs.flatMap(run=>{
    const {poses,route,length}=run;
    if(second<poses[0]![0]||second>=poses.at(-1)![0])return [];
    const i=poses.findIndex(([end])=>second<end);
    const [t0,d0]=poses[i-1]!,[t1,d1]=poses[i]!;
    const duration=t1-t0;
    const t=(second-t0)/duration;
    const head=d0+(d1-d0)*ease(t);
    const speed=(d1-d0)*6*t*(1-t)/duration;
    const segments=run.kind==='tram'?3:1;
    const segmentLength=length/segments;
    const sections=Array.from({length:segments},(_,i)=>{
      const front=at(route,head-i*segmentLength);
      const rear=at(route,head-(i+1)*segmentLength+.22);
      return {front,rear,first:i===0,last:i===segments-1};
    }).filter(({front,rear})=>Math.hypot(front[0]-rear[0],front[1]-rear[1])>.55);
    return [{id:run.id,kind:run.kind,line:run.line,hue:run.hue,stopped:speed<.55,sections}];
  });
}
export function crossingAt(time:number){
  const t=localTime(time);
  const pedestrians:{x:number;depth:number;stride:number;tint:number;direction:number}[]=[];
  for(let i=0;i<7;i++){
    const start=34.4+(i%4)*.41;
    const fraction=(t-start)/(8.5+(i%3)*.35);
    if(fraction<0||fraction>=1)continue;
    const direction=i%2===0?1:-1;
    const x=direction===1?-4+fraction*16.5:12.5-fraction*16.5;
    pedestrians.push({x,depth:60+i*.43,stride:(t-start)*11+i,tint:i,direction});
  }
  return pedestrians;
}
