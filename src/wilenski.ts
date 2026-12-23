import { crossingAt,phaseAt,trafficAt } from './wilenski-traffic';
import type { Point } from './wilenski-traffic';

type Vertex = readonly [number,number,number];
const vanishingX=.55, vanishingY=.535, focalX=.86, focalY=2, eyeHeight=2.6;
export type Plate = {x:number;y:number;width:number;height:number};
type Texture = readonly [x:number,y:number,width:number,height:number];
const sideTexture:Texture=[0,0,512,160];
const endTexture:Texture=[0,160,136,170];
const skins:Record<string,HTMLImageElement>={};
function skin(type:'tram'|'road'){
  if(!skins[type]){
    const image=new Image();
    image.decoding='async';
    image.src=`./art/wilenski-${type}.webp`;
    skins[type]=image;
  }
  const image=skins[type];
  return image.naturalWidth?image:null;
}
function viewPoint([sideways,depth,height]:Vertex,plate:Plate):{x:number;y:number;depth:number} {
  return {x:plate.x+plate.width*(vanishingX+focalX*sideways/depth),
    y:plate.y+plate.height*(vanishingY+focalY*(eyeHeight-height)/depth),depth};
}
type Projected = ReturnType<typeof viewPoint>;

function shape(c:CanvasRenderingContext2D,points:readonly Projected[],colour:string){
  c.fillStyle=colour;c.beginPath();
  points.forEach(({x,y},i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();c.fill();
}

function texture(c:CanvasRenderingContext2D,img:HTMLImageElement,source:Texture,quad:readonly [Projected,Projected,Projected,Projected]){
  const [sx,sy,sw,sh]=source;
  const [tl,tr,br,bl]=quad;
  // Split the face into two affine triangles using the same projected diagonal.
  const triangle=(origin:Projected,u:Projected,v:Projected,opposite=false)=>{
    c.save();
    c.beginPath();c.moveTo(origin.x,origin.y);c.lineTo(u.x,u.y);c.lineTo(v.x,v.y);c.closePath();c.clip();
    const sign=opposite?-1:1;
    c.transform(sign*(u.x-origin.x)/sw,sign*(u.y-origin.y)/sw,sign*(v.x-origin.x)/sh,sign*(v.y-origin.y)/sh,origin.x,origin.y);
    c.drawImage(img,sx,sy,sw,sh,opposite?-sw:0,opposite?-sh:0,sw,sh);
    c.restore();
  };
  triangle(tl,tr,bl);
  triangle(br,bl,tr,true);
}

function carriage(c:CanvasRenderingContext2D,plate:Plate,front:Point,rear:Point,line:string,leading:boolean,trailing:boolean,skin:HTMLImageElement){
  const [fx,fy]=front,[rx,ry]=rear;
  const length=Math.hypot(fx-rx,fy-ry);
  if(length<.1)return;
  const dx=(fx-rx)/length,dy=(fy-ry)/length;
  const p=(u:number,v:number,z:number):Projected=>viewPoint([rx+dx*length*u-dy*v,ry+dy*length*u+dx*v,z],plate);
  if(p(0,0,0).depth<7||p(1,0,0).depth<7)return;
  const nearFront=p(1,0,0).depth<p(0,0,0).depth;
  const side=p(.5,1.14,0).depth<p(.5,-1.14,0).depth?1.14:-1.14;
  const far=-side;
  shape(c,[p(0,far,.03),p(1,far,.03),p(1,side,.03),p(0,side,.03)],'#111417ca');
  const body=[p(0,side,3.10),p(1,side,3.10),p(1,side,.19),p(0,side,.19)] as const;
  shape(c,body,'#65412e');
  texture(c,skin,sideTexture,body);
  shape(c,[p(0,far,3.10),p(1,far,3.10),p(1,side,3.10),p(0,side,3.10)],'#595a56');
  const end=nearFront?1:0;
  const left=nearFront?1.14:-1.14;
  const face=[p(end,left,3.10),p(end,-left,3.10),p(end,-left,.19),p(end,left,.19)] as const;
  shape(c,face,'#3c3936');
  if(!leading&&!trailing){
    const hinge=p(.34,0,3.10),arm=p(.71,0,4.27),contact=p(.49,0,4.86);
    const a=p(.48,-.56,4.86),b=p(.48,.56,4.86);
    c.strokeStyle='#2f3333';c.lineWidth=Math.max(.65,plate.width*.06/contact.depth);
    c.beginPath();c.moveTo(hinge.x,hinge.y);c.lineTo(arm.x,arm.y);c.lineTo(contact.x,contact.y);
    c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
  }
  if(nearFront?leading:trailing){
    texture(c,skin,endTexture,face);
    const sign=p(end,0,2.56);
    c.fillStyle='#ffcb70';
    c.font=`600 ${Math.max(3,plate.height*.35/sign.depth)}px monospace`;
    c.textAlign='center';c.fillText(line,sign.x,sign.y);
    for(const v of [-.78,.78]){
      const light=p(end,v,.73);
      c.fillStyle=nearFront?'#fff0c1':'#f0503d';
      c.beginPath();c.ellipse(light.x,light.y,Math.max(1,plate.width*.10/light.depth),Math.max(.7,plate.height*.12/light.depth),0,0,2*Math.PI);c.fill();
    }
  }
}


const roadTexture={
  bus:{side:[0,0,384,108],end:[384,0,112,126],width:2.52,height:2.96},
  car:{side:[0,126,384,130],end:[384,126,112,112],width:1.82,height:1.47},
} as const;

function roadVehicle(c:CanvasRenderingContext2D,plate:Plate,traffic:ReturnType<typeof trafficAt>[number],front:Point,rear:Point,image:HTMLImageElement,wet:number){
  if(traffic.kind==='tram')return;
  const [fx,fz]=front,[rx,rz]=rear;
  const length=Math.hypot(fx-rx,fz-rz);
  if(length<.7)return;
  const spec=roadTexture[traffic.kind],dx=(fx-rx)/length,dz=(fz-rz)/length;
  const p=(u:number,v:number,h:number)=>viewPoint([rx+dx*length*u-dz*v,rz+dz*length*u+dx*v,h],plate);
  if(p(0,0,0).depth<7||p(1,0,0).depth<7)return;
  const half=spec.width/2,side=p(.5,half,0).depth<p(.5,-half,0).depth?half:-half;
  const nearFront=p(1,0,0).depth<p(0,0,0).depth,end=nearFront?1:0;
  shape(c,[p(0,-half,.01),p(1,-half,.01),p(1,half,.01),p(0,half,.01)],'#19171ab8');
  const body=[p(1,side,spec.height),p(0,side,spec.height),p(0,side,0),p(1,side,0)] as const;
  const face=[p(end,half,spec.height),p(end,-half,spec.height),p(end,-half,0),p(end,half,0)] as const;
  if(traffic.kind==='car'){
    c.filter=['none','hue-rotate(25deg) brightness(1.09)','hue-rotate(-32deg) brightness(.89)'][traffic.hue]!;
  }
  if(side>0)texture(c,image,spec.side,body);
  else texture(c,image,spec.side,[body[1],body[0],body[3],body[2]]);
  shape(c,[p(.12,-half*.86,spec.height),p(.87,-half*.86,spec.height),p(.87,half*.86,spec.height),p(.12,half*.86,spec.height)],traffic.kind==='bus'?'#77756b':'#303840');
  if(!nearFront||traffic.kind==='bus')texture(c,image,spec.end,face);
  else{
    shape(c,face,'#333b43');
    shape(c,[p(1,half*.76,spec.height*.88),p(1,-half*.76,spec.height*.88),
      p(1,-half*.80,spec.height*.55),p(1,half*.80,spec.height*.55)],'#25323a');
  }
  c.filter='none';
  if(traffic.kind==='bus'&&!nearFront){
    const sign=p(end,0,spec.height*.81),size=Math.max(2.5,plate.height*.38/sign.depth);
    c.fillStyle='#242423';c.fillRect(sign.x-size*1.1,sign.y-size*.84,size*2.2,size);
    c.fillStyle='#ffce84';c.font=`600 ${size}px monospace`;c.textAlign='center';c.fillText(traffic.line,sign.x,sign.y);
  }
  for(const direction of [-1,1]){
    const lamp=p(end,half*.72*direction,spec.height*.39),road=p(end,half*.72*direction,.04);
    const radius=Math.max(.65,plate.width*(traffic.stopped?.105:.073)/lamp.depth);
    if(wet>.2){
      const reflect=c.createLinearGradient(road.x,road.y,road.x,road.y+radius*8);
      reflect.addColorStop(0,nearFront?'#fff5b974':'#d8615080');reflect.addColorStop(1,'#0000');
      c.fillStyle=reflect;c.fillRect(road.x-radius*.62,road.y,radius*1.24,radius*8*wet);
    }
    c.fillStyle=nearFront?'#fff3d4':traffic.stopped?'#f84332':'#c35145';
    c.beginPath();c.ellipse(lamp.x,lamp.y,radius,radius*.57,0,0,Math.PI*2);c.fill();
  }
}

function pedestrian(c:CanvasRenderingContext2D,plate:Plate,person:ReturnType<typeof crossingAt>[number]){
  const {x,depth,stride,tint,direction}=person;
  const pole=(side:number,height:number)=>viewPoint([x+side,depth,height],plate);
  const feet=pole(0,0),head=pole(0,1.66);
  const height=feet.y-head.y,body=pole(0,1.02),step=Math.sin(stride)*height*.115;
  c.lineCap='round';c.lineJoin='round';
  c.strokeStyle='#282a2d';c.lineWidth=Math.max(.85,height*.095);
  for(const side of [-1,1]){
    c.beginPath();c.moveTo(body.x,body.y);c.lineTo(feet.x+step*side,feet.y);c.stroke();
  }
  c.strokeStyle=['#354957','#665348','#343541','#584a41'][tint%4]!;
  c.lineWidth=Math.max(1.3,height*.28);
  c.beginPath();c.moveTo(body.x,body.y);c.lineTo(head.x+direction*height*.06,head.y+height*.27);c.stroke();
  c.fillStyle='#b38d75';
  c.beginPath();c.arc(head.x+direction*height*.06,head.y+height*.11,Math.max(.8,height*.088),0,Math.PI*2);c.fill();
}

function signals(c:CanvasRenderingContext2D,plate:Plate,time:number){
  const phase=phaseAt(time);
  const lamp=phase==='road'?2:phase==='amber'?1:0;
  const colors=['#ea4237','#f7b348','#68e197'] as const;
  for(const [x,y,spacing,radius] of [[.6325,.247,.0275,.0048],[.759,.274,.024,.0045]] as const){
    for(let i=0;i<3;i++){
      const px=plate.x+plate.width*x,py=plate.y+plate.height*(y+spacing*i);
      const r=plate.width*radius;
      c.fillStyle=i===lamp?colors[i]!:'#161917';
      c.beginPath();c.ellipse(px,py,r,r*.86,0,0,Math.PI*2);c.fill();
      if(i===lamp){
        c.fillStyle=i===2?'#b4f4cf':i===1?'#ffe9b6':'#ffb4a7';
        c.beginPath();c.arc(px,py,r*.36,0,Math.PI*2);c.fill();
      }
    }
  }
  const x=plate.x+plate.width*.709,y=plate.y+plate.height*.572;
  c.fillStyle=phase==='walk'?'#7ce6ab':'#ef564b';
  c.fillRect(x-1,y-2,2,4);
}

export function paintWilenski(c:CanvasRenderingContext2D,plate:Plate,seconds:number,still:boolean,fog:number,alpha:number,wet:number){
  const tram=skin('tram'),road=skin('road');
  const time=still?4.7:seconds;
  const layers:{depth:number;draw:()=>void}[]=[];
  for(const traffic of trafficAt(time)){
    for(const {front,rear,first,last} of traffic.sections){
      const depth=(front[1]+rear[1])/2;
      if(traffic.kind==='tram'&&tram)layers.push({depth,draw:()=>carriage(c,plate,front,rear,traffic.line,first,last,tram)});
      if(traffic.kind!=='tram'&&road)layers.push({depth,draw:()=>roadVehicle(c,plate,traffic,front,rear,road,wet)});
    }
  }
  for(const person of crossingAt(time))layers.push({depth:person.depth,draw:()=>pedestrian(c,plate,person)});
  c.save();
  c.globalAlpha=alpha*(1-fog*.27);
  signals(c,plate,time);
  layers.sort((a,b)=>b.depth-a.depth);
  layers.forEach(layer=>layer.draw());
  c.restore();
}
