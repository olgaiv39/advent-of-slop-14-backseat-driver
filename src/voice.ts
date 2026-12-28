import type { Language } from './i18n';
const locale:Record<Language,string>={en:'en-US',pl:'pl-PL',ru:'ru-RU'};
type Status='voiceLoading'|'voiceActive'|'voiceEnglish'|'voiceUnavailable'|'voiceError'|'voiceUnknown'|'voice';
type Recognition={
  lang:string; processLocally:boolean; continuous:boolean; interimResults:boolean;
  onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>;resultIndex:number})=>void)|null;
  onerror:((event:{error:string})=>void)|null; onend:(()=>void)|null;
  start:()=>void;stop:()=>void;
};
type Constructor={
  new():Recognition;
  available?:(arg:{langs:string[];processLocally:true;quality:'command'})=>Promise<string>;
  install?:(arg:{langs:string[];processLocally:true;quality:'command'})=>Promise<boolean>;
};
const languages:Record<string,string[]> = {
  '1':['one','first','jeden','pierwsza','один','первый'],
  '2':['two','second','dwa','druga','два','второй'],
  '3':['three','third','trzy','trzecia','три','третий'],
  '4':['four','fourth','cztery','czwarta','четыре','четвёртый'],
  '5':['five','pięć','piąta','пять'],
  '6':['six','sześć','szósta','шесть'],
  '7':['seven','siedem','siódma','семь'],
  '8':['eight','osiem','ósma','восемь'],
  '9':['nine','dziewięć','dziewiąta','девять'],
  '10':['ten','dziesięć','десять'], '11':['eleven','jedenaście','одиннадцать'], '12':['twelve','dwanaście','двенадцать'],
  pause:['pause','pauza','пауза','остановись'],resume:['resume','wznów','продолжить','дальше'],
  map:['map','mapa','карта'],close:['close','zamknij','закрыть'],confirm:['confirm','potwierdź','подтвердить'],
  start:['start','rozpocznij','начать'],end:['end','finish','zakończ','завершить'],
  rain:['rain','deszcz','дождь'],snow:['snow','śnieg','снег'],clear:['clear','bez opadów','ясно'],
  heavy:['heavy rain','ulewa','ливень'],dynamic:['changing weather','dynamic','zmienna pogoda','переменная погода'],
  'district:central':['central station','dworzec centralny','центральный вокзал'],
  'district:wola':['wola','воля'],'district:mokotow':['mokotów','mokotow','мокотув'],
  'district:praga':['praga','прага'],'district:airport':['airport','lotnisko','аэропорт'],
  'district:bialo':['białołęka','bialoleka','бялоленка'],
  'wipers:off':['wipers off','wyłącz wycieraczki','выключить дворники'],
  'wipers:intermittent':['intermittent wipers','wycieraczki przerywane','прерывистые дворники'],
  'wipers:normal':['normal wipers','wycieraczki normalne','обычные дворники'],
  'wipers:fastWipe':['fast wipers','szybkie wycieraczki','быстрые дворники'],
  sound:['sound','dźwięk','звук'],effects:['effects','efekty','эффекты'],
  restart:['new shift','nowa zmiana','новая смена'],
  'lang:en':['english','angielski','английский'],'lang:pl':['polish','polski','польский'],'lang:ru':['russian','rosyjski','русский'],
  petrol:['petrol','benzyna','бензин'],hybrid:['hybrid','hybryda','гибрид'],electric:['electric','elektryczny','электромобиль'],
};
export function commandFor(text:string):string|null {
  const clean=text.toLocaleLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').trim().replace(/\s+/g,' ')
    .replace(/^(option|number|numer|opcja|номер|вариант)\s+/u,'');
  if(/^([1-9]|1[012])$/.test(clean))return clean;
  return Object.entries(languages).find(([,aliases])=>aliases.includes(clean))?.[0]??null;
}
export class Voice {
  private active=false;
  private instance:Recognition|null=null;
  private pending=false;
  private generation=0;
  private restartTimer:ReturnType<typeof setTimeout>|undefined;
  private readonly invoke:(command:string)=>boolean;
  private readonly notify:(status:Status)=>void;
  constructor(invoke:(command:string)=>boolean,notify:(status:Status)=>void){
    this.invoke=invoke;this.notify=notify;
  }
  get on(){return this.active||this.pending;}
  stop(){
    this.generation++;
    this.pending=false;
    this.active=false;
    clearTimeout(this.restartTimer);
    const previous=this.instance;
    this.instance=null;
    if(previous){
      previous.onresult=null;previous.onerror=null;previous.onend=null;
      try{previous.stop();}catch{/* recognition has already ended */}
    }
    this.notify('voice');
  }
  async start(lang:Language){
    if(this.on)return;
    const host=window as unknown as {SpeechRecognition?:Constructor;webkitSpeechRecognition?:Constructor};
    const C=host.SpeechRecognition??host.webkitSpeechRecognition;
    if(!C?.available){this.notify('voiceUnavailable');return;}
    const generation=++this.generation;
    const current=()=>this.generation===generation;
    this.pending=true;
    this.notify('voiceLoading');
    try{
      const primary=locale[lang];
      let pack=primary;
      let status=await C.available({langs:[pack],processLocally:true,quality:'command'});
      if(!current())return;
      if(status==='unavailable'&&pack!=='en-US'){
        pack='en-US';status=await C.available({langs:[pack],processLocally:true,quality:'command'});
        if(!current())return;
      }
      if(status==='downloadable'&&C.install){
        const installed=await C.install({langs:[pack],processLocally:true,quality:'command'});
        if(!current())return;
        if(!installed)return;
      }else if(status!=='available')return;
      const r=new C();
      if(!('processLocally' in r))return;
      r.processLocally=true;r.lang=pack;r.continuous=true;r.interimResults=false;
      const listening=()=>current()&&this.active&&this.instance===r;
      r.onresult=event=>{
        if(!listening())return;
        for(let i=event.resultIndex;i<event.results.length;i++){
          if(!listening())return;
          const cmd=commandFor(event.results[i]?.[0]?.transcript??'');
          if(!cmd||!this.invoke(cmd))this.notify('voiceUnknown');
          else this.notify(pack===primary?'voiceActive':'voiceEnglish');
        }
      };
      r.onerror=event=>{
        if(!listening()||event.error==='no-speech'||event.error==='aborted')return;
        this.stop();this.notify('voiceError');
      };
      r.onend=()=>{
        if(!listening())return;
        clearTimeout(this.restartTimer);
        this.restartTimer=setTimeout(()=>{
          if(listening())try{r.start();}catch{this.stop();this.notify('voiceError');}
        },260);
      };
      this.pending=false;this.active=true;this.instance=r;r.start();
      this.notify(pack===primary?'voiceActive':'voiceEnglish');
    }catch{if(current()){this.stop();this.notify('voiceError');}}
    finally{if(current()&&this.pending){this.pending=false;this.notify('voiceUnavailable');}}
  }
}
