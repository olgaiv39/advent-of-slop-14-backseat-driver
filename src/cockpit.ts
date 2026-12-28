import { edgeBetween, journeyPosition, places, travelLegs } from './roads';
import type { Art,Place,TravelLeg } from './roads';
import type { State,Journey } from './engine';
import { weatherAt } from './weather';
import type { Weather } from './weather';
import { renderMap } from './map';
import { paintWilenski } from './wilenski';
import type { Plate } from './wilenski';

export const wiperModes=['off','intermittent','normal','fastWipe'] as const;
export type Wipers=typeof wiperModes[number];
export type Look={weather:Weather;blend:number;minute:number;pickup:boolean;actor:number|null;scene:Art;caption:string};
export const artPath=(art:Art|'cockpit')=>`./art/${art}.webp${art==='wilenski'?'?v=targowa-lanes':''}`;
export const driveDuration=(journey:Journey)=>Math.min(6500,3100+610*(journey.nodes.length-1));
export const personPath=(id:number)=>'./people/'+id+'.webp';
const imgs=new Map<string,HTMLImageElement>();
const streets=new Map<Art,HTMLImageElement>();
function street(art:Art){
  let target=streets.get(art);
  if(target)streets.delete(art);
  else {
    target=new Image();
    target.decoding='async';
    target.src=artPath(art);
  }
  streets.set(art,target);
  if(streets.size>8)streets.delete(streets.keys().next().value!);
  return target;
}
const image=(url:string)=>{
  let target=imgs.get(url);
  if(!target){target=new Image();target.decoding='async';target.src=url;imgs.set(url,target);}
  return target;
};
const lerp=(a:number,b:number,n:number)=>a+(b-a)*n;
const fraction=(n:number)=>n-Math.floor(n);
// Road centre and horizon in the original plates. Traffic shares the same vanishing point.
const sceneLines:Partial<Record<Art,readonly [number,number]>>={
  targowa:[.54,.76],zabkowska:[.73,.69],koneser:[.12,.66],
  saska:[.55,.72],wiatraczna:[.65,.78],stadium:[.18,.72],
  central:[.38,.73],onz:[.73,.80],bankowy:[.52,.77],ochota:[.31,.72],
  'wola-west':[.59,.70],wisla:[.56,.80],mokotow:[.52,.73],bialo:[.53,.70],
  'bridge-pon':[.53,.71],'bridge-low':[.52,.69],'bridge-wz':[.53,.65],
  'bridge-gd':[.53,.69],'bridge-siek':[.55,.71],
};

type Drop={x:number;y:number;size:number;flow:number;life:number};
const droplet=():Drop=>({x:Math.random(),y:Math.random()*.69,size:Math.random()**2*.005+.0009,flow:Math.random(),life:.35+Math.random()*.65});

export class Cockpit {
  canvas:HTMLCanvasElement|null=null;
  phone:HTMLCanvasElement|null=null;
  frame:ResizeObserver|null=null;
  ctx:CanvasRenderingContext2D|null=null;
  w=0;h=0;dpr=1;
  state:State|null=null;
  mode:Weather='rain';
  initial:Place='central';
  route:Place[]=[];
  animation:Journey|null=null;
  progress=1;
  private motionPaused=false;
  get paused(){return this.motionPaused;}
  set paused(value:boolean){
    if(value!==this.motionPaused)this.resetFrameTime();
    this.motionPaused=value;
  }
  resetFrameTime(){this.lastPaint=0;}
  reduced=false;
  low=false;
  wipers:Wipers='intermittent';
  present=false;
  private now=2.1;
  private wilenskiArrival=0;
  private nextPaint=0;
  private lastPaint=0;
  private legs:TravelLeg[]=[];
  private sweep=-1;
  private wetness=.65;
  private drops=Array.from({length:190},droplet);
  private level=1;
  private mapTimer=0;
  private locator:HTMLElement|null=null;
  private expandedMap:HTMLCanvasElement|null=null;
  private readonly car=image(artPath('cockpit'));
  private lastArt:Art|null=null;
  private fade=1;
  private art:Art|null=null;

