export const places = {
  central: { name: 'Dworzec Centralny', short: 'Centralny', lon:21.0035,lat:52.2288, art:'central', demand:1.28 },
  palace: { name: 'Pałac Kultury i Nauki', short:'PKiN',lon:21.0060,lat:52.2312,art:'palace',demand:1.17 },
  onz: { name: 'Rondo ONZ',short:'Rondo ONZ',lon:20.9977,lat:52.2333,art:'onz',demand:1.15 },
  daszyn: { name: 'Rondo Daszyńskiego',short:'R. Daszyńskiego',lon:20.9843,lat:52.2303,art:'wola',demand:1.16 },
  wola: { name:'Wola · Płocka',short:'Wola',lon:20.9677,lat:52.2365,art:'wola-west',demand:.88 },
  konst: { name:'Plac Konstytucji',short:'Pl. Konstytucji',lon:21.0167,lat:52.2224,art:'konst',demand:1.11 },
  mokotow: { name:'Mokotów · Puławska',short:'Mokotów',lon:21.0224,lat:52.1910,art:'mokotow',demand:.83 },
  nowy: { name:'Nowy Świat · okolice ronda de Gaulle’a',short:'Nowy Świat',lon:21.0188,lat:52.2316,art:'nowy',demand:1.23 },
  airport: { name:'Lotnisko Chopina',short:'Lotnisko Chopina',lon:20.9737,lat:52.1705,art:'airport',demand:1.02 },
  ochota: { name:'Ochota · Plac Narutowicza',short:'Ochota',lon:20.9838,lat:52.2196,art:'ochota',demand:.88 },
  bankowy: { name:'Plac Bankowy',short:'Pl. Bankowy',lon:21.0019,lat:52.2435,art:'bankowy',demand:.92 },
  wisla: { name:'Wisłostrada · Powiśle',short:'Wisłostrada',lon:21.0310,lat:52.2378,art:'wisla',demand:.76 },
  south: { name:'Czerniakowska',short:'Czerniakowska',lon:21.0417,lat:52.2202,art:'mokotow',demand:.72 },
  lazwest: {name:'Trasa Łazienkowska · Czerniakowska',short:'M. Łazienkowski',lon:21.0457,lat:52.2244,art:'bridge-low',demand:.60},
  lazeast: {name:'Trasa Łazienkowska · Wał Miedzeszyński',short:'Wał Miedzeszyński',lon:21.0546,lat:52.2266,art:'bridge-low',demand:.73},
  ponwest: {name:'Al. Jerozolimskie · Powiśle',short:'Powiśle',lon:21.0366,lat:52.2347,art:'bridge-pon',demand:.82},
  poneast: {name:'Rondo Jerzego Waszyngtona',short:'R. Waszyngtona',lon:21.0517,lat:52.2380,art:'stadium',demand:.97},
  swietwest: {name:'Wybrzeże Kościuszkowskie · Tamka',short:'Powiśle',lon:21.0314,lat:52.2410,art:'wisla',demand:.70},
  swieteast: {name:'Sokola · Wybrzeże Szczecińskie',short:'Sokola',lon:21.0408,lat:52.2427,art:'stadium',demand:.69},
  wzwest: {name:'Trasa W–Z · Stare Miasto',short:'Trasa W–Z',lon:21.0174,lat:52.2487,art:'bridge-wz',demand:.82},
  wzeast: {name:'Aleja „Solidarności” · Park Praski',short:'Park Praski',lon:21.0278,lat:52.2501,art:'bridge-wz',demand:.72},
  gdwest: {name:'Słomińskiego · Most Gdański',short:'Słomińskiego',lon:21.0065,lat:52.2605,art:'bridge-gd',demand:.70},
  gdeast: {name:'Rondo Starzyńskiego',short:'R. Starzyńskiego',lon:21.0223,lat:52.2635,art:'bridge-gd',demand:.68},
  siekwest: {name:'Trasa Siekierkowska · Augustówka',short:'Augustówka',lon:21.0842,lat:52.2119,art:'bridge-siek',demand:.53},
  siekeast: {name:'Trasa Siekierkowska · Gocław',short:'Gocław',lon:21.1015,lat:52.2170,art:'bridge-siek',demand:.74},
  stadium: { name:'PGE Narodowy · al. Zieleniecka',short:'PGE Narodowy',lon:21.0492,lat:52.2421,art:'stadium',demand:1.07 },
  // The original ID remains the Wileński stop so existing sessions still resolve it.
  praga: { name:'Dworzec Wileński',short:'Dw. Wileński',lon:21.0349,lat:52.2547,art:'wilenski',demand:.93 },
  kijowska: {name:'Targowa · Kijowska',short:'Kijowska',lon:21.0416,lat:52.2489,art:'targowa',demand:.88},
  grochowska: {name:'Grochowska · Kamionek',short:'Kamionek',lon:21.0610,lat:52.2458,art:'wiatraczna',demand:.86},
  targowa: { name:'Targowa · Muzeum Warszawskiej Pragi',short:'Targowa',lon:21.0391,lat:52.2511,art:'targowa',demand:.99 },
  zabkowska: { name:'Ząbkowska · Brzeska',short:'Ząbkowska',lon:21.0431,lat:52.2526,art:'zabkowska',demand:.92 },
  koneser: { name:'Koneser · Białostocka',short:'Koneser',lon:21.0451,lat:52.2562,art:'koneser',demand:1.01 },
  saska: { name:'Saska Kępa · Francuska',short:'Francuska',lon:21.0538,lat:52.2348,art:'saska',demand:.95 },
  wiatraczna: { name:'Rondo Wiatraczna',short:'R. Wiatraczna',lon:21.0857,lat:52.2444,art:'wiatraczna',demand:.94 },
  bialo: { name:'Białołęka · Tarchomin',short:'Białołęka',lon:20.9542,lat:52.3232,art:'bialo',demand:.42 },
  north: { name:'Żerań · Modlińska',short:'Żerań',lon:21.0058,lat:52.2910,art:'north',demand:.60 },
} as const;
export type Place = keyof typeof places;
export type Art = typeof places[Place]['art']|'bridge';
export const hubs: Place[] = ['central','wola','mokotow','praga','airport','bialo'];
export const startingAreas: Place[] = ['central','palace','onz','daszyn','wola','ochota','mokotow','nowy',
  'airport','praga','targowa','zabkowska','koneser','stadium','saska','wiatraczna','bialo'];
