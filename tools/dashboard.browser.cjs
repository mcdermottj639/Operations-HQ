// Optional end-to-end check. Run from the project root with Playwright and Chromium installed.
// No remote requests, credentials, persisted screenshots or writes to app data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const vm=require('node:vm');
const files=['index.html','data.js','dashboard.css','ledger.js','checks.js','freshness.js','manifest.webmanifest','icon-180.png'];
const server=http.createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!files.includes(path)){res.writeHead(404);return res.end()}
 res.setHeader('content-type',path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':path.endsWith('.png')?'image/png':path.endsWith('.webmanifest')?'application/manifest+json':'text/html');
 res.end(fs.readFileSync(path));
});
const ledger={window:{}};
vm.runInNewContext(fs.readFileSync('ledger.js','utf8'),ledger);
const published=ledger.window.HQ_LEDGER;
const example=structuredClone(published);
example.asOfISO='2026-12-16T06:58:00-05:00';
example.partial=true;
example.areas=[{id:'sports',name:'Sports Hub',icon:'basket',tasks:[
 {n:'Lab',s:'fail',c:'Daily',l:'Dec 15 10:00 PM',v:'no',r:'usage limit'},
 {n:'Forecast',s:'ok',c:'Daily',l:'Dec 16 5:00 AM',v:'yes'},
 {n:'Schedule',s:'new',c:'Daily',l:'Not yet',v:'no'}]},
 {id:'investing',name:'Investing',icon:'chart',tasks:[
 {n:'Apex morning scan · Tue–Fri',s:'ok',c:'Tue–Fri',l:'Dec 15 7:12 AM',v:'yes'}]}];
