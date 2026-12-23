import { places, river, roads } from './roads';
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
  const city={west:20.933,east:21.083,south:52.159,north:52.330};
  const cd=places[location];
  const focus=route.length>1?route.map(p=>places[p]):[cd];
  const lon=focus.map(x=>x.lon),lat=focus.map(x=>x.lat);
  const local={
    west:Math.min(...lon)-.010,east:Math.max(...lon)+.010,south:Math.min(...lat)-.010,north:Math.max(...lat)+.010,
  };
  const b=full?city:local;
  const centerX=(b.east+b.west)/2,centerY=(b.north+b.south)/2;
  const scale=Math.min((w-18)/(b.east-b.west)*1.48,(h-18)/(b.north-b.south));
  const xy=(x:number,y:number):[number,number]=>[w/2+(x-centerX)*scale/1.48,h/2-(y-centerY)*scale];
  const points=(ids:readonly Place[])=>ids.map(id=>xy(places[id].lon,places[id].lat));
  const line=(coords:[number,number][],color:string,width:number,dash:number[]=[])=>{
    if(coords.length<2)return;
    c.lineWidth=width;c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';c.setLineDash(dash);c.beginPath();
    coords.forEach(([x,y],i)=>i===0?c.moveTo(x,y):c.lineTo(x,y));c.stroke();c.setLineDash([]);
  };
  for(let i=16;i<w;i+=24)line([[i,0],[i,h]],'#263445',.4);
  for(let i=16;i<h;i+=24)line([[0,i],[w,i]],'#263445',.4);
  line(river.map(([x,y])=>xy(x,y)),'#2e5265',full?8:6);
  line(river.map(([x,y])=>xy(x,y)),'#42677a',full?1.1:.7);
  for(const r of roads)line(points([r.a,r.b]),r.kind==='bridge'?'#63838a':'#4c5459',r.kind==='bridge'?1.5:1);
  for(const j of journeys)line(points(j.nodes),j.paid?'#87c9b8':'#ddac79',j.paid?2.4:1.55,j.paid?[]:[4,4]);
  if(route.length>1)line(points(route),'#9fe4d2',full?3:2.4);
  if(full){
    c.font='11px system-ui';
    const labels:Place[]=['bialo','airport','central','stadium','praga','wola','mokotow','konst','onz','nowy','lazeast','north'];
    const occupied:{x:number;y:number;w:number;h:number}[]=[];
    for(const id of labels){
      const p=places[id];const [x,y]=xy(p.lon,p.lat);
      c.fillStyle='#d5dad3';c.beginPath();c.arc(x,y,2,0,Math.PI*2);c.fill();
      const labelW=c.measureText(p.short).width;
      const candidates=[
        [x+6,y-4],[x-labelW-7,y+3],[x+6,y+14],[x-labelW-7,y-14],
        [x+13,y-17],[x-labelW-15,y+18],[x+22,y+23],[x-labelW-21,y-20],
      ] as const;
      const fit=candidates.map(([tx,ty])=>({x:tx,y:ty-10,w:labelW+4,h:13})).find(box=>
        box.x>=5&&box.x+box.w<=w-5&&box.y>=2&&box.y+box.h<h-3&&
        occupied.every(other=>box.x+box.w<other.x||other.x+other.w<box.x||box.y+box.h<other.y||other.y+other.h<box.y));
      if(!fit)continue;
      occupied.push(fit);
      const tx=fit.x>x?fit.x-2:fit.x+fit.w,ty=fit.y+6;
      if(Math.hypot(tx-x,ty-y)>12)line([[x,y],[tx,ty]],'#91a8ad88',.55);
      c.fillStyle='#e2e8dd';c.fillText(p.short,fit.x,fit.y+10);
    }
    const [rx,ry]=xy(21.026,52.279);c.font='italic 13px Georgia';c.fillStyle='#85a9bc';c.fillText('Wisła',rx,ry);
  }
  const moving=route.length>1&&progress<1;
  let dot=xy(cd.lon,cd.lat);
  if(moving){
    const path=points(route);
    const step=Math.min(path.length-2,Math.floor(progress*(path.length-1)));
    const ratio=progress*(path.length-1)-step;
    const a=path[step]!,b=path[step+1]!;
    dot=[a[0]+(b[0]-a[0])*ratio,a[1]+(b[1]-a[1])*ratio];
  }
  c.fillStyle='#0b1317';c.beginPath();c.arc(...dot,7,0,Math.PI*2);c.fill();
  c.fillStyle='#edc48b';c.beginPath();c.arc(...dot,4.2,0,Math.PI*2);c.fill();
}