export type Coordinate = readonly [lon:number,lat:number];
export type Edge = {
  a: Place; b: Place; km: number; street: string; kind: 'local'|'artery'|'bridge'; deck?: Art; direction?: 'forward'; eveningOnly?: boolean; shape?: Coordinate[];
};
const road = (a: Place,b: Place,km: number,street: string,kind: Edge['kind']='local',options: Pick<Edge,'deck'|'direction'|'eveningOnly'|'shape'>={}):Edge =>
  ({a,b,km,street,kind,...options});
export const roads: Edge[] = [
  road('central','palace',.75,'Al. Jerozolimskie · Marszałkowska'), road('central','onz',.9,'al. Jana Pawła II','artery'),
  road('central','ochota',2.45,'Al. Jerozolimskie · Raszyńska','artery'),
  road('onz','daszyn',1.25,'Prosta','artery'),road('daszyn','wola',1.75,'Kasprzaka · Płocka','artery'),
  road('wola','ochota',3.3,'Prymasa Tysiąclecia · Grójecka','artery'),road('daszyn','ochota',2.23,'Towarowa · Raszyńska','artery'),
  road('palace','nowy',1.1,'Al. Jerozolimskie'),road('onz','palace',.95,'Świętokrzyska'),
  road('palace','konst',1.25,'Marszałkowska','artery'),road('central','konst',1.9,'Chałubińskiego · Koszykowa'),
  road('konst','mokotow',3.95,'Puławska','artery'),road('konst','ochota',2.7,'Grójecka · Wawelska'),
  road('ochota','airport',6.65,'Żwirki i Wigury','artery'),
  road('airport','mokotow',4.65,'Sasanki · Wilanowska','artery'),
  road('konst','nowy',1.85,'Piękna · Krucza'),road('nowy','wisla',1.8,'Książęca · Solec'),
  road('wisla','south',2.35,'Wisłostrada','artery'),road('south','lazwest',.88,'Czerniakowska','artery'),
  road('konst','lazwest',3.45,'Trasa Łazienkowska','artery'),road('mokotow','south',4.7,'Czerniakowska','artery'),
  road('wisla','swietwest',.55,'Wybrzeże Kościuszkowskie','artery'),
  road('nowy','ponwest',1.55,'Al. Jerozolimskie','artery'),
  road('ponwest','poneast',1.10,'Most Poniatowskiego','bridge',{deck:'bridge-pon'}),
  road('poneast','stadium',.64,'al. Zieleniecka'),
  road('poneast','saska',.48,'Francuska'),
  road('poneast','wiatraczna',2.65,'al. Waszyngtona','artery'),
  road('swietwest','swieteast',.69,'Most Świętokrzyski','bridge',{deck:'bridge'}),
  road('swieteast','stadium',1.18,'Sokola · al. Zieleniecka'),
  road('swieteast','kijowska',1.45,'Sokola · Zamoyskiego','local',{shape:[[21.0451,52.2441]]}),
  road('swieteast','wzeast',1.52,'Wybrzeże Szczecińskie'),
  road('lazwest','lazeast',.83,'Most Łazienkowski','bridge',{deck:'bridge-low'}),
  road('lazeast','poneast',2.4,'Wał Miedzeszyński · al. Poniatowskiego','artery',{shape:[[21.0508,52.2327],[21.0487,52.2358]]}),
  road('lazeast','saska',1.47,'Międzynarodowa · Zwycięzców'),
  road('lazeast','wiatraczna',3.1,'al. Stanów Zjednoczonych','artery'),
  road('stadium','targowa',1.23,'Zieleniecka · Targowa'),
  road('targowa','praga',.57,'Targowa'),
  // Leave the short western block of Ząbkowska out of the through-road graph.
  road('targowa','kijowska',.33,'Targowa'),
  road('kijowska','zabkowska',.91,'Kijowska · Markowska','local',{shape:[[21.0475,52.2496],[21.0461,52.2522]]}),
  road('praga','koneser',.90,'Białostocka'),
  road('zabkowska','koneser',.79,'Markowska · Białostocka'),
  road('kijowska','grochowska',1.77,'Targowa · Zamoyskiego · Grochowska','artery',{shape:[[21.0458,52.2452],[21.0511,52.2461]]}),
  road('grochowska','wiatraczna',1.83,'Grochowska','artery',{shape:[[21.0721,52.2458]]}),
  road('praga','wzeast',.73,'al. „Solidarności”','artery'),
  road('bankowy','wzwest',1.33,'al. „Solidarności” · tunel Trasy W–Z','artery',{eveningOnly:true}),
  road('wisla','wzwest',1.62,'Wybrzeże Kościuszkowskie · Nowy Zjazd','artery',
    {direction:'forward',shape:[[21.0281,52.2452],[21.0206,52.2472],[21.0199,52.2487]]}),
  road('wzwest','wzeast',.76,'Most Śląsko-Dąbrowski','bridge',{deck:'bridge-wz'}),
  road('onz','bankowy',1.48,'al. Jana Pawła II · al. „Solidarności”','artery'),
  road('wola','bankowy',3.46,'al. „Solidarności”','artery'),
  road('bankowy','gdwest',2.43,'Andersa · Słomińskiego','artery'),
  road('gdwest','gdeast',1.16,'Most Gdański · jezdnia górna','bridge',{deck:'bridge-gd'}),
  road('gdeast','praga',1.47,'Starzyńskiego · Targowa','artery'),
  road('gdeast','north',4.9,'Jagiellońska · Modlińska','artery'),
  road('north','bialo',6.8,'Modlińska · Światowida','artery'),
  road('south','siekwest',4.06,'Czerniakowska · al. Józefa Becka','artery'),
  road('mokotow','siekwest',6.25,'al. Witosa · al. Józefa Becka','artery'),
  road('siekwest','siekeast',1.34,'Most Siekierkowski','bridge',{deck:'bridge-siek'}),
  road('siekeast','lazeast',4.39,'Wał Miedzeszyński','artery'),
  road('siekeast','wiatraczna',4.25,'Trasa Siekierkowska · Ostrobramska · Grenadierów','artery'),
];
export type TrafficEvent = 'tram'|'train'|'concert'|'closure'|'airport';
export type Route = { nodes: Place[]; streets: string[]; km: number; baseMinutes: number };
const incident: Record<TrafficEvent,{at:number; until:number; roads: Place[]; factor:number}> = {
  tram:{at:85,until:155,roads:['palace','konst'],factor:1.68},
  train:{at:43,until:102,roads:['central'],factor:1.38},
  concert:{at:282,until:400,roads:['stadium','poneast'],factor:1.42},
  closure:{at:177,until:244,roads:['nowy','wisla'],factor:Infinity},
  airport:{at:135,until:235,roads:['airport'],factor:1.48},
};
export function activeEvents(minute:number, shifts:Record<TrafficEvent,number>):TrafficEvent[] {
  return (Object.keys(incident) as TrafficEvent[]).filter(id=>minute>=incident[id].at+shifts[id]&&minute<=incident[id].until+shifts[id]);
}
export const edgeBetween=(a:Place,b:Place)=>roads.find(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a));
export function canDrive(edge: Edge, from: Place, minute: number) {
  // A conservative weekday W–Z approach window for the illustrative shift.
  return (!edge.eveningOnly||minute>=120) && (!edge.direction||edge.a===from);
}
function baseTime(edge:Edge,minute:number, disruptions:TrafficEvent[]) {
  const peak=minute<120?1.36:minute<220?1.18:minute>420?.9:1;
  let time=edge.km*(edge.kind==='local'?2.9:edge.kind==='bridge'?2.05:2.1)*peak;
  for(const id of disruptions){
    const e=incident[id];
    if(id==='concert'&&[edge.a,edge.b].includes('poneast')&&
       (edge.deck==='bridge-pon'||[edge.a,edge.b].includes('stadium'))){
      time*=2.55;
      continue;
    }
    if((e.roads.length===1 && [edge.a,edge.b].includes(e.roads[0]!))||
       (e.roads.length>1&&(id==='concert'?[edge.a,edge.b].some(n=>e.roads.includes(n)):e.roads.includes(edge.a)&&e.roads.includes(edge.b))))time*=e.factor;
  }
  return time;
}
export function routeAlong(nodes:Place[],minute:number,events:TrafficEvent[]):Route|null {
  if(!nodes.length)return null;
  const result:Route={nodes,streets:[],km:0,baseMinutes:0};
  for(let i=1;i<nodes.length;i++){
    const from=nodes[i-1]!;
    const edge=edgeBetween(from,nodes[i]!);
    if(!edge||!canDrive(edge,from,minute))return null;
    const duration=baseTime(edge,minute,events);
    if(!Number.isFinite(duration))return null;
    result.streets.push(edge.street);
    result.km+=edge.km;
    result.baseMinutes+=duration;
  }
  return result;
}
export function route(from:Place,to:Place,minute:number,events:TrafficEvent[],preference:'time'|'distance'='time'):Route {
  const result=findRoute(from,to,minute,events,preference);
  if(!result)throw Error('Disconnected route '+from+' '+to);
  return result;
}
function findRoute(from:Place,to:Place,minute:number,events:TrafficEvent[],preference:'time'|'distance',crossRiver=true):Route|null {
  const visited=new Set<Place>();
  const scores=new Map<Place,number>([[from,0]]);
  const paths=new Map<Place,Route>([[from,{nodes:[from],streets:[],km:0,baseMinutes:0}]]);
  while(true){
    const current=[...scores.entries()].filter(([id])=>!visited.has(id)).sort((a,b)=>a[1]-b[1])[0];
    if(!current)return null;
    const [node,cost]=current;
    const prev=paths.get(node)!;
    if(node===to)return prev;
    visited.add(node);
    for(const edge of roads){
      const other=edge.a===node?edge.b:edge.b===node?edge.a:null;
      if(!other||(!crossRiver&&edge.kind==='bridge')||visited.has(other)||!canDrive(edge,node,minute))continue;
      const duration=baseTime(edge,minute,events);
      if(!Number.isFinite(duration))continue;
      const next=cost+(preference==='distance'?edge.km+.004*duration:duration);
      if(next>=(scores.get(other)??Infinity))continue;
      scores.set(other,next);
      paths.set(other,{nodes:[...prev.nodes,other],streets:[...prev.streets,edge.street],km:prev.km+edge.km,baseMinutes:prev.baseMinutes+duration});
    }
  }
}