  constructor(){requestAnimationFrame(this.tick);}

  attach(canvas:HTMLCanvasElement|null,phone:HTMLCanvasElement|null){
    this.frame?.disconnect();
    this.canvas=canvas;this.phone=phone;
    this.expandedMap=null;
    this.locator=canvas?.parentElement?.querySelector('#location-name')??null;
    this.ctx=canvas?.getContext('2d',{alpha:false})??null;
    if(!canvas)return;
    this.frame=new ResizeObserver(()=>this.resize());
    this.frame.observe(canvas);
    this.nextPaint=0;
    this.resize();
  }

  update(state:State|null,start:Place,weather:Weather,route:Place[],present:boolean){
    this.state=state;this.initial=start;this.mode=weather;this.route=route;this.present=present;
    this.mapTimer=0;
    if(!this.animation){
      const current=places[state?.location??start].art;
      street(current);
      const next=travelLegs(route)[0];
      if(next)street(next.deck??places[next.to].art);
    }
  }

  openMap(canvas:HTMLCanvasElement){
    this.expandedMap=canvas;
    this.drawNavigation();
  }

  private drawNavigation(){
    const location=this.state?.location??this.initial;
    const route=this.animation?.nodes??this.route;
    if(this.phone)renderMap(this.phone,location,route,[],this.progress,false);
    if(this.expandedMap?.closest('dialog')?.open)
      renderMap(this.expandedMap,location,route,this.state?.journeys??[],this.progress,true);
  }

  drive(journey:Journey|null){
    this.animation=this.reduced?null:journey;
    this.legs=this.animation?travelLegs(this.animation.nodes):[];
    this.progress=this.animation?0:1;
    this.mapTimer=0;
  }

  private resize(){
    const a=this.canvas;if(!a)return;
    this.w=a.clientWidth;this.h=a.clientHeight;
    if(!this.w||!this.h)return;
    this.dpr=Math.min(this.low?1:1.55,devicePixelRatio||1,Math.sqrt(1_200_000/(this.w*this.h)));
    const x=Math.round(this.w*this.dpr),y=Math.round(this.h*this.dpr);
    if(a.width!==x||a.height!==y){
      a.width=x;a.height=y;
      this.nextPaint=0;
    }
    this.mapTimer=0;
  }

  private look():Look{
    const s=this.state;const moving=this.progress<1?this.animation:null;
    const position=moving?journeyPosition(this.legs,this.progress):null;
    const wilenskiApproach=position?.from==='targowa'&&position.to==='praga';
    const cut=wilenskiApproach ? .54 : .70;
    const place=position?(position.fraction<cut?position.from:position.to):s?.location??this.initial;
    let scene:Art=places[place].art;
    let caption=places[place].name as string;
    if(position){
      const {deck,fraction,to,index}=position;
      if(deck&&fraction>=.08&&fraction<.84){
        scene=deck;
        caption=edgeBetween(position.from,position.to)?.street.split(' · ')[0]??caption;
      }
      const following=this.legs[index+1];
      const next=deck&&fraction<.08?deck:fraction<.84?places[to].art:following?.deck??(following?places[following.to].art:scene);
      if(next!==scene)street(next);
    }
    const time=s?Math.max(0,s.minute-(moving?moving.minutes*(1-this.progress):0)):185;
    const weather=s?weatherAt(s.settings.mode,s.settings.seed,time,s.settings.weatherTuning):{weather:this.mode,blend:1};
    return {weather:weather.weather,blend:weather.blend,minute:time,pickup:s?.phase==='pickup',
      actor:this.present?s?.ride?.id??null:null,scene,caption};
  }

