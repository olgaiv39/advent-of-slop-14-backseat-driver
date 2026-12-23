export const places = {
  central: { name: 'Dworzec Centralny', short: 'Centralny', lon:21.0035,lat:52.2288, art:'central', demand:1.28 },
  palace: { name: 'Pałac Kultury i Nauki', short:'PKiN',lon:21.0060,lat:52.2320,art:'central',demand:1.17 },
  onz: { name: 'Rondo ONZ',short:'Rondo ONZ',lon:20.9975,lat:52.2331,art:'wola',demand:1.15 },
  daszyn: { name: 'Rondo Daszyńskiego',short:'R. Daszyńskiego',lon:20.9843,lat:52.2303,art:'wola',demand:1.16 },
  wola: { name:'Wola',short:'Wola',lon:20.9661,lat:52.2351,art:'wola',demand:.88 },
  konst: { name:'Plac Konstytucji',short:'Pl. Konstytucji',lon:21.0167,lat:52.2224,art:'konst',demand:1.11 },
  mokotow: { name:'Mokotów · Puławska',short:'Mokotów',lon:21.0224,lat:52.1910,art:'mokotow',demand:.83 },
  nowy: { name:'Nowy Świat',short:'Nowy Świat',lon:21.0206,lat:52.2352,art:'nowy',demand:1.23 },
  airport: { name:'Lotnisko Chopina',short:'Lotnisko Chopina',lon:20.9737,lat:52.1705,art:'airport',demand:1.02 },
  ochota: { name:'Ochota · Żwirki i Wigury',short:'Ochota',lon:20.9860,lat:52.2119,art:'mokotow',demand:.88 },
  wisla: { name:'Wisłostrada · Powiśle',short:'Wisłostrada',lon:21.0310,lat:52.2378,art:'bridge',demand:.76 },
  south: { name:'Czerniakowska',short:'Czerniakowska',lon:21.0417,lat:52.2202,art:'bridge',demand:.72 },
  lazwest: {name:'Most Łazienkowski · zachód',short:'M. Łazienkowski',lon:21.0493,lat:52.2242,art:'bridge',demand:.60},
  lazeast: {name:'Most Łazienkowski · wschód',short:'Saska Kępa',lon:21.0623,lat:52.2269,art:'bridge',demand:.73},
  stadium: { name:'PGE Narodowy',short:'PGE Narodowy',lon:21.0451,lat:52.2394,art:'stadium',demand:1.07 },
  praga: { name:'Praga · Dworzec Wileński',short:'Praga',lon:21.0354,lat:52.2551,art:'praga',demand:.93 },
  bialo: { name:'Białołęka · Tarchomin',short:'Białołęka',lon:20.9542,lat:52.3232,art:'bialo',demand:.42 },
  north: { name:'Żerań · Modlińska',short:'Żerań',lon:21.0058,lat:52.2910,art:'bialo',demand:.60 },
} as const;
export type Place = keyof typeof places;
export type Art = typeof places[Place]['art'];
export const hubs: Place[] = ['central','wola','mokotow','praga','airport','bialo'];
type Edge = { a: Place; b: Place; km: number; street: string; kind: 'local'|'artery'|'bridge' };
const road = (a: Place,b: Place,km: number,street: string,kind: Edge['kind']='local'):Edge => ({a,b,km,street,kind});
export const roads: Edge[] = [
  road('central','palace',.7,'al. Jerozolimskie'), road('central','onz',.9,'al. Jana Pawła II','artery'),
  road('central','ochota',3.3,'Al. Jerozolimskie','artery'),
  road('onz','daszyn',1.25,'Prosta','artery'),road('daszyn','wola',1.75,'Kasprzaka','artery'),
  road('wola','ochota',3.55,'Prymasa Tysiąclecia','artery'), road('daszyn','ochota',2.55,'Towarowa','artery'),
  road('palace','nowy',1.5,'Świętokrzyska'),road('onz','palace',.95,'Świętokrzyska'),
  road('palace','konst',1.55,'Marszałkowska','artery'),road('central','konst',1.9,'Chałubińskiego · Koszykowa'),
  road('konst','mokotow',3.95,'Puławska','artery'),road('konst','ochota',2.9,'Raszyńska'),
  road('ochota','airport',5.55,'Żwirki i Wigury','artery'),
  road('airport','mokotow',4.65,'Sasanki · Wilanowska','artery'),
  road('konst','nowy',1.95,'Krucza'),road('nowy','wisla',1.45,'Tamka'), 
  road('wisla','south',2.35,'Wisłostrada','artery'),road('south','lazwest',.88,'Czerniakowska','artery'),
  road('konst','lazwest',3.45,'Trasa Łazienkowska','artery'),road('mokotow','south',4.7,'Czerniakowska','artery'),
  road('lazwest','lazeast',1.1,'Most Łazienkowski','bridge'),road('lazeast','stadium',3.25,'Wał Miedzeszyński','artery'),
  road('nowy','stadium',2.65,'Most Poniatowskiego','bridge'),road('wisla','praga',2.65,'Most Świętokrzyski','bridge'),
  road('stadium','praga',2.05,'Targowa'),road('praga','north',6.25,'Jagiellońska · Modlińska','artery'),
  road('north','bialo',6.8,'Modlińska · Światowida','artery'),
];
export type TrafficEvent = 'tram'|'train'|'concert'|'closure'|'airport';
export type Route = { nodes: Place[]; streets: string[]; km: number; baseMinutes: number };
const incident: Record<TrafficEvent,{at:number; until:number; roads: Place[]; factor:number}> = {
  tram:{at:85,until:155,roads:['palace','konst'],factor:1.68},
  train:{at:43,until:102,roads:['central'],factor:1.38},
  concert:{at:282,until:400,roads:['stadium','praga'],factor:1.42},
  closure:{at:177,until:244,roads:['nowy','wisla'],factor:Infinity},
  airport:{at:135,until:235,roads:['airport'],factor:1.48},
};
export function activeEvents(minute:number, shifts:Record<TrafficEvent,number>):TrafficEvent[] {
  return (Object.keys(incident) as TrafficEvent[]).filter(id=>minute>=incident[id].at+shifts[id]&&minute<=incident[id].until+shifts[id]);
}
function baseTime(edge:Edge,minute:number, disruptions:TrafficEvent[]) {
  const peak=minute<120?1.36:minute<220?1.18:minute>420?.9:1;
  let time=edge.km*(edge.kind==='local'?2.9:edge.kind==='bridge'?2.05:2.1)*peak;
  for(const id of disruptions){
    const e=incident[id];
    if((e.roads.length===1 && [edge.a,edge.b].includes(e.roads[0]!))||
       (e.roads.length>1&&(id==='concert'?[edge.a,edge.b].some(n=>e.roads.includes(n)):e.roads.includes(edge.a)&&e.roads.includes(edge.b))))time*=e.factor;
  }
  return time;
}
export function route(from:Place,to:Place,minute:number,events:TrafficEvent[],preference:'time'|'distance'='time'):Route {
  const visited=new Set<Place>();
  const scores=new Map<Place,number>([[from,0]]);
  const paths=new Map<Place,Route>([[from,{nodes:[from],streets:[],km:0,baseMinutes:0}]]);
  while(true){
    const current=[...scores.entries()].filter(([id])=>!visited.has(id)).sort((a,b)=>a[1]-b[1])[0];
    if(!current) throw Error('Disconnected route '+from+' '+to);
    const [node,cost]=current;
    const prev=paths.get(node)!;
    if(node===to)return prev;
    visited.add(node);
    for(const edge of roads){
      const other=edge.a===node?edge.b:edge.b===node?edge.a:null;
      if(!other||visited.has(other))continue;
      const duration=baseTime(edge,minute,events);
      if(!Number.isFinite(duration))continue;
      const next=cost+(preference==='distance'?edge.km+.004*duration:duration);
      if(next>=(scores.get(other)??Infinity))continue;
      scores.set(other,next);
      paths.set(other,{nodes:[...prev.nodes,other],streets:[...prev.streets,edge.street],km:prev.km+edge.km,baseMinutes:prev.baseMinutes+duration});
    }
  }
}
export const river = [
  [20.911,52.331],[20.944,52.315],[20.974,52.299],[20.995,52.281],[21.010,52.266],
  [21.019,52.255],[21.032,52.245],[21.038,52.238],[21.044,52.231],[21.056,52.2245],
  [21.065,52.215],[21.075,52.198],[21.093,52.175],[21.116,52.158],
] as const;