export function viaBridge(from:Place,to:Place,minute:number,events:TrafficEvent[],deck:Art):Route|null {
  const edge=roads.find(road=>road.deck===deck);
  if(!edge)return null;
  const candidates:Route[]=[];
  for(const [entrance,exit] of [[edge.a,edge.b],[edge.b,edge.a]] as const){
    if(!canDrive(edge,entrance,minute))continue;
    const approach=findRoute(from,entrance,minute,events,'time',false);
    const departure=findRoute(exit,to,minute,events,'time',false);
    if(!approach||!departure)continue;
    const nodes=[...approach.nodes,...departure.nodes];
    if(new Set(nodes).size!==nodes.length)continue;
    candidates.push({nodes,streets:[...approach.streets,edge.street,...departure.streets],
      km:approach.km+edge.km+departure.km,baseMinutes:approach.baseMinutes+baseTime(edge,minute,events)+departure.baseMinutes});
  }
  return candidates.sort((a,b)=>a.baseMinutes-b.baseMinutes)[0]??null;
}

export const river = [
  [20.911,52.331],[20.944,52.315],[20.973,52.299],[20.993,52.280],[21.003,52.269],
  [21.0107,52.2614],[21.0165,52.2545],[21.0225,52.2493],[21.0302,52.245],[21.035,52.2419],
  [21.0412,52.2358],[21.0442,52.2302],[21.0494,52.2253],[21.0579,52.2214],
  [21.0715,52.221],[21.084,52.2194],[21.0932,52.2148],[21.0962,52.2029],[21.1076,52.183],[21.1220,52.162],
] as const;

