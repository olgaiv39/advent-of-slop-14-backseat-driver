const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const site=process.env.PLAY_URL || 'http://127.0.0.1:4173/advent-of-slop-14-backseat-driver/';
const capture=process.env.CAPTURE==='1';
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('five-stars-warsaw-v1')));
const sector=page=>page.locator('#decision-panel').getAttribute('data-phase');
const paint=page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const command=(page,name)=>page.locator(`[data-action="${name}"]`).click();

async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
  const errors=[];
  if(capture)await fs.mkdir('qa-output',{recursive:true});
  async function open(w,h,mobile=false,reduce=true,mock=false){
    const p=await browser.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,reducedMotion:reduce?'reduce':'no-preference',acceptDownloads:true});
    p.setDefaultTimeout(7500);
    if(mock)await p.addInitScript(()=>{
      window.SpeechRecognition=class {
        static available(options){window.speechPackOptions=options;return Promise.resolve('available');}
        processLocally=false;
        start(){window.testRecognition=this;}
        stop(){}
      };
      window.speak=(text)=>window.testRecognition.onresult({resultIndex:0,results:[[{transcript:text}]]});
    });
    p.on('pageerror',error=>errors.push(error.message));
    p.on('response',resp=>{if(resp.url().startsWith(site)&&resp.status()>=400)errors.push(`${resp.status()} ${resp.url()}`);});
    await p.goto(site,{waitUntil:'networkidle'});
    await p.getByRole('heading',{level:1}).first().waitFor();
    await p.locator('#cockpit[data-rendered]').waitFor();
    await paint(p);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    return p;
  }
  async function snap(p,name,fullPage=false){
    if(capture){
      if(await p.locator('#cockpit').count())await p.locator('#cockpit[data-rendered]').waitFor();
      await paint(p);await p.screenshot({path:`qa-output/${name}.jpg`,quality:84,fullPage});}
  }
  async function start(p,mode='rain'){
    await p.locator('#weather-select').selectOption(mode);
    await p.locator('#start').click();
    assert.equal(await sector(p),'offer');
  }

  try{
    const desktop=await open(1440,900);
    await snap(desktop,'desktop');
    await start(desktop,'heavy');
    await desktop.waitForTimeout(330);
    await snap(desktop,'rainy-cockpit');
    assert.match(await desktop.locator('.ride-facts').textContent(),/PLN/);
    await desktop.locator('#open-map').click();
    await desktop.getByRole('dialog').getByRole('heading',{name:'Navigation'}).waitFor();
    await desktop.keyboard.press('Escape');
    await desktop.locator('#wiper-select').selectOption('fastWipe');
    await desktop.locator('#sound').click();
    assert.equal(await desktop.locator('#sound').getAttribute('aria-pressed'),'true');
    await desktop.locator('#sound').click();
    await desktop.locator('#pause').click();
    assert.equal(await desktop.locator('#paused-resume').count(),1);
    assert.equal((await saved(desktop)).state.minute,0);
    await desktop.locator('#paused-resume').click();
    await command(desktop,'accept');
    assert.equal(await sector(desktop),'pickup');
    await command(desktop,'meet');
    assert.equal(await sector(desktop),'route');
    await command(desktop,'fast');
    assert.equal(await sector(desktop),'voice');
    await desktop.waitForTimeout(350);
    await snap(desktop,'passenger');
    if(capture){
      await desktop.setViewportSize({width:1200,height:630});
      const style=await desktop.addStyleTag({content:'advent-badge{visibility:hidden}footer{display:none}.masthead{min-height:50px;padding-top:5px}.scene{height:395px}.drive-tools{display:none}.decision-grid{padding-top:12px}.shift-panel{padding-bottom:0}.story h2{font-size:1.55rem}.decision{min-height:38px;padding-block:.3rem}.speaker{bottom:59px}'});
      await desktop.evaluate(()=>scrollTo(0,0));await desktop.waitForTimeout(320);
      await desktop.screenshot({path:'qa-output/preview.png'});
      await style.evaluate(el=>el.remove());
      await desktop.setViewportSize({width:1440,height:900});
    }
    const before=(await saved(desktop)).state;
    for(const l of ['pl','ru','en']){
      await desktop.locator(`[data-lang="${l}"]`).click();
      assert.equal(await desktop.locator('html').getAttribute('lang'),l);
      assert.deepEqual((await saved(desktop)).state,before);
    }
    assert.match(await desktop.locator('.speaker blockquote').textContent(),/Żwirki i Wigury/);
    await desktop.reload({waitUntil:'networkidle'});
    assert.equal(await sector(desktop),'voice');
    assert.deepEqual((await saved(desktop)).state,before);
    assert.equal(await desktop.locator('#wiper-select').inputValue(),'fastWipe');
    await command(desktop,'follow');
    assert.equal(await sector(desktop),'receipt');
    await command(desktop,'next');
    let cycles=0;
    while(!(await desktop.locator('#shift-report').count())&&cycles++<180){
      const phase=await sector(desktop);
      const opts={offer:'accept',pickup:'meet',route:'fast',voice:'explain',receipt:'next',dispatch:'wait'};
      const requested=opts[phase];
      const available=desktop.locator(`[data-action="${requested}"]`);
      if(await available.count())await available.click();
      else if(phase==='dispatch')await command(desktop,'tea');
      else await desktop.locator('[data-action]').first().click();
    }
    assert(cycles<180);
    const final=(await saved(desktop)).state;
    assert.equal(final.phase,'end');assert.equal(final.minute,540);
    assert(final.finished.length>=7&&final.ledger.unpaid>0&&final.ledger.paid>0);
    await snap(desktop,'end-of-shift',true);
    await desktop.locator('#compare-mode').selectOption('snow');
    await desktop.locator('#compare').click();
    await desktop.locator('#comparison-result table').waitFor();
    assert.equal(await desktop.locator('#comparison-result tbody tr').count(),9);
    const hourly=await desktop.locator('#comparison-result tbody tr').nth(2).locator('td').allTextContents();
    assert.notEqual(hourly[0],hourly[1]);
    if(capture)await desktop.locator('#weather-comparison').screenshot({path:'qa-output/weather-comparison.jpg',quality:87});
    for(const l of ['en','pl','ru']){
      await desktop.locator(`[data-lang="${l}"]`).click();
      const wait=desktop.waitForEvent('download');await desktop.locator('#save-report').click();
      const downloaded=await wait;
      assert(downloaded.suggestedFilename().endsWith('.png'));
      const bytes=await fs.readFile(await downloaded.path());
      assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1440,1050]);
      if(capture&&l==='en')await downloaded.saveAs('qa-output/shift-report.png');
    }
    await desktop.locator('#compare-mode').selectOption('clear');
    await desktop.locator('#replay').click();
    const restarted=await saved(desktop);
    assert.equal(restarted.state.settings.seed,final.settings.seed);
    assert.equal(restarted.state.settings.mode,'clear');
    assert.deepEqual(restarted.original,final);

    const modes=['clear','rain','heavy','snow','dynamic'];
    const sizes=[[1280,800,false],[768,1024,false],[390,844,true],[375,667,true],[1280,800,false]];
    for(let i=0;i<modes.length;i++){
      const [x,y,touch]=sizes[i];
      const p=await open(x,y,touch);
      if(i===2){await p.locator('[data-lang="pl"]').tap();await snap(p,'mobile');}
      if(i===3)await p.locator('[data-lang="ru"]').tap();
      await start(p,modes[i]);
      assert.equal((await saved(p)).state.settings.mode,modes[i]);
      await command(p,'accept');await command(p,'meet');await command(p,'fast');
      assert.equal(await sector(p),'voice');
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const speaker=p.locator('.speaker blockquote');
      assert(await speaker.evaluate(el=>el.scrollHeight<=el.clientHeight+1));
      await p.close();
    }

    const voices=await open(1280,800,false,true,true);
    await voices.locator('#voice-button').click();await voices.locator('#voice-toggle').click();
    await voices.waitForFunction(()=>window.testRecognition?.processLocally===true);
    assert.deepEqual(await voices.evaluate(()=>window.speechPackOptions),{langs:['en-US'],processLocally:true,quality:'command'});
    await voices.evaluate(()=>window.speak('close'));
    await voices.evaluate(()=>window.speak('heavy rain'));
    assert.equal(await voices.locator('#weather-select').inputValue(),'heavy');
    await voices.evaluate(()=>window.speak('one'));
    assert.equal(await sector(voices),'offer');
    await voices.evaluate(()=>window.speak('one'));
    assert.equal(await sector(voices),'pickup');

    const animation=await open(1280,800,false,false);
    await start(animation,'heavy');
    const beforeCanvas=await animation.locator('#cockpit').evaluate(c=>c.toDataURL('image/webp'));
    await animation.waitForTimeout(420);
    assert.notEqual(await animation.locator('#cockpit').evaluate(c=>c.toDataURL('image/webp')),beforeCanvas);
    const requested=[];
    const east=await open(1440,900);
    east.on('request',req=>{
      const match=req.url().match(/\/art\/([a-z-]+)\.webp(?:\?.*)?$/);
      if(match)requested.push(match[1]);
    });
    if(capture)await east.reload({waitUntil:'networkidle'});
    await east.locator('#start-select').selectOption('praga');
    await start(east,'rain');
    await east.locator('#cockpit[data-scene="wilenski"]').waitFor();
    assert(!requested.some(art=>['wiatraczna','bridge-siek','bialo','ochota'].includes(art)));
    await snap(east,'praga-after');
    await east.locator('#open-map').click();
    assert.match(await east.locator('.navigation-key').textContent(),/pedestrian|foot/);
    await snap(east,'road-map');
    await east.keyboard.press('Escape');
    if(capture){
      await east.setViewportSize({width:1200,height:630});
      await east.addStyleTag({content:'advent-badge{visibility:hidden}footer{display:none}.masthead{min-height:50px;padding-top:5px}.scene{height:412px}.drive-tools{display:none}.decision-grid{padding-top:10px}.shift-panel{padding-bottom:0}.story h2{font-size:1.55rem}.decision{min-height:38px;padding-block:.3rem}'});
      await east.evaluate(()=>scrollTo(0,0));
      await east.waitForTimeout(330);
      assert((await east.locator('#cockpit').evaluate(c=>c.toDataURL('image/webp'))).length>25000);
      await east.screenshot({path:'qa-output/preview.png'});
      await east.setViewportSize({width:1440,height:900});
    }
    const originalEast=await saved(east);
    await east.close();

    async function scene(place,art,mode,name,viewport=[1440,900],language='en'){
      const mobile=viewport[0]<500;
      const p=await open(viewport[0],viewport[1],mobile);
      if(language!=='en')await p.locator(`[data-lang="${language}"]`).click();
      await p.locator('#start-select').selectOption(place);
      await start(p,mode);
      await p.locator(`#cockpit[data-scene="${art}"]`).waitFor();
      assert.equal((await saved(p)).state.location,place);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await snap(p,name,mobile);
      await p.close();
    }
    const shots=[
      ['praga','wilenski','clear','wilenski'],
      ['targowa','targowa','clear','targowa'],
      ['zabkowska','zabkowska','clear','zabkowska'],
      ['koneser','koneser','clear','koneser'],
      ['saska','saska','clear','saska'],
      ['wiatraczna','wiatraczna','snow','wiatraczna'],
      ['stadium','stadium','heavy','stadium'],
      ['palace','palace','clear','palace'],
      ['onz','onz','clear','rondo-onz'],
      ['daszyn','wola','clear','rondo-daszynskiego'],
      ['wola','wola-west','clear','wola'],
      ['ochota','ochota','clear','ochota'],
      ['mokotow','mokotow','clear','mokotow'],
      ['bialo','bialo','clear','bialoleka'],
    ];
    for(const args of (capture?shots:shots.filter(([p])=>['koneser','saska','wiatraczna','stadium'].includes(p))))await scene(...args);
    await scene('zabkowska','zabkowska','rain','praga-mobile',[390,844],'pl');

    const legacy=await open(1440,900,false,false);
    await legacy.addInitScript(savedGame=>{
      const state=savedGame.state;
      delete state.settings.itinerary;
      state.location='nowy';
      state.minute=160;
      state.ride={...state.ride,id:5,from:'stadium',to:'konst',started:160,patience:100,
        pickup:{nodes:['nowy','stadium'],streets:['Most Poniatowskiego'],baseMinutes:8,km:2.65}};
      savedGame.reduced=false;
      localStorage.setItem('five-stars-warsaw-v1',JSON.stringify(savedGame));
    },originalEast);
    await legacy.reload({waitUntil:'networkidle'});
    assert.deepEqual((await saved(legacy)).state.ride.pickup.nodes,['nowy','ponwest','poneast','stadium']);
    assert.equal((await saved(legacy)).state.settings.itinerary,'original');
    await command(legacy,'accept');
    await legacy.locator('#cockpit[data-scene="bridge-pon"]').waitFor();
    await legacy.locator('#location-name').filter({hasText:'Most Poniatowskiego'}).waitFor();
    await snap(legacy,'bridge-crossing');
    await legacy.locator('#cockpit[data-scene="stadium"]').waitFor();
    assert.equal((await saved(legacy)).state.location,'stadium');
    await legacy.close();

    for(const [from,to,deck,name] of [
      ['gdwest','gdeast','bridge-gd','Most Gdański'],
      ['wzwest','wzeast','bridge-wz','Most Śląsko-Dąbrowski'],
      ['siekwest','siekeast','bridge-siek','Most Siekierkowski'],
    ]){
      const crossing=await open(1280,800,false,false);
      await crossing.addInitScript(({data,from,to,name})=>{
        const state=data.state;
        state.location=from;
        state.minute=185;
        state.ride={...state.ride,from:to,started:185,patience:100,
          pickup:{nodes:[from,to],streets:[name],baseMinutes:3,km:1}};
        data.reduced=false;
        localStorage.setItem('five-stars-warsaw-v1',JSON.stringify(data));
      },{data:originalEast,from,to,name});
      await crossing.reload({waitUntil:'networkidle'});
      await command(crossing,'accept');
      await crossing.locator('#location-name').filter({hasText:name}).waitFor();
      await crossing.locator(`#cockpit[data-scene="${deck}"]`).waitFor();
      assert.equal((await saved(crossing)).state.location,to);
      await snap(crossing,deck);
      await crossing.close();
    }

    const pickups=[
      ['praga',10,'Targowa','Targową','Targowa'],
      ['koneser',9,'Białostocka','Białostocką','Białostocka'],
      ['stadium',5,'Zieleniecka','Zielenieckiej','Zieleniecka'],
    ];
    for(const [place,id,...terms] of pickups){
      const p=await open(1280,800);
      await p.addInitScript(({data,place,id})=>{
        const state=data.state;
        state.location=place;
        if(place==='stadium'){
          state.minute=305;
          state.settings.mode='heavy';
        }
        state.phase='pickup';
        state.ride={...state.ride,id,from:place,to:'central',patience:100,deadline:null,trip:null};
        localStorage.setItem('five-stars-warsaw-v1',JSON.stringify(data));
      },{data:originalEast,place,id});
      await p.reload({waitUntil:'networkidle'});
      for(const [i,l] of ['en','pl','ru'].entries()){
        await p.locator(`[data-lang="${l}"]`).click();
        assert((await p.locator('.story blockquote').textContent()).includes(terms[i]));
      }
      await p.locator('[data-lang="en"]').click();
      if(place==='praga')await snap(p,'wilenski-pickup');
      if(place==='stadium')await snap(p,'rainy-evening');
      const before=(await saved(p)).state;
      await command(p,'loop');
      const after=(await saved(p)).state;
      assert(after.minute>before.minute&&after.ledger.unpaid>before.ledger.unpaid);
      assert.equal(after.phase,'route');
      await p.close();
    }
    const interchange=await open(1440,900,false,false);
    await interchange.locator('#start-select').selectOption('targowa');
    await start(interchange,'clear');
    await interchange.locator('#cockpit[data-scene="targowa"]').waitFor();
    const approaching=await saved(interchange);
    approaching.state.ride.from='praga';
    approaching.state.ride.patience=100;
    approaching.state.ride.pickup={nodes:['targowa','praga'],streets:['Targowa'],km:.57,baseMinutes:3};
    await interchange.evaluate(data=>localStorage.setItem('five-stars-warsaw-v1',JSON.stringify(data)),approaching);
    await interchange.reload({waitUntil:'networkidle'});
    await interchange.locator('#cockpit[data-scene="targowa"]').waitFor();
    const tramRequest=interchange.waitForResponse(response=>response.url().endsWith('/art/wilenski-tram.webp')&&response.ok());
    const roadRequest=interchange.waitForResponse(response=>response.url().endsWith('/art/wilenski-road.webp')&&response.ok());
    await command(interchange,'accept');
    await interchange.locator('#cockpit[data-scene="wilenski"]').waitFor();
    await Promise.all([tramRequest,roadRequest]);
    assert.equal((await saved(interchange)).state.location,'praga');
    await interchange.locator('[data-action="meet"]:enabled').waitFor();
    await command(interchange,'meet');
    await command(interchange,'fast');
    await interchange.locator('.speaker blockquote').waitFor();
    await interchange.evaluate(()=>window.scrollTo(0,0));
    const scenePixels=()=>interchange.locator('#cockpit').evaluate(canvas=>{
      const c=canvas.getContext('2d');
      const crop=c.getImageData(canvas.width*.16,canvas.height*.36,canvas.width*.47,canvas.height*.16);
      return Array.from(crop.data.filter((_,i)=>i%256===0));
    });
    await interchange.waitForTimeout(1800);
    const tramFrame=await scenePixels();
    await interchange.waitForTimeout(1800);
    assert.notDeepEqual(await scenePixels(),tramFrame);
    await interchange.close();

    for(const mode of ['clear','rain']){
      const p=await open(1440,900);
      await p.locator('#start-select').selectOption('praga');
      await start(p,mode);
      await p.locator('#cockpit[data-scene="wilenski"]').waitFor();
      await p.waitForTimeout(600);
      assert((await p.locator('#location-name').textContent()).includes('Dworzec Wileński'));
      if(capture)await p.screenshot({path:`qa-output/after-${mode}.jpg`,quality:90});
      await p.close();
    }
    assert.deepEqual(errors,[]);
    console.log(`Passed the Targowa approach and moving junction traffic during dialogue, with clear-weather and rain cockpit checks. Passed east-bank scene loading, bridge animation, legacy map migration and localized pickups. Passed a full 540-minute shift (${final.finished.length} rides), all five weather modes, five requested viewports, three languages, saved game recovery, counterfactual replay, voice command integration with a mock microphone, wipers, pause, sound, and 1440 × 1050 PNG downloads.`);
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
