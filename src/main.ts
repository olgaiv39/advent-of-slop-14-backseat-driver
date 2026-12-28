import './style.css';
import { apply,actions,begin,conditions,events,planned,comparePolicy,pickupExtra,totals } from './engine';
import type { Action,Settings,State,Journey } from './engine';
import { profiles,vehicles } from './economy';
import type { Economy,Vehicle } from './economy';
import { passengers } from './passengers';
import { places,startingAreas,route } from './roads';
import type { Place } from './roads';
import { factors,weatherModes } from './weather';
import type { Factor,Weather,WeatherMode } from './weather';
import { actionName,clock,languages,money,motivation,num,phaseName,pickupLine,t,voiceLine,weatherName } from './i18n';
import type { Language,Word } from './i18n';
import { Cockpit, driveDuration, personPath, wiperModes } from './cockpit';
import type { Wipers } from './cockpit';
import { backupBlob,openCheckpoint,saveKey } from './persistence';
import type { Saved } from './persistence';
import { economyBounds } from './save-schema';
import { renderMap } from './map';
import { exportReport,reportMarkup } from './report';
import { Voice } from './voice';
import { CabinSound } from './sound';

const app=document.querySelector<HTMLElement>('#app')!;
const checkpoint=openCheckpoint();
const initial=checkpoint.status;
const restored='value' in initial?initial.value:null;
const compactMotion=matchMedia('(prefers-reduced-motion: reduce)');
let lang:Language=restored?.lang??'en';
let state=restored?.state??null;
let original=restored?.original??null;
const defaultConfig=():Settings=>({seed:141217,mode:'dynamic',start:'central',vehicle:'hybrid',economy:{...profiles.hybrid}});
let config:Settings=restored?.config??defaultConfig();
let reduced=restored?.reduced??compactMotion.matches;
let wipers:Wipers=restored?.wipers??'intermittent';
let paused=restored?.paused??false;
let compareMode:WeatherMode=state?.settings.mode==='rain'?'clear':'rain';
let compared:ReturnType<typeof comparePolicy>|null=null;
let movingUntil=0;
let remaining=0;
const storageWords={protected:'storageProtected',unavailable:'storageUnavailable',failed:'storageFailed',conflict:'storageConflict'} as const;
let storageProblem:keyof typeof storageWords|null=initial.kind==='unavailable'?'unavailable':
  initial.kind==='damaged'||initial.kind==='unsupported'||initial.kind==='protected'?'protected':null;
let status:Word='voice';
let toastTimer:ReturnType<typeof setTimeout>;
let motionTimer:ReturnType<typeof setTimeout>;
let returnFocus:HTMLElement|null=null;
const view=new Cockpit();
const sound=new CabinSound();
const w=(key:Word)=>t(lang,key);
const by=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T|null;
const isLocked=()=>!reduced&&performance.now()<movingUntil;
const icons={
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16',
  wheel:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3.5 10 12 13l8.5-3M12 13v8',
  mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 1 1-6 0Zm-3 6v1a6 6 0 0 0 12 0v-1m-6 7v4m-3 0h6',
  sound:'M3 9h4l5-4v14l-5-4H3Zm13 0a5 5 0 0 1 0 6m2-9a9 9 0 0 1 0 12',
  arrow:'M4 12h15m-5-5 5 5-5 5',
  pause:'M9 5v14m6-14v14',
  play:'m9 5 11 7-11 7Z',
  close:'m6 6 12 12M18 6 6 18',
  reset:'M4 13a8 8 0 1 1 2.8 5.5M4 7v6h6',
  route:'M4 18c0-4 5-4 8-4s7-2 7-6M6 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm15-11a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
};
const icon=(key:keyof typeof icons)=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;
const voice=new Voice(handleVoice,next=>{
  status=next;
  const text=by('voice-status');if(text)text.textContent=w(status);
  const control=by<HTMLButtonElement>('voice-toggle');if(control)control.textContent=w(voice.on?'voiceOff':'voiceOn');
  const opener=by('voice-button');if(opener)opener.dataset.listening=String(voice.on);
});

