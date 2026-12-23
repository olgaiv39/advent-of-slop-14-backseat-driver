export const weatherModes=['clear','rain','heavy','snow','dynamic'] as const;
export type WeatherMode=typeof weatherModes[number];
export type Weather=Exclude<WeatherMode,'dynamic'>|'wet'|'fog';
export const factors={
  clear:{fare:1,demand:1,time:1,energy:1,impatience:1,fatigue:1},
  rain:{fare:1.3,demand:1.4,time:1.2,energy:1.1,impatience:1.2,fatigue:1.1},
  heavy:{fare:1.7,demand:1.8,time:1.5,energy:1.2,impatience:1.5,fatigue:1.3},
  snow:{fare:2,demand:2.2,time:1.8,energy:1.3,impatience:1.8,fatigue:1.5},
  wet:{fare:1,demand:1.08,time:1.08,energy:1.02,impatience:1.03,fatigue:1.05},
  fog:{fare:1.12,demand:1.16,time:1.32,energy:1.06,impatience:1.19,fatigue:1.2},
} as const;
export type Factor={ -readonly [K in keyof typeof factors.clear]:number };
export type WeatherTuning=Partial<Record<Weather,Partial<Factor>>>;
export const randomAt=(seed:number,stream:number,index:number)=>{
  let n=(seed^Math.imul(stream+1,0x9e3779b1)^Math.imul(index+1,0x85ebca77))>>>0;
  n=Math.imul(n^(n>>>16),0x7feb352d)>>>0;
  n=Math.imul(n^(n>>>15),0x846ca68b)>>>0;
  return ((n^(n>>>16))>>>0)/4294967296;
};
export function weatherSchedule(mode:WeatherMode,seed:number):{minute:number; weather:Weather}[]{
  if(mode!=='dynamic')return [{minute:0,weather:mode}];
  return [{minute:0,weather:'clear'},...([[100,'rain'],[195,'heavy'],[330,'wet'],[435,'fog']] as const).map(([m,weather],i)=>({minute:m+Math.floor(randomAt(seed,2,i)*11)-5,weather}))];
}
export function weatherAt(mode:WeatherMode,seed:number,minute:number,tuning:WeatherTuning={}):{weather:Weather; factor:Factor; blend:number}{
  const episodes=weatherSchedule(mode,seed);
  const i=Math.max(0,episodes.findLastIndex(e=>e.minute<=minute));
  const now=episodes[i]!;
  const from=episodes[Math.max(0,i-1)]!.weather;
  const blend=i===0?1:Math.max(0,Math.min(1,(minute-now.minute)/19));
  const result={} as Factor;
  const previous={...factors[from],...tuning[from]};
  const next={...factors[now.weather],...tuning[now.weather]};
  for(const key of Object.keys(factors.clear) as (keyof Factor)[])result[key]=previous[key]+(next[key]-previous[key])*blend;
  return {weather:now.weather,factor:result,blend};
}