export const otherCrossings = [
  {points:[[21.0203,52.2474],[21.0305,52.2489]], mode:'foot'}, // Kładka pieszo-rowerowa
  {points:[[21.0337,52.2368],[21.0439,52.2394]], mode:'rail'}, // Most Średnicowy
  {points:[[21.0064,52.2603],[21.0151,52.2621]], mode:'tram'}, // lower deck of Most Gdański
] as const;
const legacyBridges: {a:Place; b:Place; via:Place[]}[] = [
  {a:'nowy',b:'stadium',via:['ponwest','poneast']},
  {a:'wisla',b:'praga',via:['swietwest','swieteast','kijowska','targowa']},
  {a:'lazeast',b:'stadium',via:['poneast']},
  {a:'stadium',b:'praga',via:['targowa']},
  {a:'praga',b:'north',via:['gdeast']},
];
export function pathGeometry(path:readonly Place[]) {
  return path.flatMap((id,i)=>{
    const next=path[i+1];
    if(!next||edgeBetween(id,next))return [id];
    const expansion=legacyBridges.find(pair=>(pair.a===id&&pair.b===next)||(pair.a===next&&pair.b===id));
    return expansion?[id,...(expansion.a===id?expansion.via:[...expansion.via].reverse())]:[id];
  });
}