function snapshot():Saved{return {version:1,lang,state,original,config,reduced,wipers,paused};}
function persistenceResult(result:ReturnType<typeof checkpoint.write>){
  storageProblem=result==='saved'?null:result;
  renderStorage();
}
function persist(){persistenceResult(checkpoint.write(snapshot()));}
function resetMotion(){
  clearTimeout(motionTimer);
  remaining=0;movingUntil=0;view.drive(null);
}
function loadStored(){
  const reread=checkpoint.retry();
  if(reread.kind==='unavailable'){persistenceResult('unavailable');return;}
  if(reread.kind==='damaged'||reread.kind==='unsupported'){persistenceResult('protected');return;}
  const restored='value' in reread?reread.value:null;
  if(restored){
    ({lang,state,original,config,reduced,wipers,paused}=restored);
  }else{
    state=null;original=null;config=defaultConfig();paused=false;
  }
  storageProblem=reread.kind==='protected'?'protected':null;
  compared=null;
  compareMode=state?.settings.mode==='rain'?'clear':'rain';
  resetMotion();render();
  if(reread.kind==='legacy')persist();
}
function reviewReplacement(){
  const consent=checkpoint.consent();
  if(!consent){persistenceResult('unavailable');return;}
  modal(w('storageReview'),`<p>${w('storageReplace')}</p>
    <div class="confirm-options">
      <button id="storage-back" type="button" data-voice="2">${w('back')}</button>
      ${consent.raw!==null?`<button id="storage-backup" type="button">${w('storageBackup')}</button>`:''}
      <button id="storage-confirm" class="primary" type="button" data-voice="1">${w('confirm')}</button>
    </div>`);
  by('storage-back')!.onclick=()=>by<HTMLDialogElement>('modal')!.close();
  const backup=by('storage-backup');
  if(backup&&consent.raw!==null){
    const raw=consent.raw;
    backup.onclick=()=>{
      try{
        const url=URL.createObjectURL(backupBlob(raw));
        try{
          const link=document.createElement('a');
          link.href=url;link.download='five-stars-warsaw-save.txt';link.click();
        }finally{setTimeout(()=>URL.revokeObjectURL(url),10000);}
      }catch{notify('storageBackupFailed');}
    };
  }
  by('storage-confirm')!.onclick=()=>{
    const result=checkpoint.replace(snapshot(),consent);
    if(result==='saved'||result==='conflict'||result==='unavailable')by<HTMLDialogElement>('modal')!.close();
    persistenceResult(result);
  };
}
function renderStorage(){
  const panel=by('storage-status');
  if(!panel)return;
  panel.hidden=!storageProblem;
  if(!storageProblem){panel.innerHTML='';return;}
  const loadLabel=storageProblem==='conflict'?'storageLoad':'storageRetry';
  panel.innerHTML=`<p role="status">${w(storageWords[storageProblem])}</p>
    <button id="storage-retry" type="button" class="tool">${w(loadLabel)}</button>
    ${storageProblem==='failed'?`<button id="storage-save-again" type="button" class="tool">${w('storageRetryWrite')}</button>`:''}
    <button id="storage-review" type="button" class="tool">${w('storageReview')}</button>`;
  by('storage-retry')!.onclick=()=>state?confirm(loadLabel,loadStored):loadStored();
  const saveAgain=by('storage-save-again');
  if(saveAgain)saveAgain.onclick=()=>{const result=checkpoint.retryWrite();if(result)persistenceResult(result);};
  by('storage-review')!.onclick=reviewReplacement;
}
function notify(key:Word){
  clearTimeout(toastTimer);
  const notice=by('notice');if(!notice)return;
  notice.textContent=w(key);notice.classList.add('notifying');
  toastTimer=setTimeout(()=>{if(notice.isConnected){notice.classList.remove('notifying');notice.textContent='';}},3400);
}
function options<T extends string>(choices:readonly T[],current:T,label:(id:T)=>string){
  return choices.map(id=>`<option value="${id}" ${id===current?'selected':''}>${label(id)}</option>`).join('');
}
function numberMark(i:number){return `<span class="key-number" aria-hidden="true">${i}</span>`;}
function render(journey:Journey|null=null){
  document.documentElement.lang=lang;
  const city=lang==='pl'?'Warszawa':lang==='ru'?'Варшава':'Warsaw';
  document.title=w('title')+' · '+city;
  const end=state?.phase==='end';
  const settings=!state;
  const sh=state;
  app.innerHTML=`
    <header class="masthead">
      <a href="./" class="brand" aria-label="${w('title')}">${icon('wheel')}<span class="brand-long">${w('title')}</span><span class="brand-short" aria-hidden="true">${city}</span></a>
      <span class="mast-title">${w('dispatch')}</span>
      <div class="top-tools">
        <button type="button" class="tool" id="voice-button" data-listening="${voice.on}" aria-label="${w('voice')}">${icon('mic')}<span>${w('voice')}</span></button>
        ${sh&&!end?`<button class="tool" id="pause" aria-label="${w(paused?'resume':'pause')}" aria-pressed="${paused}"  type="button">${icon(paused?'play':'pause')}<span>${w(paused?'resume':'pause')}</span></button>`:''}
        ${sh?`<button type="button" class="tool reset" id="restart" aria-label="${w('reset')}">${icon('reset')}<span>${w('reset')}</span></button>`:''}
        <nav class="language" aria-label="${w('languages')}">${languages.map(l=>`<button type="button" data-lang="${l}" lang="${l}" aria-current="${l===lang}">${l.toUpperCase()}</button>`).join('')}</nav>
      </div>
    </header>
    <aside id="storage-status" hidden></aside>
    ${end?reportMarkup(sh!,lang,original,compareMode,compared):`${cockpitMarkup(sh)}${settings?setupMarkup():sessionMarkup(sh!)}`}
    <footer><span>${w('fictional')}</span><span>${w('mapNote')}</span></footer>
    <div id="notice" role="status" aria-live="polite"></div>
    <dialog id="modal" aria-labelledby="modal-heading"><div id="modal-content"></div></dialog>`;
  bindShared();
  if(end)bindReport(sh!);
  else{
    view.attach(by<HTMLCanvasElement>('cockpit'),by<HTMLCanvasElement>('phone-map'));
    const forecast=sh?visibleRoute(sh):[];
    const weather=sh?conditions(sh).weather:config.mode==='dynamic'?'rain':config.mode;
    view.reduced=reduced||compactMotion.matches;view.low=reduced;view.paused=paused;
    view.wipers=wipers;
    if(journey)view.drive(journey);
    view.update(sh,config.start,weather,forecast,Boolean(sh&&sh.ride&&(sh.phase==='route'||sh.phase==='voice')));
    if(sh)bindSession(sh);else bindSetup();
  }
  if(end)view.attach(null,null);
  renderStorage();
}

