type Point = readonly [number,number];
type Vertex = readonly [number,number,number];

const vanishingX=.535, vanishingY=.535, focalX=.86, focalY=2, eyeHeight=2.6;
function onTrack([x,y]:Point):Point {
  const depth=eyeHeight*focalY/(y-vanishingY);
  return [(x-vanishingX)*depth/focalX,depth];
}

// The movement paths are aligned to the painted rails. Their connections
// follow OSM ways 48104449/48378681, 35215471/314764236 and 309536419/309536420.
const movements = [
  { line:'3', paths:[
    [.522,.571],[.534,.592],[.550,.625],[.559,.659],
    [.562,.709],[.555,.780],[.538,.885],[.516,1.03],
  ], cue:0, inspection:.47 },
  { line:'13', paths:[
    [.366,.987],[.408,.863],[.450,.772],[.464,.713],
    [.450,.671],[.402,.641],[.337,.625],[.244,.623],
    [.112,.642],[-.06,.676],
  ], cue:9, inspection:.70 },
  { line:'23', paths:[
    [-.09,.655],[.043,.641],[.159,.627],[.292,.615],
    [.374,.611],[.429,.609],[.468,.602],[.488,.590],
    [.505,.575],[.511,.561],
  ], cue:19, inspection:.52 },
] as const;
const tracks=movements.map(({line,paths,cue,inspection})=>{
  const points=paths.map(onTrack);
  const cumulative=[0];
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1]!,[x,y]=points[i]!;
    cumulative.push(cumulative[i-1]!+Math.hypot(x-a,y-b));
  }
  return {line,points,cumulative,length:cumulative.at(-1)!,cue,inspection};
});
type Track = typeof tracks[number];

function pointAt(track:Track,distance:number):Point {
  const d=Math.min(Math.max(0,distance),track.length);
  const next=track.cumulative.findIndex((length,i)=>i>0&&length>=d);
  const [a,b]=track.points[next-1]!,[x,y]=track.points[next]!;
  const fraction=(d-track.cumulative[next-1]!)/(track.cumulative[next]!-track.cumulative[next-1]!);
  return [a+(x-a)*fraction,b+(y-b)*fraction];
}

export type Plate = {x:number;y:number;width:number;height:number};
type Texture = readonly [x:number,y:number,width:number,height:number];
const sideTexture:Texture=[0,0,512,160];
const endTexture:Texture=[0,160,136,170];
let skin:HTMLImageElement|undefined;

function tramSkin(){
  if(!skin){
    skin=new Image();
    skin.decoding='async';
    skin.src='./art/wilenski-tram.webp';
  }
  return skin.naturalWidth?skin:null;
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

export function paintWilenskiTrams(c:CanvasRenderingContext2D,plate:Plate,seconds:number,still:boolean,fog:number,alpha:number){
  const image=tramSkin();
  if(!image)return;
  const cars:{front:Point;rear:Point;line:string;leading:boolean;trailing:boolean;depth:number}[]=[];
  for(const track of tracks){
    // Offset releases so that the three vehicles do not enter the switches together.
    const elapsed=(seconds-track.cue+240)%48;
    const ramps=elapsed<3?elapsed*elapsed/6:elapsed-1.5;
    const head=still?track.length*track.inspection:27+ramps*6.2;
    if(head>track.length+27)continue;
    for(let i=0;i<3;i++){
      const n=head-i*9.1;
      const front=pointAt(track,n),rear=pointAt(track,n-8.8);
      cars.push({front,rear,line:track.line,leading:i===0,trailing:i===2,depth:viewPoint([front[0],front[1],0],plate).depth});
    }
  }
  c.save();
  c.globalAlpha=alpha*(1-fog*.27);
  cars.sort((a,b)=>b.depth-a.depth);
  for(const car of cars)carriage(c,plate,car.front,car.rear,car.line,car.leading,car.trailing,image);
  c.restore();
}