export function edgeGeometry(from:Place,to:Place):Coordinate[] {
  const edge=edgeBetween(from,to);
  const mid=edge?.shape??[];
  const p=places[from],q=places[to];
  return [[p.lon,p.lat],...(edge?.a===from?mid:[...mid].reverse()),[q.lon,q.lat]];
}

export function travelLegs(path:readonly Place[]) {
  const ids=pathGeometry(path);
  return ids.slice(1).map((to,i)=>{
    const from=ids[i]!;
    const edge=edgeBetween(from,to);
    // Keep a river crossing visible even on a long dispatch drive.
    const arrival=from==='targowa'&&to==='praga';
    const weight=Math.max(edge?.deck?2.45:arrival?1.8:.5,edge?.km??1);
    return {from,to,deck:edge?.deck,weight};
  });
}
export type TravelLeg=ReturnType<typeof travelLegs>[number];
export function journeyPosition(legs:readonly TravelLeg[],progress:number) {
  let remaining=legs.reduce((sum,leg)=>sum+leg.weight,0)*Math.min(1,Math.max(0,progress));
  for (const [i,leg] of legs.entries()) {
    if (remaining<=leg.weight||i===legs.length-1)
      return {...leg,index:i,fraction:Math.min(1,remaining/leg.weight)};
    remaining-=leg.weight;
  }
  return null;
}