function visibleRoute(s:State):Place[]{
  const r=s.ride;if(!r)return [];
  if(s.phase==='offer')return r.pickup.nodes;
  if(s.phase==='route')return planned(s,'time').nodes;
  if(s.phase==='voice')return r.trip?.nodes??[];
  if(s.phase==='pickup')return planned(s,'time').nodes;
  return [];
}

function cockpitMarkup(s:State|null){
  const origin=s?.location??config.start;
  const locale=places[origin];
  const weather=s?conditions(s).weather:config.mode==='dynamic'?'rain':config.mode;
  const r=s?.ride;
  const shown=s?visibleRoute(s):[];
  const street=s?.phase==='voice'?r?.trip?.streets[0]:undefined;
  const target=s?.phase==='offer'?r?.from:r?.to;
  return `<section class="scene ${s?'live':'opening'}" aria-label="${w('nav')} · ${locale.name}">
    <canvas id="cockpit" class="windscreen" aria-hidden="true"></canvas>
    <div class="scene-edge" aria-hidden="true"></div>
    ${s?`
    <div class="scene-locator"><span class="eyebrow">${w('clock')} · ${weatherName(lang,weather)}</span><strong id="clock">${clock(s.minute)}</strong><small id="location-name">${locale.name}</small></div>
    <button class="phone" id="open-map" type="button" aria-label="${w('map')}">
      <span class="phone-head">${icon('route')} <span>${w('nav')}</span><i></i></span>
      <canvas id="phone-map" width="220" height="100" aria-hidden="true"></canvas>
      <span class="phone-foot">${street??(target?places[target].short:locale.short)} ${icon('arrow')}</span>
    </button>
    <div class="vehicle-reads">
      <span>${w('fatigue')} <b>${Math.round(s.fatigue)}%</b></span>
      <span>${w('stress')} <b>${Math.round(s.stress)}%</b></span>
      <span>${w('rating')} <b>${s.finished.length?num(lang,totals(s).rating,2):'—'}</b></span>
    </div>
    ${s.phase==='voice'&&r?`<div class="speaker"><img src="${personPath(r.id)}" alt=""><div><span class="eyebrow">${w('voicePhase')} · ${passengers[r.id]!.name}</span><blockquote>“${voiceLine(lang,r.id,s.settings.itinerary==='original')}”</blockquote></div></div>`:''}
    ${paused?`<div class="pause-overlay"><p>${w('paused')}</p><button id="paused-resume" class="primary" type="button">${w('resume')}</button></div>`:''}
    `: `<div class="opening-copy">
      <span class="eyebrow">WARSZAWA · 17:00–02:00</span>
      <h1>${w('title')}</h1><p class="subtitle">${w('subtitle')}</p><p class="lead">${w('lead')}</p>
      <a href="#setup" class="launch">${w('setup')} ${icon('arrow')}</a>
    </div>`}
    <div class="scene-caption" aria-hidden="true">${s&&shown.length>1?places[shown.at(-1)!].short:''}</div>
  </section>`;
}
const economyFields:[keyof Economy,Word,number][]=[
 ['unitPrice','unitPrice',.05],['efficiency','efficiency',.1],['commission','commissionPct',1],
 ['wear','wearRate',.01],['rental','rentRate',1],['base','baseRate',.5],['perKm','kmRate',.1],
];
function assumptionMarkup(){
  return `<details class="assumptions" id="assumptions"><summary>${w('assumptions')}</summary>
    <p>${w('assumed')}</p>
    <div class="assumption-inputs">${economyFields.map(([key,label,step])=>{
      const [min,max]=economyBounds[key];
      const scale=key==='commission'?100:1;
      const value=key==='commission'?Math.round(config.economy[key]*scale):config.economy[key];
      return `<label>${w(label)}
        <input type="number" data-economy="${key}" min="${min*scale}" max="${max*scale}" step="${step}" value="${value}"></label>`;
    }).join('')}</div>
    <div class="table-wrap"><table class="assumption-table"><thead><tr><th>${w('weather')}</th>${(['coefFare','coefDemand','coefTime','coefEnergy','coefMood','coefFatigue'] as const).map(key=>`<th>${w(key)}</th>`).join('')}</tr></thead>
    <tbody>${(['clear','rain','heavy','snow'] as const).map(id=>`<tr><th>${w(id)}</th>${Object.entries(factors[id]).map(([key,n],i)=>`<td><input data-factor="${key}" data-weather-mode="${id}" type="number" min=".25" max="4" step=".05" value="${config.weatherTuning?.[id]?.[key as keyof Factor]??n}"
      aria-label="${w(id)} · ${w((['coefFare','coefDemand','coefTime','coefEnergy','coefMood','coefFatigue'] as const)[i]!)}"></td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}
function setupMarkup(){
  return `<section class="panel setup" id="setup">
    <div class="section-head"><div><p class="eyebrow">${w('dispatch')}</p><h2>${w('setup')}</h2><p>${w('setupNote')}</p></div>
      <button class="primary" type="button" id="start" data-voice="1">${numberMark(1)}${w('start')} ${icon('arrow')}</button></div>
    <div class="settings-grid">
      <label>${w('weather')}<select id="weather-select">${options(weatherModes,config.mode,id=>weatherName(lang,id))}</select></label>
      <label>${w('district')}<select id="start-select">${options(startingAreas,config.start,id=>places[id].name)}</select></label>
      <label>${w('vehicle')}<select id="vehicle-select">${options(vehicles,config.vehicle,id=>w(id))}</select></label>
    </div>
    ${assumptionMarkup()}
  </section>`;
}
function decisionButton(s:State,a:Action,i:number){
  const isMove=a.startsWith('move:');
  const label=isMove?places[a.slice(5) as Place].name:actionName(lang,a);
  let detail='';
  if(a==='fast'||a==='short'){
    const p=planned(s,a==='fast'?'time':'distance');
    detail=`${num(lang,p.km)} km · ${Math.round(p.baseMinutes*conditions(s).factor.time)} ${w('minutes')}${p.streets[0]?' · '+p.streets[0]:''}`;
  }
  if(isMove){
    const p=route(s.location,a.slice(5) as Place,s.minute,events(s));
    detail=`${num(lang,p.km)} km · ${Math.round(p.baseMinutes*conditions(s).factor.time)} ${w('minutes')}`;
  }
  return `<button type="button" data-action="${a}" data-voice="${i+1}" class="${i===0?'primary ':''}decision"
    ${paused||isLocked()?'disabled':''}>${numberMark(i+1)}<span>${label}${detail?`<small>${detail}</small>`:''}</span>${icon('arrow')}</button>`;
}

function sessionMarkup(s:State){
  const r=s.ride;const p=r?passengers[r.id]!:null;
  const phase=s.phase;
  const forecast=r?Math.round((r.pickup.baseMinutes+pickupExtra(s)*3.1)*conditions(s).factor.time):0;
  let content='';
  if(r&&p&&phase==='offer'){
    content=`<h2>${places[r.to].name}</h2><p class="ride-from">${w('pickup')} · ${places[r.from].name}</p>
      <dl class="ride-facts"><div><dt>${w('fare')}</dt><dd>${money(lang,r.quoted)}</dd></div><div><dt>${w('eta')}</dt><dd>${forecast} ${w('minutes')} · ${num(lang,r.pickup.km+pickupExtra(s))} km</dd></div>
        <div><dt>${w('deadline')}</dt><dd>${r.deadline!==null?clock(r.deadline):w(p.urgency>.67?'high':p.urgency>.35?'med':'low')}</dd></div></dl>
      ${places[r.to].demand<.60?`<p class="important">${w('lowDemand')}</p>`:''}`;
  } else if(r&&p&&phase==='pickup'){
    content=`<div class="rider"><img src="${personPath(r.id)}" alt=""><div><h2>${p.name}</h2><p>${motivation(lang,r.id)}</p></div></div>
      <blockquote>“${pickupLine(lang,p.issue,s.settings.itinerary==='original'?undefined:r.from)}”</blockquote><p class="small-note">${w('pickupInfo')}</p>`;
  } else if(r&&p&&phase==='route'){
    const fast=planned(s,'time'),short=planned(s,'distance');
    content=`<h2>${places[r.to].name}</h2><p>${p.name} · ${motivation(lang,r.id)}</p>
      <p class="small-note">${fast.nodes.join()===short.nodes.join()?w('routeSame'):w('routeInfo')}</p>
      ${r.deadline!==null?`<p class="deadline">${w('deadline')} · ${clock(r.deadline)}</p>`:''}`;
  } else if(r&&p&&phase==='voice'){
    content=`<h2>${p.name}</h2><p>${motivation(lang,r.id)}</p><p class="small-note">${w('shortcutHint')}</p>
      ${r.deadline!==null?`<p class="deadline">${w('deadline')} · ${clock(r.deadline)} · ${w('eta')} ${Math.round((r.trip?.baseMinutes??0)*conditions(s).factor.time)} ${w('minutes')}</p>`:''}`;
  } else if(r&&phase==='receipt'){
    const latest=s.finished.at(-1);
    const success=latest?.id===r.id;
    content=success?`<h2>${places[r.to].name}</h2><p>${w(latest.rating>=4.3?'feedbackGood':'feedbackMixed')}</p>
      <dl class="ride-facts"><div><dt>${w('fare')}</dt><dd>${money(lang,latest.gross)}</dd></div><div><dt>${w('tip')}</dt><dd>${money(lang,latest.tip)}</dd></div>
      <div><dt>${w('rating')}</dt><dd>${num(lang,latest.rating,2)} / 5</dd></div></dl>
      ${latest.onTime!==null?`<p class="deadline">${w(latest.onTime?'madeDeadline':'missedDeadline')}</p>`:''}`
      :`<h2>${w('cancelled')}</h2><p>${w('cancelledInfo')}</p>`;
  } else content=`<h2>${places[s.location].name}</h2><p>${w(s.fatigue>=82?'fatigueWarn':'dispatchMsg')}</p><p class="running-total">${w('net')} <strong>${money(lang,totals(s).net)}</strong></p>`;
  const available=actions(s);
  const news=events(s);
  return `<section id="decision-panel" class="panel shift-panel" data-phase="${phase}">
    <div class="drive-tools">
      <label>${w('wipers')} <select id="wiper-select">${options(wiperModes,wipers,id=>w(id))}</select></label>
      <button id="sound" type="button" class="tool" aria-pressed="${sound.on}">${icon('sound')} ${w('sound')}</button>
      <button id="effects" type="button" class="tool" aria-pressed="${reduced}">${w('effects')}</button>
    </div>
    <div class="decision-grid"><div class="story" aria-live="polite">
      <p class="eyebrow">${phaseName(lang,phase)}</p>${content}
    </div><div class="choices ${phase==='dispatch'?'dispatch-actions':''}">${available.map((a,i)=>decisionButton(s,a,i)).join('')}</div></div>
    ${news.length?`<div class="city-news"><span class="eyebrow">${w('event')}</span><p>${news.map(id=>w(id)).join(' ')}</p></div>`:''}
  </section>`;
}

function bindShared(){
  app.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach(button=>button.onclick=()=>{
    lang=button.dataset.lang as Language;persist();render(); app.querySelector<HTMLButtonElement>(`[data-lang="${lang}"]`)?.focus({preventScroll:true});
  });
  const button=by('pause');if(button)button.onclick=togglePause;
  const resume=by('paused-resume');if(resume)resume.onclick=togglePause;
  by('voice-button')!.onclick=showVoice;
  const restart=by('restart');if(restart)restart.onclick=()=>confirm('resetQ',()=>{
    state=null;original=null;compared=null;paused=false;resetMotion();persist();render();window.scrollTo(0,0);
  });
  const dialog=by<HTMLDialogElement>('modal')!;
  dialog.onclick=event=>{if(event.target===dialog)dialog.close();};
  dialog.onclose=()=>{returnFocus?.focus({preventScroll:true});returnFocus=null;};
}
function bindSetup(){
  const start=by('start')!;
  const weather=by<HTMLSelectElement>('weather-select')!,place=by<HTMLSelectElement>('start-select')!,vehicle=by<HTMLSelectElement>('vehicle-select')!;
  start.onclick=startShift;
  weather.onchange=()=>{config={...config,mode:weather.value as WeatherMode};view.update(null,config.start,config.mode==='dynamic'?'rain':config.mode,[],false);persist();};
  place.onchange=()=>{config={...config,start:place.value as Place};view.update(null,config.start,config.mode==='dynamic'?'rain':config.mode,[],false);persist();};
  vehicle.onchange=()=>{
    const keep=(by<HTMLDetailsElement>('assumptions')?.open??false);
    config={...config,vehicle:vehicle.value as Vehicle,economy:{...profiles[vehicle.value as Vehicle]}};
    persist();render();if(keep)by<HTMLDetailsElement>('assumptions')!.open=true;by('vehicle-select')?.focus({preventScroll:true});
  };
  app.querySelectorAll<HTMLInputElement>('[data-factor]').forEach(input=>input.onchange=()=>{
    if(!input.value||!Number.isFinite(input.valueAsNumber))return;
    const valid=Math.max(+input.min,Math.min(+input.max,input.valueAsNumber));
    const key=input.dataset.factor as keyof Factor;const id=input.dataset.weatherMode as Weather;
    config.weatherTuning={...config.weatherTuning,[id]:{...config.weatherTuning?.[id],[key]:valid}};
    input.value=String(valid);persist();
  });
  app.querySelectorAll<HTMLInputElement>('[data-economy]').forEach(input=>input.onchange=()=>{
    if(!input.value||!Number.isFinite(input.valueAsNumber))return;
    const valid=Math.max(+input.min,Math.min(+input.max,input.valueAsNumber));
    const key=input.dataset.economy as keyof Economy;config.economy[key]=key==='commission'?valid/100:valid;
    input.value=String(valid);persist();
  });
}
function bindSession(s:State){
  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(button=>button.onclick=()=>choose(button.dataset.action as Action));
  by('open-map')!.onclick=()=>{
    modal(w('nav'),`<canvas class="expanded-map" id="expanded-map" aria-label="${w('mapNote')}"></canvas>
      <ul class="navigation-key"><li>${w('mapLegendRoad')}</li><li>${w('mapLegendTransit')}</li><li>${w('mapLegendAccess')}</li></ul>
      <p class="small-note">${w('mapNote')}</p>`);
    view.openMap(by<HTMLCanvasElement>('expanded-map')!);
  };
  by<HTMLSelectElement>('wiper-select')!.onchange=event=>{
    wipers=(event.target as HTMLSelectElement).value as Wipers;view.wipers=wipers;persist();
  };
  by<HTMLButtonElement>('effects')!.onclick=()=>{
    reduced=!reduced;view.reduced=reduced||compactMotion.matches;view.low=reduced;
    if(reduced){movingUntil=0;view.drive(null);unlock();}
    by('effects')?.setAttribute('aria-pressed',String(reduced));persist();
  };
  by<HTMLButtonElement>('sound')!.onclick=async()=>{
    try{await sound.toggle();sound.mix(conditions(s).weather==='rain'||conditions(s).weather==='heavy',false);}
    catch{notify('soundError');}
    by('sound')?.setAttribute('aria-pressed',String(sound.on));
  };
}
function startShift(){
  state=begin(config);paused=false;compared=null;original=null;view.drive(null);persist();render();window.scrollTo(0,0);
}
function unlock(){
  clearTimeout(motionTimer);
  if(paused)return;
  const pending=movingUntil-performance.now();
  if(pending>10){motionTimer=setTimeout(unlock,pending+10);return;}
  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(button=>button.disabled=false);
  sound.mix(Boolean(state&&['rain','heavy'].includes(conditions(state).weather)),false);
}
function choose(action:Action,allowEnd=false){
  if(!state||paused||isLocked())return;
  if(action==='end'&&!allowEnd){confirm('endQ',()=>choose('end',true));return;}
  const old=state;
  const next=apply(old,action);
  if(old===next)return;
  state=next;
  const journey=next.journeys.length>old.journeys.length?next.journeys.at(-1)!:null;
  const animationTime=journey&&!reduced&&!compactMotion.matches?driveDuration(journey):0;
  const animate=animationTime>0;
  movingUntil=animate?performance.now()+animationTime:0;
  persist();render(journey);
  if(animate){sound.cue();motionTimer=setTimeout(unlock,animationTime+20);}
  else if(old.phase==='pickup'||next.phase==='receipt')sound.cue(true);
  sound.mix(['rain','heavy'].includes(conditions(next).weather),animate);
  if(next.phase==='end')window.scrollTo(0,0);
  else if(next.phase==='voice')window.scrollTo({top:0,behavior:reduced?'instant':'smooth'});
  else {
    const title=document.querySelector<HTMLElement>('.story h2');
    if(title&&!animate){title.tabIndex=-1;title.focus({preventScroll:true});}
  }
}
function togglePause(){
  if(!state||state.phase==='end')return;
  if(!paused){remaining=Math.max(0,movingUntil-performance.now());clearTimeout(motionTimer);}
  else movingUntil=remaining?performance.now()+remaining:0;
  paused=!paused;persist();render();
  if(!paused)unlock();
  by(paused?'paused-resume':'pause')?.focus({preventScroll:true});
}
function modal(title:string,html:string){
  const dialog=by<HTMLDialogElement>('modal')!;const content=by('modal-content')!;
  returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
  content.innerHTML=`<div class="modal-head"><h2 id="modal-heading">${title}</h2><button class="tool" type="button" id="close-modal" aria-label="${w('close')}">${icon('close')}</button></div>${html}`;
  by('close-modal')!.onclick=()=>dialog.close();
  if(!dialog.open)dialog.showModal();
  by('close-modal')?.focus();
}
function confirm(key:Word,yes:()=>void){
  modal(w('confirm'),`<p>${w(key)}</p><div class="confirm-options"><button type="button" id="no" data-voice="2">${numberMark(2)}${w('back')}</button><button type="button" id="yes" class="primary" data-voice="1">${numberMark(1)}${w('confirm')}</button></div>`);
  by('yes')!.onclick=()=>{by<HTMLDialogElement>('modal')!.close();yes();};
  by('no')!.onclick=()=>by<HTMLDialogElement>('modal')!.close();
}
function showVoice(){
  modal(w('voice'),`<p>${w('voiceGuide')}</p><p>${w('voiceLocal')}</p><p id="voice-status" role="status">${w(status)}</p>
    <button type="button" class="primary" id="voice-toggle">${w(voice.on?'voiceOff':'voiceOn')}</button>`);
  by('voice-toggle')!.onclick=()=>voice.on?voice.stop():void voice.start(lang);
}
function bindReport(s:State){
  renderMap(by<HTMLCanvasElement>('report-map')!,s.location,[],s.journeys,1,true);
  by<HTMLSelectElement>('compare-mode')!.onchange=e=>{compareMode=(e.target as HTMLSelectElement).value as WeatherMode;};
  by('compare')!.onclick=()=>{
    if(s.replayIncomplete)return;
    compared=comparePolicy(s,compareMode);render();
    by('comparison-result')?.scrollIntoView({block:'nearest'});
  };
  by('replay')!.onclick=()=>{
    original=structuredClone(s);state=begin({...s.settings,mode:compareMode});compared=null;paused=false;
    view.drive(null);persist();render();window.scrollTo(0,0);
  };
  by<HTMLButtonElement>('save-report')!.onclick=async()=>{
    const button=by<HTMLButtonElement>('save-report')!;button.disabled=true;
    const current=()=>state===s&&button.isConnected;
    try{if(await exportReport(s,lang,current))notify('saved');}catch{if(current())notify('exportError');}
    finally{if(current())button.disabled=false;}
  };
}
function handleVoice(command:string):boolean{
  const open=by<HTMLDialogElement>('modal');
  const dialog=open?.open;
  let target:HTMLElement|null=null;
  if(dialog){
    if(command==='close')target=by('close-modal');
    else if(command==='confirm')target=by('yes');
    else target=open.querySelector<HTMLButtonElement>(`[data-voice="${command}"]`);
  }else if(command==='pause'&&!paused||command==='resume'&&paused)target=by('pause');
  else if(command==='map')target=by('open-map');
  else if(command==='start')target=by('start');
  else if(command==='end')target=app.querySelector('[data-action="end"]');
  else if(/^\d+$/.test(command))target=app.querySelector(`[data-voice="${command}"]`);
  else if(!state&&weatherModes.includes(command as WeatherMode)){
    const select=by<HTMLSelectElement>('weather-select');if(!select)return false;
    select.value=command;select.dispatchEvent(new Event('change'));return true;
  }else if(!state&&vehicles.includes(command as Vehicle)){
    const select=by<HTMLSelectElement>('vehicle-select');if(!select)return false;
    select.value=command;select.dispatchEvent(new Event('change'));return true;
  }else if(state?.phase==='end'&&weatherModes.includes(command as WeatherMode)){
    const select=by<HTMLSelectElement>('compare-mode');if(!select)return false;
    select.value=command;select.dispatchEvent(new Event('change'));return true;
  }
  if(!target&&!dialog&&!state&&command.startsWith('district:')){
    const input=by<HTMLSelectElement>('start-select');
    if(!input)return false;
    input.value=command.slice(9);input.dispatchEvent(new Event('change'));return true;
  }
  if(!target&&!dialog&&state&&state.phase!=='end'&&command.startsWith('wipers:')){
    const input=by<HTMLSelectElement>('wiper-select');
    if(!input)return false;
    input.value=command.slice(7);input.dispatchEvent(new Event('change'));return true;
  }
  if(!target&&!dialog&&command==='sound')target=by('sound');
  if(!target&&!dialog&&command==='effects')target=by('effects');
  if(!target&&!dialog&&command==='restart')target=by('restart');
  if(!target&&!dialog&&command.startsWith('lang:'))target=app.querySelector(`[data-lang="${command.slice(5)}"]`);
  if(!target||target instanceof HTMLButtonElement&&target.disabled)return false;
  target.click();return true;
}
document.addEventListener('keydown',event=>{
  if((event.target as HTMLElement|null)?.matches('input,select,textarea,button')||event.ctrlKey||event.metaKey||event.altKey)return;
  if(/^\d$/.test(event.key)&&handleVoice(event.key))event.preventDefault();
  if(event.key===' '&&state&&state.phase!=='end'&&!by<HTMLDialogElement>('modal')?.open){event.preventDefault();togglePause();}
});
window.addEventListener('storage',event=>{
  if(event.key!==null&&event.key!==saveKey)return;
  if(checkpoint.observe())persistenceResult('conflict');
});
document.addEventListener('visibilitychange',()=>view.resetFrameTime());
window.addEventListener('resize',()=>{if(state?.phase==='end')renderMap(by<HTMLCanvasElement>('report-map')!,state.location,[],state.journeys,1,true);});
render();
if(initial.kind==='legacy')persist();