  private tick=(stamp:number)=>{
    if(this.ctx&&this.w&&this.h&&!document.hidden&&stamp>=this.nextPaint){
      const started=performance.now();
      if(!this.paused&&!this.reduced)this.now+=Math.min(.11,(stamp-(this.nextPaint-(this.low?58:33)))/1000);
      const elapsed=this.lastPaint?stamp-this.lastPaint:0;
      this.lastPaint=stamp;
      if(!this.paused&&this.animation)this.progress=Math.min(1,this.progress+elapsed/driveDuration(this.animation));
      if(this.progress>=1)this.animation=null;
      const look=this.look();
      this.paint(this.ctx,this.w,this.h,look,this.dpr,Math.min(.18,Math.max(.026,elapsed/1000)));
      if(this.locator&&this.art===look.scene&&this.locator.textContent!==look.caption)this.locator.textContent=look.caption;
      if(this.canvas&&this.car.naturalWidth&&this.art){
        this.canvas.dataset.rendered='true';
        if(this.fade>=.95)this.canvas.dataset.scene=this.art;
      }
      if(this.phone&&stamp>=this.mapTimer){
        this.drawNavigation();
        this.mapTimer=stamp+(this.animation?66:440);
      }
      const paintCost=performance.now()-started;
      this.level=Math.max(.43,Math.min(1,this.level+(paintCost>13?-.035:.007)));
      this.nextPaint=stamp+(this.reduced?160:this.low?58:33);
    }
    requestAnimationFrame(this.tick);
  };