example.blockers=[{who:'jack',text:'Review the latest draft'}];
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 const errors=[];
 try{
  const page=await browser.newPage();
  page.setDefaultTimeout(4000);
  page.on('pageerror',e=>errors.push(e.message));
  const at=sel=>page.locator(sel);
  const click=async sel=>at(sel).first().click();
  const val=async sel=>(await at(sel).textContent()).trim();
  const morning=Date.parse('2026-12-16T08:30:00-05:00');
  await page.clock.setFixedTime(new Date(Math.max(morning,Date.parse(published.asOfISO))));
  await page.goto(url);
  await at('.ring').waitFor();
  const atAudit=published.partial&&published.asOfISO===example.asOfISO;
  if(atAudit){
   assert.equal(+await val('.ring b'),36);
   assert.equal(+await val('[data-drill="fail"] strong'),4);
   assert.match(await val('#cpaused'),/Apex morning scan/);
   assert.match(await val('#stale'),/Five recurring/);
   assert.equal(await at('.trow-name').filter({hasText:'Apex morning scan'}).count(),0);
   assert.equal(await at('.trow-name').filter({hasText:'Apex v2.9 paper track'}).count(),2);
  }else assert.equal(+await val('.ring b'),published.areas.flatMap(a=>a.tasks).length);
  // The Dec 16 count stands in only for a partial report, or one from before it.
  const counted=!published.partial&&Date.parse(published.asOfISO)>Date.parse('2026-12-16T06:58:00-05:00');
  assert.match(await val('#scheduler-audit'),counted?/^\d+ jobs on · \d+ paused$/:/33 Claude · 3 Duet/);
  assert.match(await val('#schedule-count'),/^11 schedules$/);
  assert.equal(await at('#task-list .task').count(),12);
  assert.equal(+await val('#count-tasks'),Number(await val('.ring b'))+11);
  assert.match(await val('#task-list'),/8:05 AM, 9:05 AM, 1:05 PM, 5:05 PM/);
  assert.match(await val('#task-list'),/Improve Operations HQ8:15 AM/);
  assert.match(await val('#schedule-date'),/^Checked Dec 17, updated Dec 24 · ET · 12 duties$/);
  // Morning or evening depends on the snapshot this runs on. due.browser.cjs checks which one.
  assert.match(await val('.tally'),/Next update · 7:10 [AP]M ET/);
  assert.equal(await at('#projects-grid [data-open]').count(),+await val('#count-projects'));
  assert.equal(await at('#needs-jack [data-need]').filter({hasText:'8bf65ea'}).count(),0);
  for(const [width,height] of [[320,690],[320,620],[390,844],[466,677],[677,466],[768,840],[960,676],[1280,800]]){
   await page.setViewportSize({width,height});
   for(const theme of ['light','dark']){
    if(await page.evaluate(()=>document.documentElement.classList.contains('light'))!==(theme==='light'))await click('#theme-toggle');
    for(const name of ['overview','projects','automations','decisions','sources']){
     await click((width<740?'.tab':'.nav-item')+'[data-view="'+name+'"]');
     assert.ok(await at('#view-'+name).isVisible());
     const wide=await page.evaluate(()=>Array.from(document.querySelectorAll('.view.active,.view.active .panel,.view.active .metric,.view.active .row,.view.active .area,.view.active .task,.view.active .task-top,.topbar,.bottom-nav,body')).filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.id||el.className));
     assert.deepEqual(wide,[],[width,theme,name,wide].join(' '));
    }
   }
   console.log('PASS both themes · five views · '+width+'x'+height);
  }
  await page.setViewportSize({width:390,height:844});
  await click('.tab[data-view="overview"]');
  await click('#fold-toggle');
  assert.ok(await page.evaluate(()=>document.documentElement.classList.contains('fold')&&document.body.scrollHeight<=innerHeight+1));
  await click('#fold-toggle');
  await page.addInitScript(()=>Object.defineProperty(window,'viewport',{value:{segments:[{top:0,height:400},{top:444,height:400}]}}));
  await page.reload();await at('.ring').waitFor();
  assert.equal(await at('#fold-toggle').getAttribute('aria-pressed'),'false');
  await click('.tab[data-view="projects"]');
  await at('#project-search').fill('Spatial');
  await click('#projects-grid [data-open="spatial"]');
  assert.equal(await val('#detail h2'),'Spatial HQ');
  await page.keyboard.press('Escape');
  assert.equal(await at('#project-search').inputValue(),'Spatial');
  await page.goBack();await at('#view-overview').waitFor();
  let snapshot=example;
  await page.route('**/ledger.js*',route=>snapshot?route.fulfill({contentType:'application/javascript',body:'window.HQ_LEDGER='+JSON.stringify(snapshot)}):route.abort());
  const refresh=async()=>{
   await click('#reload');
   await page.waitForFunction(()=>!document.querySelector('#reload').disabled);
  };
  await page.clock.setFixedTime(new Date(morning));
  await page.reload();await at('.ring').waitFor();
  const old={n:'Apex morning scan',c:'Mon 7:12 AM',l:'Dec 7 7:12 AM',s:'norec',v:'no'};
  snapshot=structuredClone(example);
  snapshot.areas[1].tasks.push(old);
  await refresh();
  assert.equal(+await val('.ring b'),4);
  assert.match(await val('#cpaused'),/Apex morning scan/);
  old.s='fail';await refresh();
  assert.equal(+await val('[data-drill="fail"] strong'),2);
  assert.equal(+await val('.ring b'),5);
  old.s='norec';snapshot.asOfISO='2026-12-16T06:59:00-05:00';
  await refresh();
  assert.equal(+await val('.ring b'),5);
  snapshot={...example,asOfISO:'2026-12-16T07:00:00-05:00'};
  await refresh();
  assert.equal(+await val('[data-drill="fail"] strong'),1);
  assert.equal(+await val('[data-drill="norec"] strong'),1);
  assert.equal(+await val('[data-drill="ok"] strong'),1);
  await click('[data-drill="fail"]');
  assert.equal(await at('#task-groups .trow:visible').count(),1);
  assert.equal(await val('#task-groups .trow-name'),'Lab');
  await at('#task-search').fill('zzz');
  assert.match(await val('#task-result'),/No matching/);
  await click('[data-clear]');
  await click('[data-result="verified"]');
  assert.equal(await val('#task-groups .trow-name'),'Forecast');
  await click('.tab[data-view="overview"]');
  await click('[data-area="investing"]');
  assert.match(await val('#task-groups .trow-name'),/Apex/);
  await click('.tab[data-view="overview"]');
  await click('[data-area="chatgpt"]');
  assert.equal(await at('#g-chatgpt').evaluate(el=>el.getBoundingClientRect().top<innerHeight),true);
  await page.goBack();await at('#view-overview').waitFor();
  await click('#needs-jack [data-need]');
  await click('#detail [data-check]');
  await at('#needs-done .undo').waitFor();
  snapshot={...example,asOfISO:'2026-12-16T08:25:00-05:00'};
  await refresh();
  // A newer snapshot still predates the check. Repeating a blocker proves nothing.
  assert.doesNotMatch(await val('#needs-jack'),/Review the latest draft|Still open/);
  assert.match(await val('#needs-done'),/Review the latest draft/);
  await click('#needs-done .undo');
  assert.match(await val('#needs-jack'),/Review the latest draft/);
  assert.doesNotMatch(await val('#needs-jack'),/Still open/);
  snapshot=null;await refresh();
  assert.match(await val('#refresh-note'),/previous ledger/);
  assert.equal(+await val('.ring b'),4);
  snapshot={...example,asOfISO:'2026-12-16T08:26:00-05:00'};
  await page.clock.setFixedTime(new Date('2026-12-18T08:30:00-05:00'));
  await refresh();
  assert.match(await val('#stale'),/Stale/);
  assert.equal(+await val('[data-drill="ok"] strong'),0);
  assert.equal(+await val('[data-drill="fail"] strong'),1);
  snapshot=null;await page.reload();
  await page.waitForFunction(()=>!document.querySelector('#reload').disabled);
  assert.match(await val('#stale'),/couldn’t load/);
  assert.equal(await at('.ring').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS fold, back, project sheet, task status, area, search, schedule, recheck, undo, refresh, stale and unavailable');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
