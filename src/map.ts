import { edgeGeometry, journeyPosition, otherCrossings, pathGeometry, places, river, roads, travelLegs } from './roads';
import type { Place } from './roads';
import type { Journey } from './engine';

export function renderMap(canvas:HTMLCanvasElement, location:Place, route:Place[],journeys:Journey[]=[],
  progress=1, full=false,dprLimit=1.5){
  const c=canvas.getContext('2d'); if(!c)return;
  const w=canvas.clientWidth||canvas.width,h=canvas.clientHeight||canvas.height;
  if(!w||!h)return;
  const pixel=Math.min(dprLimit, window.devicePixelRatio||1);
  if(canvas.clientWidth){
    if(canvas.width!==Math.round(w*pixel))canvas.width=Math.round(w*pixel);
    if(canvas.height!==Math.round(h*pixel))canvas.height=Math.round(h*pixel);
  }
  c.setTransform(pixel,0,0,pixel,0,0);
  c.fillStyle='#101b23';c.fillRect(0,0,w,h);
  const city={west:20.940,east:21.116,south:52.159,north:52.332};
  const cd=places[location];
  const focus=route.length>1?pathGeometry(route).map(p=>places[p]):[cd];
  const lon=focus.map(x=>x.lon),lat=focus.map(x=>x.lat);
  const local={
    west:Math.min(...lon)-.010,east:Math.max(...lon)+.010,south:Math.min(...lat)-.010,north:Math.max(...lat)+.010,
  };
  const b=full?city:local;
  const centerX=(b.east+b.west)/2,centerY=(b.north+b.south)/2;
  const scale=Math.min((w-18)/(b.east-b.west)*1.48,(h-18)/(b.north-b.south));
  const xy=(x:number,y:number):[number,number]=>[w/2+(x-centerX)*scale/1.48,h/2-(y-centerY)*scale];
  const along=(from:Place,to:Place)=>edgeGeometry(from,to).map(([lon,lat])=>xy(lon,lat));
  const points=(ids:readonly Place[])=>{
    const nodes=pathGeometry(ids);
    return nodes.slice(1).flatMap((to,i)=>along(nodes[i]!,to).slice(i?1:0));
  };
  const line=(coords:[number,number][],color:string,width:number,dash:number[]=[])=>{
    if(coords.length<2)return;
    c.lineWidth=width;c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';c.setLineDash(dash);c.beginPath();
    coords.forEach(([x,y],i)=>i===0?c.moveTo(x,y):c.lineTo(x,y));c.stroke();c.setLineDash([]);
  };
  for(let i=16;i<w;i+=24)line([[i,0],[i,h]],'#263445',.4);
  for(let i=16;i<h;i+=24)line([[0,i],[w,i]],'#263445',.4);
  line(river.map(([x,y])=>xy(x,y)),'#2e5265',full?8:6);
  line(river.map(([x,y])=>xy(x,y)),'#42677a',full?1.1:.7);
  for(const {points:crossing,mode} of otherCrossings)
    line(crossing.map(([lon,lat])=>xy(lon,lat)),mode==='foot'?'#c08b68':'#9d8590',1,mode==='foot'?[1,3]:[2,2]);
  for(const r of roads)
    line(along(r.a,r.b),r.kind==='bridge'?'#9eb1a8':'#53646d',r.kind==='bridge'?2:r.kind==='artery'?1.25:.85,r.eveningOnly?[2,3]:[]);
  for(const j of journeys)line(points(j.nodes),j.paid?'#87c9b8':'#ddac79',j.paid?2.4:1.55,j.paid?[]:[4,4]);
  if(route.length>1)line(points(route),'#9fe4d2',full?3:2.4);
  if(full){
    c.font=(w<480?'10':'11')+'px system-ui';
    const labels:Place[]=[location,'praga','stadium','wiatraczna','saska','koneser','targowa','zabkowska',
      'bialo','airport','central','wola','mokotow','ochota','onz','palace','daszyn','konst','nowy','north'];
    const occupied:{x:number;y:number;w:number;h:number}[]=[];
    const annotate=(name:string,x:number,y:number,bridge=false)=>{
      c.fillStyle=bridge?'#a5c0ba':'#d5dad3';
      c.beginPath();c.arc(x,y,bridge?1.6:2,0,Math.PI*2);c.fill();
      const labelW=c.measureText(name).width;
      const candidates=[
        [x+6,y-4],[x-labelW-7,y+3],[x+6,y+14],[x-labelW-7,y-14],
        [x+13,y-17],[x-labelW-15,y+18],[x+22,y+23],[x-labelW-21,y-20],
        [x+29,y-27],[x-labelW-25,y+27],[x+16,y-37],[x+16,y+36],
      ] as const;
      const fit=candidates.map(([tx,ty])=>({x:tx,y:ty-10,w:labelW+4,h:13})).find(box=>
        box.x>=5&&box.x+box.w<=w-5&&box.y>=2&&box.y+box.h<h-3&&
        occupied.every(other=>box.x+box.w<other.x||other.x+other.w<box.x||box.y+box.h<other.y||other.y+other.h<box.y));
      if(!fit)return;
      occupied.push(fit);
      const tx=fit.x>x?fit.x-2:fit.x+fit.w,ty=fit.y+6;
      if(Math.hypot(tx-x,ty-y)>12)line([[x,y],[tx,ty]],'#91a8ad88',.55);
      c.fillStyle=bridge?'#a9c5c6':'#e2e8dd';c.fillText(name,fit.x,fit.y+10);
    };
    for(const id of new Set(labels)){
      const p=places[id];annotate(p.short,...xy(p.lon,p.lat));
    }
    if(w>=460){
      c.font='10px system-ui';
      for(const edge of roads.filter(road=>road.kind==='bridge')){
        const from=places[edge.a],to=places[edge.b];
        const name=edge.street.replace('Most ','').split(' · ')[0]!;
        annotate(name,...xy((from.lon+to.lon)/2,(from.lat+to.lat)/2),true);
      }
    }
    const [rx,ry]=xy(20.993,52.275);c.font='italic 13px Georgia';c.fillStyle='#85a9bc';c.fillText('Wisła',rx,ry);
  }
  let dot=xy(cd.lon,cd.lat);
  const position=progress<1?journeyPosition(travelLegs(route),progress):null;
  if(position){
    const path=along(position.from,position.to);
    const lengths=path.slice(1).map(([x,y],i)=>Math.hypot(x-path[i]![0],y-path[i]![1]));
    let distance=lengths.reduce((sum,n)=>sum+n,0)*position.fraction;
    for(const [i,length] of lengths.entries()){
      if(distance<=length||i===lengths.length-1){
        const [ax,ay]=path[i]!,[bx,by]=path[i+1]!;
        const portion=length?distance/length:0;
        dot=[ax+(bx-ax)*portion,ay+(by-ay)*portion];
        break;
      }
      distance-=length;
    }
  }
  c.fillStyle='#0b1317';c.beginPath();c.arc(...dot,7,0,Math.PI*2);c.fill();
  c.fillStyle='#edc48b';c.beginPath();c.arc(...dot,4.2,0,Math.PI*2);c.fill();
}