  private paint(c:CanvasRenderingContext2D,w:number,h:number,look:Look,pixel:number,dt:number){
    c.setTransform(pixel,0,0,pixel,0,0);
    c.fillStyle='#0c131d';c.fillRect(0,0,w,h);
    const width=Math.max(w,h*1.57),offset=(w-width)*.40;
    const sceneWidth=Math.min(width,w*1.60),sceneOffset=(w-sceneWidth)*.50;
    const moving=this.progress<1?this.animation:null;
    const speed=moving?Math.sin(Math.PI*this.progress)*.82:0;
    const dry=look.weather==='clear';
    const precipitation=(look.weather==='heavy'?1:look.weather==='rain'?.57:look.weather==='snow'?.70:0)*(.23+.77*look.blend);
    const rain=look.weather==='heavy'||look.weather==='rain';
    const fog=look.weather==='fog'?look.blend:look.weather==='heavy'?.27:look.weather==='snow'?.43:.0;
    const night=Math.min(.48,Math.max(0,(look.minute-65)/700));
    if(look.scene!==this.art&&street(look.scene).naturalWidth){
      this.lastArt=this.art;this.art=look.scene;this.fade=0;
      if(look.scene==='wilenski')this.wilenskiArrival=this.now;
    }
    this.fade=this.reduced?1:Math.min(1,this.fade+dt*2.7);
    this.wetness=lerp(this.wetness,dry?0:look.weather==='snow'?.29:.68+precipitation*.30,this.reduced?1:.035);
    const join=this.art==='wilenski'&&this.lastArt==='targowa'&&this.fade<1;
    const transitionHorizon=lerp(.553,.77*.535,this.fade);
    const framing=(art:Art):Plate=>{
      const wilenski=art==='wilenski';
      const frameWidth=wilenski?Math.min(sceneWidth,w*1.28):sceneWidth;
      const frameOffset=wilenski?(w-frameWidth)*.50:sceneOffset;
      const expand=speed*(wilenski?.019:.033);
      const shift=this.reduced?0:Math.sin(this.now*.52)*frameWidth*(wilenski?.0015:.005)*speed;
      const skyline=sceneLines[art]?.[1];
      const standardHeight=skyline ? .553/skyline : (art==='palace' ? .827 : .795);
      const height=join&&art==='targowa' ? transitionHorizon/.76 : wilenski
        ? (join ? transitionHorizon/.535 : .77) : standardHeight;
      return {x:frameOffset-frameWidth*expand+shift,y:-h*expand*.5,width:frameWidth*(1+expand*2),height:h*height*(1+expand)};
    };
    const cover=(art:Art|null,alpha:number)=>{
      if(!art)return;
      const texture=street(art);
      if(!texture.naturalWidth)return;
      const plate=framing(art);
      c.globalAlpha=alpha;
      c.drawImage(texture,plate.x,plate.y,plate.width,plate.height);
      c.globalAlpha=1;
    };
    if(this.fade<1)cover(this.lastArt,1);
    cover(this.art,this.fade);
    c.fillStyle=`rgba(5,11,25,${night})`;c.fillRect(0,0,w,h*.68);
    c.save();c.beginPath();c.rect(0,0,w,h*.674);c.clip();
    const wilenski=this.art==='wilenski'?framing('wilenski'):null;
    const horizon=wilenski?wilenski.y+wilenski.height*.535:h*(this.art==='palace'?.535:.553);
    const center=wilenski?wilenski.x+wilenski.width*.55:sceneOffset+sceneWidth*(this.art?sceneLines[this.art]?.[0]??.528:.528);
    if(dry){
      const roadMatte=c.createLinearGradient(0,horizon,0,h*.68);
      roadMatte.addColorStop(0,'#1c202700');roadMatte.addColorStop(1,'#20222963');
      c.fillStyle=roadMatte;c.fillRect(0,horizon,w,h*.68-horizon);
    }
    if(rain&&this.wetness>.2){
      const roadSheen=c.createLinearGradient(0,horizon,0,h*.685);
      roadSheen.addColorStop(0,'#778ea600');
      roadSheen.addColorStop(1,`rgba(123,154,178,${this.wetness*.17})`);
      c.fillStyle=roadSheen;
      c.beginPath();c.moveTo(center-w*.02,horizon);c.lineTo(center+w*.02,horizon);
      c.lineTo(center+w*.38,h*.685);c.lineTo(center-w*.44,h*.685);c.fill();
    }
    const neighborhood=this.art==='saska'||this.art==='zabkowska'||this.art==='koneser';
    if(wilenski)paintWilenski(c,wilenski,this.now-this.wilenskiArrival,this.reduced,fog,this.fade,this.wetness);
    else this.drawTraffic(c,w,h,horizon,center,speed,fog,look.pickup,neighborhood);
    if(look.weather==='snow')this.drawSnow(c,w,h,horizon,precipitation);
    if(fog>.01){
      const distanceFog=c.createLinearGradient(0,h*.22,0,h*.68);
      distanceFog.addColorStop(0,'rgba(118,138,150,0)');
      distanceFog.addColorStop(.64,`rgba(162,170,174,${fog*.46})`);
      distanceFog.addColorStop(1,'rgba(118,138,150,0)');
      c.fillStyle=distanceFog;c.fillRect(0,h*.22,w,h*.46);
    }
    if(rain||this.wetness>.18)this.drawWater(c,w,h,look.weather,precipitation,speed,dt);
    if((rain||this.wetness>.20)&&this.wipers!=='off'&&this.sweep>=0)this.blades(c,w,h,this.sweep);
    c.restore();
    if(this.car.naturalWidth)c.drawImage(this.car,offset,0,width,h);
    if(look.actor!==null){
      const face=image(personPath(look.actor));
      if(face.naturalWidth){
        const x=offset+width*.454,y=h*.099,mw=width*.18,mh=h*.092;
        c.save();c.beginPath();c.ellipse(x+mw/2,y+mh/2,mw*.54,mh*.57,0,0,Math.PI*2);c.clip();
        c.globalAlpha=.48;
        c.drawImage(face,0,face.naturalHeight*.14,face.naturalWidth,face.naturalHeight*.61,x,y,mw,mh);
        c.restore();
      }
    }
  }

