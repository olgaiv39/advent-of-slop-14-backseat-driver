import { endMinute, totals } from './engine';
import type { State,comparePolicy } from './engine';
import { t,num,money,clock,actionName,phaseName,weatherName,shiftSummary } from './i18n';
import type { Language,Word } from './i18n';
import { passengers, passengerFor } from './passengers';
import { places } from './roads';
import { renderMap } from './map';
import { weatherModes,weatherSchedule } from './weather';
import type { WeatherMode } from './weather';

type ModeResult=ReturnType<typeof comparePolicy>;
export const recognise=(s:State):Word=>s.finished.some(p=>p.helpful)?'expert':
  s.ledger.unpaid>s.ledger.paid&&s.ledger.unpaid>3?'champion':
  s.settings.mode==='rain'||s.settings.mode==='heavy'?'rainPro':
  totals(s).rating>=4.65?'diplomat':'patient';
const person=(id:number)=>passengers[id]?.name??'—';
const reportNote=(status:'recovered'|'unavailable')=>status==='recovered'?'supplementaryRecovered':'supplementaryUnavailable';
function shiftDuration(minutes:number,lang:Language){
  if(minutes<=0||minutes>=60)return num(lang,minutes/60)+' '+t(lang,'hours');
  const short=minutes<.1?'<'+num(lang,.1):num(lang,Math.min(minutes,59.9));
  return short+' '+t(lang,'minutes');
}
function metrics(s:State,lang:Language){
  const n=(v:number)=>num(lang,v);
  const c=(v:number)=>money(lang,v);
  const net=totals(s);
  return [
    ['gross',c(s.ledger.gross)],['tips',c(s.ledger.tips)],['cancellation',c(s.ledger.cancellation)],
    ['commission',c(-s.ledger.commission)],['energy',c(-s.ledger.energy)],['wear',c(-s.ledger.wear)],
    ['rental',c(-net.rental)],['net',c(net.net)],['hourly',c(net.hourly)],['paid',n(s.ledger.paid)+' km'],
    ['unpaid',n(s.ledger.unpaid)+' km'],['waiting',n(s.ledger.waiting)+' '+t(lang,'minutes')],
    ['idle',n(s.ledger.idle)+' '+t(lang,'minutes')],
    ['cancelLoss',s.reportAccounting?.cancellation==='unavailable'||s.ledger.cancellationLoss===null?'—':c(s.ledger.cancellationLoss)],
    ['duration',shiftDuration(s.minute,lang)],['completed',String(s.finished.length)],['cancels',String(s.cancelled)],
    ['rating',net.rating?num(lang,net.rating,2)+' / 5':'—'],['fatigue',n(s.fatigue)+'%'],['stress',n(s.stress)+'%'],
  ] as const satisfies readonly (readonly [Word,string])[];
}
export function compareMarkup(first:State,second:State,lang:Language,auto:ModeResult|null){
  const read=(s:State)=>{
    const a=totals(s);return [s.ledger.gross,a.net,a.hourly,s.finished.length,s.ledger.unpaid,s.ledger.energy,a.rating,s.ledger.waiting,s.fatigue];
  };
  const labels:Word[]=['gross','net','hourly','completed','unpaid','energy','rating','waiting','fatigue'];
  const firstNums=read(first),secondNums=read(second);
  const value=(n:number,i:number)=>i<3||i===5?money(lang,n):num(lang,n,i===6?2:1)+(i===4?' km':i===7?' '+t(lang,'minutes'):i===8?'%':'');
  const diff=(n:number,i:number)=>(n>.001?'+':'')+value(Math.abs(n)<.001?0:n,i);
  return `<div class="comparison-result" id="comparison-result">
    <h3>${t(lang,auto?'autoLabel':'manualLabel')}</h3>
    <div class="table-wrap">
      <table><thead><tr><th></th><th>${t(lang,'original')}<small>${weatherName(lang,first.settings.mode)}</small></th><th>${t(lang,'compared')}<small>${weatherName(lang,second.settings.mode)}</small></th><th>${t(lang,'difference')}</th></tr></thead>
      <tbody>${labels.map((key,i)=>`<tr><th scope="row">${t(lang,key)}</th><td>${value(firstNums[i]!,i)}</td><td>${value(secondNums[i]!,i)}</td><td>${diff(secondNums[i]!-firstNums[i]!,i)}</td></tr>`).join('')}</tbody></table>
    </div>
    <p class="comparison-explanation">${t(lang,'compareWhy')} ${t(lang,'hourly')}: <strong>${diff(secondNums[2]!-firstNums[2]!,2)}</strong> · ${t(lang,'completed')}: <strong>${diff(secondNums[3]!-firstNums[3]!,3)}</strong> · ${t(lang,'unpaid')}: <strong>${diff(secondNums[4]!-firstNums[4]!,4)}</strong> · ${t(lang,'waiting')}: <strong>${diff(secondNums[7]!-firstNums[7]!,7)}</strong>.</p>
    ${auto?`<p class="small-note" id="decision-match">${t(lang,'exactChoices')} ${auto.matched} · ${t(lang,'substitutedChoices')} ${auto.substituted} · ${t(lang,'unusedChoices')} ${auto.unused}</p>
    ${auto.truncated?`<p class="small-note">${t(lang,'replayTruncated')}</p>`:''}
    <details><summary>${t(lang,'fallback')} · ${auto.fallbacks.length}</summary>
      <p>${t(lang,'fallbackNote')}</p><ul>${auto.fallbacks.map(e=>`<li><time>${clock(e.minute)}</time> ${phaseName(lang,e.phase)} · ${e.original?actionName(lang,e.original):'—'} → ${actionName(lang,e.substitute)}</li>`).join('')}</ul><p>${t(lang,'unused')}: ${auto.unused}</p></details>`:''}
    <p class="small-note">${t(lang,'compareNote')}</p>
    ${(auto&&!auto.historyMatches)||[first,second].some(s=>s.replayIncomplete||s.historicalAccounting||s.settings.itinerary==='original')?`<p class="small-note">${t(lang,'replayLimited')}</p>`:''}
  </div>`;
}
export function reportMarkup(s:State,lang:Language,original:State|null,mode:WeatherMode,result:ModeResult|null){
  const ranked=s.reportAccounting?.trips==='unavailable'||s.finished.some(trip=>trip.net===null)?[]:s.finished.flatMap(trip=>
    trip.net===null?[]:[{id:trip.id,net:trip.net}]).sort((a,b)=>b.net-a.net);
  const best=ranked[0],worst=ranked.at(-1),demanded=[...s.finished].sort((a,b)=>b.demanding-a.demanding)[0];
  const notes=new Set([s.reportAccounting?.trips,s.reportAccounting?.cancellation]);
  const helpful=s.finished.find(p=>p.helpful);
  const values=metrics(s,lang);
  const rate=totals(s);
  return `<article id="shift-report" class="report">
   <header class="report-header"><div><p class="eyebrow">${t(lang,'report')} · 17:00–${clock(s.minute)}</p>
     <h1>${t(lang,'receiptTitle')}</h1><p>${shiftSummary(lang,s)}</p></div>
     <button id="save-report" class="primary" type="button" data-voice="4"><span class="key-number" aria-hidden="true">4</span> ${t(lang,'download')}</button></header>
   ${s.minute>endMinute?`<p class="small-note" id="shift-overtime">${t(lang,'overtime')} · ${num(lang,s.minute-endMinute,2)} ${t(lang,'minutes')}</p>`:''}
   ${s.historicalAccounting?`<p class="small-note">${t(lang,'historicAccounting')}</p>`:''}
   ${[...notes].map(status=>status?`<p class="small-note">${t(lang,reportNote(status))}</p>`:'').join('')}
   <div class="results-strip"><div><span>${t(lang,'hourly')}</span><strong>${money(lang,rate.hourly)}</strong></div>
    <div><span>${t(lang,'net')}</span><strong>${money(lang,rate.net)}</strong></div>
    <div><span>${t(lang,'completed')}</span><strong>${s.finished.length}</strong></div>
    <div><span>${t(lang,'rating')}</span><strong>${rate.rating?num(lang,rate.rating,2)+' / 5':'—'}</strong></div></div>
   <div class="report-pair"><section><p class="eyebrow">${t(lang,'routes')}</p><canvas id="report-map" class="report-map" aria-label="${t(lang,'mapNote')}"></canvas>
      <p class="map-key"><span></span>${t(lang,'paid')} <span></span>${t(lang,'unpaid')}</p>
      <p class="small-note">${t(lang,'mapNote')}</p></section>
    <section class="recognition"><p class="eyebrow">${t(lang,recognise(s))}</p>
      <dl>
        <div><dt>${t(lang,'highest')}</dt><dd>${best?`${person(best.id)} · ${money(lang,best.net)}`:'—'}</dd></div>
        <div><dt>${t(lang,'lowest')}</dt><dd>${worst?`${person(worst.id)} · ${money(lang,worst.net)}`:'—'}</dd></div>
        <div><dt>${t(lang,'demanding')}</dt><dd>${demanded?person(demanded.id):'—'}</dd></div>
        <div><dt>${t(lang,'helpful')}</dt><dd>${helpful?`${person(helpful.id)} · ${places[helpful.destination??passengerFor(helpful.id,s.settings.itinerary==='original').dest].short}`:'—'}</dd></div>
      </dl></section></div>
   <section id="weather-comparison" class="comparison">
     <p class="eyebrow">${t(lang,'history')} · ${weatherName(lang,s.settings.mode)}</p><h2>${t(lang,'compareTitle')}</h2><p>${t(lang,'compareIntro')}</p>
     <div class="compare-controls"><label>${t(lang,'weather')} <select id="compare-mode">${weatherModes.map(w=>`<option value="${w}" ${w===mode?'selected':''}>${weatherName(lang,w)}</option>`).join('')}</select></label>
       <button id="replay" type="button" data-voice="2"><span class="key-number" aria-hidden="true">2</span> ${t(lang,'replay')}</button>
       <button id="compare" type="button" data-voice="3" class="primary" ${s.replayIncomplete?'disabled':''}>${t(lang,'compare')}</button></div>
     ${s.settings.itinerary==='original'||s.historicalAccounting?`<p class="small-note">${t(lang,'replayLimited')}</p>`:''}
     ${s.replayIncomplete?`<p class="small-note" id="replay-unavailable">${t(lang,'replayUnavailable')}</p>`:''}
     ${result?compareMarkup(s,result.shift,lang,result):original?compareMarkup(original,s,lang,null):''}
   </section>
   <div class="report-pair">
    <section><h2>${t(lang,'finances')}</h2><dl class="statement">${values.map(([key,value])=>`<div><dt>${t(lang,key)}</dt><dd>${value.replaceAll('<','&lt;')}</dd></div>`).join('')}</dl><p class="small-note">${t(lang,'operatingNote')}</p></section>
    <section class="logs"><h2>${t(lang,'timeline')}</h2>
      <details open><summary>${t(lang,'history')}</summary><ul>${weatherSchedule(s.settings.mode,s.settings.seed).filter(e=>e.minute<=s.minute).map(e=>`<li><time>${clock(e.minute)}</time> ${weatherName(lang,e.weather)}</li>`).join('')}</ul></details>
      <details><summary>${t(lang,'ratings')}</summary><ul>${s.finished.map(e=>`<li>${person(e.id)} · ${num(lang,e.rating,2)} / 5</li>`).join('')}</ul></details>
      <details><summary>${t(lang,'timeline')} · ${s.log.length}</summary><ol>${s.log.map(e=>`<li><time>${clock(e.minute)}</time> ${e.person!==null?`${person(e.person)} · `:''}${actionName(lang,e.action)}${e.action.startsWith('move:')?` · ${places[e.action.slice(5) as keyof typeof places].short}`:''}</li>`).join('')}</ol></details>
    </section>
   </div>
   </article>`;
}
export async function exportReport(s:State,lang:Language,current:()=>boolean=()=>true){
  const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=1050;
  const c=canvas.getContext('2d');if(!c)throw Error('Canvas unavailable');
  const texture=new Image();texture.src='./art/palace.webp';
  try{await texture.decode();}catch{/* typography and route map still render */}
  if(!current())return false;
  c.fillStyle='#efe4cf';c.fillRect(0,0,1440,1050);
  c.fillStyle='#111e28';c.fillRect(28,28,1384,305);
  if(texture.naturalWidth){
    c.globalAlpha=.73;c.drawImage(texture,0,texture.naturalHeight*.13,texture.naturalWidth,texture.naturalHeight*.50,28,28,1384,305);c.globalAlpha=1;
  }
  const shade=c.createLinearGradient(0,78,0,333);shade.addColorStop(0,'#15222d00');shade.addColorStop(1,'#0e1925ed');
  c.fillStyle=shade;c.fillRect(28,65,1384,268);
  c.fillStyle='#efe4cf';c.font='21px ui-monospace, monospace';c.fillText(`WARSZAWA   ·   17:00–${clock(s.minute)}   ·   ${weatherName(lang,s.settings.mode)}`,76,175);
  if(s.minute>endMinute)c.fillText(`${t(lang,'overtime')} · ${num(lang,s.minute-endMinute,2)} ${t(lang,'minutes')}`,76,209,1270);
  c.font='italic 64px Georgia';c.fillText(t(lang,'title'),74,268,1290);
  c.fillStyle='#26363d';c.font='22px Georgia';c.fillText(t(lang,'receiptTitle'),74,381);
  if(s.historicalAccounting){c.font='16px system-ui';c.fillText(t(lang,'historicAccounting'),390,381,960);}
  c.font='bold 34px Georgia';c.fillText(money(lang,totals(s).hourly),74,435);
  c.font='18px system-ui';c.fillText(t(lang,'hourly'),74,467);
  c.strokeStyle='#8c826c';c.beginPath();c.moveTo(74,488);c.lineTo(1364,488);c.stroke();
  const data=metrics(s,lang);
  c.font='16px system-ui';
  data.forEach(([id,value],i)=>{
    const x=i<10?76:435,y=527+i%10*40;
    c.fillStyle='#293634';c.fillText(t(lang,id),x,y,224);
    c.font='bold 16px system-ui';c.fillText(value,x+231,y,115);c.font='16px system-ui';
    c.strokeStyle='#b9ad983a';c.beginPath();c.moveTo(x,y+13);c.lineTo(x+333,y+13);c.stroke();
  });
  const map=document.createElement('canvas');map.width=525;map.height=382;
  renderMap(map,s.location,[],s.journeys,1,true,1);
  c.drawImage(map,830,512);
  c.font='16px system-ui';c.fillStyle='#293634';
  c.fillText(t(lang,'mapNote'),830,923,530);c.fillText(t(lang,'operatingNote'),75,983,1288);
  const status=s.reportAccounting?.cancellation;
  if(status)c.fillText(t(lang,reportNote(status)),75,953,1288);
  c.strokeStyle='#7a7966';c.strokeRect(17,17,1406,1016);
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!current())return false;
  if(!blob)throw Error('PNG export failed');
  const url=URL.createObjectURL(blob);const download=document.createElement('a');download.href=url;
  download.download=lang==='pl'?'piec-gwiazdek-raport.png':lang==='ru'?'pyat-zvyozd-otchet.png':'five-stars-shift-report.png';
  document.body.append(download);download.click();download.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
  return true;
}
