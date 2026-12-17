// Local, synthetic workflow checks. No live fetches.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.BASELINE==='1';
const views=[[320,690],[390,844],[466,677],[677,466],[768,840],[960,676],[1280,800],[466,677,true]];
const stamp='2026-12-16T07:03:00-05:00';
const refresh={n:'Operations HQ site refresh',s:'ok',c:'Daily 7:10 AM',l:'Dec 15 7:10 AM',v:'yes'};
const lab={n:'Forecast lab',s:'fail',c:'Weekdays 5 AM',l:'Dec 16 5:01 AM',v:'yes',r:'usage limit'};
const fixture={asOfISO:stamp,partial:true,areas:[{name:'Sports Hub',id:'sports',icon:'basket',tasks:[lab,refresh,{...refresh,n:'Forecast archive',s:'norec',v:'no'}]}],paused:['Legacy scan'],blockers:[]};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 const errors=[];
 try{
 const page=await browser.newPage({viewport:{width:466,height:677},timezoneId:'America/Los_Angeles'});
 page.setDefaultTimeout(3000);
 page.on('pageerror',e=>errors.push(e.message));
 let snapshot=structuredClone(fixture);
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin!=='http://127.0.0.1')return route.abort();
  const file=u.pathname.slice(1)||'index.html';
  if(file==='ledger.js')return route.fulfill({contentType:'application/javascript',body:'window.HQ_LEDGER='+JSON.stringify(snapshot)});
  if(file==='checks.js')return route.fulfill({contentType:'application/javascript',body:'window.HQ_CHECKS={items:{}}'});
  if(!['index.html','freshness.js','dashboard.css','manifest.webmanifest','data.js','icon-180.png'].includes(file))return route.abort();
  return route.fulfill({path:file});
 });
 const at=s=>page.locator(s), click=s=>at(s).first().click(), read=s=>at(s).first().innerText();
 const check=async()=>assert.deepEqual(await page.evaluate(()=>Array.from(document.querySelectorAll('body,.view.active,.view.active .notice,.view.active .proof,.detail.show,.detail.show .proof,.view.active .trow')).filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.className)),[]);
 const time=t=>page.clock.setFixedTime(new Date('2026-12-17T'+t+':00-05:00'));
 const reload=async()=>{await click('#reload');await page.waitForFunction(()=>!document.querySelector('#reload').disabled)};
 await time('08:00');
 await page.goto('http://127.0.0.1/');
 await at('.ring').waitFor();
 if(base){
  assert.match(await read('#stale'),/Stale/);
  assert.doesNotMatch(await read('#stale'),/Dec 15/);
  await click('#needs-other [data-need]');
  assert.doesNotMatch(await read('#detail'),/Weekdays|usage limit|Output|5:01/);
  await page.keyboard.press('Escape');
  await click('.tab[data-view="automations"]');
  await at('#task-search').fill(refresh.n);
  assert.match(await read('#task-groups'),/Dec 15 7:10 AM/);
  console.log('Baseline: stale notice needs Tasks + typed lookup for last start. Failure detail shows 0/4 evidence fields.');
  return;
 }
 for(const [width,height,fold] of views){
  await page.setViewportSize({width,height});
  if(fold)await click('#fold-toggle');
  for(const light of [true,false]){
   if(await page.evaluate(()=>document.documentElement.classList.contains('light'))!==light)await click('#theme-toggle');
   await click('#stale summary');
   const note=await read('#stale');
   for(const phrase of ['Stale','Partial','Dec 15 7:10 AM','Unknown','Output not verified','7:10 AM ET'])assert.ok(note.includes(phrase),phrase);
   assert.doesNotMatch(note,/Ran OK/);
   await check();
   await click('#stale [data-proof-filter="norec"]');
   assert.equal(await at('#task-groups .trow:visible').count(),2);
   await click('#task-notice summary');
   await click('#task-notice [data-proof-filter="fail"]');
   await click('#task-notice summary');
   assert.equal(await at('#task-groups .trow:visible').count(),1);
   await check();
   await click((width<740?'.tab':'.nav-item')+'[data-view="overview"]');
   await click('#stale summary');
   await click('#needs-other [data-need]');
   assert.equal(await at("#detail [data-check]").count(),0);
   await page.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished)));
   assert.ok(await at('#detail.show').evaluate(d=>d.getBoundingClientRect().right<=innerWidth+1));
   const detail=await read('#detail');
   for(const phrase of ['Weekdays 5 AM','usage limit','Dec 16 5:01 AM','Output not verified','Waiting on Claude'])assert.ok(detail.includes(phrase),phrase);
   await check();
   await click('#detail [data-proof-filter="fail"]');
   assert.equal(await at('#task-groups .trow:visible').count(),1);
   await click((width<740?'.tab':'.nav-item')+'[data-view="overview"]');
   if(fold)assert.ok(await page.evaluate(()=>document.documentElement.classList.contains('fold')&&document.body.scrollHeight<=innerHeight+1));
  }
  console.log('PASS evidence',width,height,fold?'mid-fold':'','light + dark');
 }
 // Separate output evidence from run result. Simulate a new partial snapshot,
 // then an older response, an absent refresh row and a later confirmed recovery.
 await click('#fold-toggle');
 snapshot.asOfISO='2026-12-17T07:03:00-05:00';
 await reload();
 await click('#needs-other [data-need]');
 assert.match(await read('#detail'),/Output verified/);
 assert.match(await read('#detail'),/Failed/);
 await page.evaluate(()=>document.querySelector('#reload').click());
 await page.waitForFunction(()=>!document.querySelector('#reload').disabled);
 assert.equal(await at('#detail.show').count(),0);
 snapshot=structuredClone(fixture);
 await reload();
 assert.match(await read('#refresh-note'),/previous ledger/);
 assert.doesNotMatch(await read('#stale'),/Stale/);
 snapshot.asOfISO='2026-12-17T07:04:00-05:00';
 snapshot.areas[0].tasks.splice(1,1);
 await reload();
 await click('#stale summary');
 assert.match(await read('#stale'),/No unique refresh record/);
 assert.equal(+await read('[data-drill="fail"] strong'),1);
 snapshot.partial=false;
 snapshot.asOfISO='2026-12-17T07:40:00-05:00';
 snapshot.areas[0].tasks[0]={...lab,s:'ok',r:'',l:'Dec 17 7:35 AM'};
 await reload();
 assert.equal(await at('#stale details').count(),0);
 assert.equal(+await read('[data-drill="fail"] strong'),0);
 assert.equal(await at('#needs-other [data-need]').filter({hasText:'Forecast lab'}).count(),0);
 console.log('PASS independent output, refresh while open, older snapshot, missing row and confirmed recovery');
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