  private drawTraffic(c:CanvasRenderingContext2D,w:number,h:number,horizon:number,center:number,speed:number,fog:number,pickup:boolean,neighborhood:boolean){
    const count=Math.floor((neighborhood?5:this.low?8:13)*this.level);
    for(let i=0;i<count;i++){
      const front=i%3===0;
      const z=1-fraction(i*.271+this.now*(front?.026:.012)*(1+speed*.28));
      const d=.025+z*z;
      const x=center+((front?-1:1)*(.034+((i%5)*.021))*w)*(d*2.8);
      const y=horizon+(h*.173)*d;
      const scale=Math.max(.95,43*d*w/1030);
      if(x<0||x>w)continue;
      const opacity=(.54+z*.44)*(1-fog*(1-z)*.64);
      c.fillStyle=`rgba(8,13,16,${opacity})`;
      c.beginPath();c.moveTo(x-scale*.74,y-scale*.06);c.lineTo(x-scale*.58,y-scale*.54);
      c.quadraticCurveTo(x,y-scale*.75,x+scale*.53,y-scale*.54);
      c.lineTo(x+scale*.79,y-scale*.04);c.lineTo(x+scale*.79,y+scale*.16);c.lineTo(x-scale*.76,y+scale*.16);c.fill();
      if(scale>7){
        c.fillStyle=front?'#66757c53':'#72818a67';
        c.beginPath();c.moveTo(x-scale*.47,y-scale*.15);c.lineTo(x-scale*.36,y-scale*.43);
        c.quadraticCurveTo(x,y-scale*.54,x+scale*.33,y-scale*.43);
        c.lineTo(x+scale*.45,y-scale*.15);c.closePath();c.fill();
        if(!front){c.fillStyle='#ded0b77e';c.fillRect(x-scale*.13,y+scale*.035,scale*.26,Math.max(1,scale*.06));}
      }
      for(const sign of [-1,1]){
        const hx=x+scale*.55*sign;
        const radius=Math.max(2,scale*(.29+fog*.23));
        const glow=c.createRadialGradient(hx,y,0,hx,y,radius);
        glow.addColorStop(0,front?'#fff5d8a0':'#ff655aab');glow.addColorStop(1,front?'#cfdeff00':'#ff443300');
        c.fillStyle=glow;c.fillRect(hx-radius,y-radius,radius*2,radius*2);
        c.fillStyle=front?'#fff1c8':'#d75949';c.fillRect(hx-scale*.095,y-scale*.035,Math.max(1,scale*.19),Math.max(1,scale*.07));
        if(this.wetness>.12){
          const reflection=c.createLinearGradient(0,y+1,0,y+scale*.77+3);
          reflection.addColorStop(0,front?`rgba(246,219,174,${this.wetness*.26})`:`rgba(242,65,41,${this.wetness*.29})`);
          reflection.addColorStop(1,'#0000');c.fillStyle=reflection;
          c.fillRect(hx-scale*.045,y+2,Math.max(1,scale*.09),scale*.8);
        }
      }
    }
    if(pickup&&this.wetness>.36){
      for(let i=0;i<4;i++){
        const x=w*(.78+i*.045),y=horizon+h*(.053+i*.011);
        const size=5+i*1.8;c.strokeStyle='#1a2024';c.lineWidth=2;
        c.beginPath();c.moveTo(x,y);c.lineTo(x-1,y+size*2);c.stroke();
        c.fillStyle=i%2?'#374750':'#634439';c.beginPath();c.ellipse(x,y,size,size*.41,0,Math.PI,0);c.fill();
      }
    }
  }

  private drawSnow(c:CanvasRenderingContext2D,w:number,h:number,horizon:number,amount:number){
    c.fillStyle='#d4e4ed41';
    for(const side of [0,1]){
      const x=side?w:0;
      c.beginPath();c.moveTo(w*.50,horizon+1);c.lineTo(x,h*.68);c.lineTo(x,h*.70);c.lineTo(w*.5,horizon+3);c.fill();
    }
    const count=Math.round(115*this.level*(this.low?.48:1));
    for(let i=0;i<count;i++){
      const d=fraction(i*.137),x=fraction(i*.719+this.now*(.01+d*.055))*w,y=fraction(i*.427+this.now*(.025+d*.14))*h*.68;
      c.fillStyle=`rgba(215,230,242,${amount*(.19+d*.55)})`;
      c.beginPath();c.arc(x,y,.5+d*d*2.6,0,7);c.fill();
    }
  }

