export class CabinSound{
  private context:AudioContext|null=null;
  private gain:GainNode|null=null;
  private water:GainNode|null=null;
  private motor:GainNode|null=null;
  on=false;
  async toggle(){
    if(!this.context){
      const c=new AudioContext();this.context=c;
      this.gain=c.createGain();this.gain.gain.value=0;this.gain.connect(c.destination);
      const noise=c.createBuffer(1,c.sampleRate*5,c.sampleRate);
      const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      const source=c.createBufferSource();source.buffer=noise;source.loop=true;
      const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1270;
      this.water=c.createGain();this.water.gain.value=.05;source.connect(filter).connect(this.water).connect(this.gain);source.start();
      const engine=c.createOscillator();engine.type='triangle';engine.frequency.value=43;
      this.motor=c.createGain();this.motor.gain.value=.024;engine.connect(this.motor).connect(this.gain);engine.start();
    }
    const c=this.context;await c.resume();
    this.on=!this.on;this.gain!.gain.setTargetAtTime(this.on?.25:0,c.currentTime,.12);
    if(!this.on)setTimeout(()=>{if(!this.on)void c.suspend();},700);
  }
  mix(rain:boolean,driving:boolean){
    if(!this.on||!this.context)return;
    const now=this.context.currentTime;
    this.water!.gain.setTargetAtTime(rain?.13:.052,now,.22);
    this.motor!.gain.setTargetAtTime(driving?.044:.018,now,.3);
  }
  cue(door=false){
    if(!this.on||!this.context)return;
    const c=this.context,t=c.currentTime;
    for(let i=0;i<(door?1:3);i++){
      const tone=c.createOscillator(),level=c.createGain();tone.type='triangle';
      tone.frequency.value=door?93:566;level.gain.setValueAtTime(.055,t+i*.31);
      level.gain.exponentialRampToValueAtTime(.0001,t+i*.31+.086);
      tone.connect(level).connect(this.gain!);tone.start(t+i*.31);tone.stop(t+i*.31+.095);
    }
  }
}