  private drawWater(c:CanvasRenderingContext2D,w:number,h:number,weather:Weather,rain:number,speed:number,dt:number){
    const amount=weather==='snow'?.07:rain;
    const count=Math.min(this.drops.length,Math.floor((this.low?85:177)*this.level*(.27+rain*.73)));
    const period=this.wipers==='intermittent'?5.0:this.wipers==='normal'?2.45:1.35;
    const arc=this.now%period;
    const active=this.wipers!=='off'&&arc<Math.min(period*.83,1.10);
    const p=active?Math.sin(Math.PI*arc/Math.min(period*.83,1.10)):-1;
    this.sweep=p;
    for(let i=0;i<count;i++){
      let d=this.drops[i]!;
      if(!this.paused&&!this.reduced){
        d.y+=(.005+d.flow*.021+speed*.066)*dt;d.x+=(.002+speed*.008)*dt;
        if(d.y>.685||d.x>1||d.life<.025){d=droplet();d.y=rain>0?Math.random()*.18:0;d.life=amount>.05?d.life:0;this.drops[i]=d;}
        if(active){
          for(let k=0;k<2;k++){
            const px=.38+k*.33;
            const angle=Math.atan2(.705-d.y,(px-d.x)*w/h);
            const reach=Math.hypot((px-d.x)*w/h,.705-d.y);
            const blade=.14+p*1.53+k*.1;
            if(reach>.09&&reach<.49&&Math.abs(angle-blade)<.14)d.life*=.12;
          }
        }
        if(i%11===0&&d.life>.3){
          const next=this.drops[i+1];
          if(next&&next.life>.08&&Math.hypot(d.x-next.x,d.y-next.y)<.022){d.size=Math.min(.011,d.size+next.size*.55);next.life=.01;}
        }
      }
      const strength=d.life*(amount*.73+this.wetness*.31);
      if(strength<.04)continue;
      const x=d.x*w,y=d.y*h,r=Math.max(.7,d.size*w);
      const trail=r*(1.1+speed*3.4+d.flow*.6);
      c.strokeStyle=`rgba(7,15,28,${strength*.69})`;c.lineWidth=Math.max(.6,r*.47);
      c.beginPath();c.moveTo(x+trail*.20,y-trail*.59);c.quadraticCurveTo(x,y-r*.21,x,y+r*.48);c.stroke();
      c.strokeStyle=`rgba(210,225,230,${strength*.64})`;c.lineWidth=Math.max(.51,r*.18);
      c.beginPath();c.ellipse(x,y,r*.54,r*.73,.24,.64,3.8);c.stroke();
      c.fillStyle=`rgba(236,186,128,${strength*.52})`;c.fillRect(x+r*.26,y+r*.31,Math.max(.5,r*.25),Math.max(.5,r*.19));
    }
  }

  private blades(c:CanvasRenderingContext2D,w:number,h:number,progress:number){
    for(let i=0;i<2;i++){
      const x=w*(.38+i*.33),y=h*.705,a=.14+progress*1.53+i*.1;
      const endX=x-Math.cos(a)*h*.48,endY=y-Math.sin(a)*h*.48;
      const midX=lerp(x,endX,.45),midY=lerp(y,endY,.45);
      c.lineCap='round';c.strokeStyle='#080d11';c.lineWidth=4;c.beginPath();c.moveTo(x,y);c.lineTo(midX,midY);c.stroke();
      c.lineWidth=6;c.beginPath();c.moveTo(midX,midY);c.lineTo(endX,endY);c.stroke();
      c.lineWidth=1;c.strokeStyle='#6573796b';c.beginPath();c.moveTo(midX,midY-1);c.lineTo(endX,endY-1);c.stroke();
    }
  }
}
