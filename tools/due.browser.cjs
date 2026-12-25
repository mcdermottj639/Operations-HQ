// An old "Ran OK" may stand only until that job was due again. Synthetic ledger, no live fetches.
// Run from the project root: node tools/due.browser.cjs   (ROOT=<folder> checks another copy)
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=process.env.ROOT||'.';
const ledger={asOfISO:'2026-12-24T07:04:00-05:00',partial:false,paused:['Old scan'],blockers:[],areas:[
 {id:'investing',name:'Investing',icon:'chart',tasks:[
  {n:'Morning list',c:'Mon/Tue/Thu/Fri 7:52 AM',l:'Dec 22 7:52 AM',s:'ok',v:'yes'},
  {n:'Morning watchdog',c:'Mon-Fri 8:24 AM',l:'Dec 23 8:24 AM',s:'ok',v:'no'},
  {n:'Weekly list',c:'Wed 7:52 AM',l:'Dec 23 7:52 AM',s:'ok',v:'yes'},
  {n:'Closing score',c:'Mon-Fri 4:52 PM',l:'Dec 23 4:52 PM',s:'ok',v:'no'},
  {n:'Stopped refresh',c:'Mon-Fri hourly 8:35 AM-4:35 PM',l:'Dec 23 4:35 PM',s:'fail',v:'no',r:'usage limit reached'}]},
 {id:'apps',name:'App health',icon:'shield',tasks:[
  {n:'Operations HQ site refresh',c:'Daily 7:10 AM, 7:10 PM',l:'Dec 23 7:10 PM',s:'ok',v:'no'},
  {n:'Morning report',c:'Daily 9:05 AM',l:'Dec 23 9:05 AM',s:'ok',v:'no'}]}]};
const files=['index.html','freshness.js','dashboard.css','manifest.webmanifest','data.js','icon-180.png'];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 let passed=0;const failed=[],errors=[];
 const check=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name)}catch(e){failed.push(name);console.log('FAIL '+name+' · '+e.message.split('\n').slice(0,4).join(' ').slice(0,200))}};
 async function open(time,source=ledger,view={width:500,height:720}){
  const page=await browser.newPage({viewport:view,timezoneId:'America/Los_Angeles'});
  page.setDefaultTimeout(4000);page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url()),file=u.pathname.slice(1)||'index.html';
   if(u.origin!=='http://127.0.0.1')return route.abort();
   if(file==='ledger.js')return route.fulfill({contentType:'application/javascript',body:'window.HQ_LEDGER='+JSON.stringify(source)});
   if(file==='checks.js')return route.fulfill({contentType:'application/javascript',body:'window.HQ_CHECKS={items:{}}'});
   return files.includes(file)?route.fulfill({path:path.join(root,file)}):route.abort();
  });
  await page.clock.install({time:new Date(time+'-05:00')});
  await page.goto('http://127.0.0.1/#automations');
  await page.locator('#task-groups .group').first().waitFor();
  return page;
 }
 const counts=page=>page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.metric[data-drill]')].map(b=>[b.dataset.drill,+b.querySelector('strong').textContent])));
 const row=(page,name)=>page.evaluate(n=>[...document.querySelectorAll('#task-groups .trow')].find(r=>r.querySelector('.trow-name').textContent===n).querySelector('.trow-ev').textContent,name);
 const text=(page,sel)=>page.evaluate(s=>document.querySelector(s).textContent,sel);
 try{
  let page=await open('2026-12-24T07:30:00');
  await check('7:30 AM: nothing was due since the snapshot, so every result stands',async()=>{
   assert.deepEqual(await counts(page),{fail:1,norec:0,ok:6});
   assert.equal(await text(page,'#stale'),'');
  });
  await check('an open page moves a job to Unknown when its time passes',async()=>{
   await page.clock.fastForward('25:00');await page.clock.runFor(31000); // 7:55 AM
   assert.deepEqual(await counts(page),{fail:1,norec:1,ok:5});
   assert.match(await row(page,'Morning list'),/Unknown/);
  });
  await page.close();

  page=await open('2026-12-24T15:50:00');
  await check('3:50 PM: the two morning jobs are Unknown, whatever they are called',async()=>assert.deepEqual(await counts(page),{fail:1,norec:2,ok:4}));
  await check('the row says why, and an old output check goes with it',async()=>assert.match(await row(page,'Morning list'),/Dec 22 7:52 AM.*Unknown · due again since this check.*Output not verified/));
  await check('a failed job stays failed, with its reason',async()=>assert.match(await row(page,'Stopped refresh'),/Failed · usage limit reached/));
  await check('not due yet, or not due today: still Ran OK',async()=>{
   assert.match(await row(page,'Closing score'),/Ran OK/);
   assert.match(await row(page,'Weekly list'),/Ran OK.*Output verified/);
  });
  await check('jobs outside the market areas keep their last result',async()=>assert.match(await row(page,'Morning report'),/Ran OK/));
  await check('Home names the update that comes next',async()=>assert.match(await text(page,'.tally'),/Next update · 7:10 PM ET/));
  await check('the refresh note does not contradict the refresh schedule',async()=>{
   const note=await text(page,'#task-notice');
   assert.match(note,/Later runs unconfirmed/);assert.match(note,/Daily 7:10 AM, 7:10 PM/);assert.doesNotMatch(note,/daily 7:10 AM ET/);
  });
  for(const [width,height] of [[320,690],[390,844],[500,720],[960,676]])await check(`no cut-off text at ${width}x${height}, light and dark`,async()=>{
   await page.setViewportSize({width,height});
   for(let i=0;i<2;i++){
    await page.evaluate(()=>{document.querySelector('#theme-toggle').click();document.querySelectorAll('#task-groups details').forEach(d=>d.open=true)});
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('body,.view.active,.view.active .trow,.view.active .trow-ev span')].filter(e=>e.scrollWidth>e.clientWidth+1&&e.clientWidth).map(e=>e.className||e.tagName)),[]);
   }
  });
  await page.close();

  page=await open('2026-12-25T00:30:00');
  await check('after midnight an unread run does not turn back into OK',async()=>assert.deepEqual(await counts(page),{fail:1,norec:3,ok:3}));
  await check('the next update is then the morning one',async()=>assert.match(await text(page,'.tally'),/Next update · 7:10 AM ET/));
  await page.close();

  const evening=structuredClone(ledger);evening.asOfISO='2026-12-24T18:57:00-05:00';
  page=await open('2026-12-24T19:20:00',evening);
  await check('an evening snapshot stands for the day it read',async()=>assert.deepEqual(await counts(page),{fail:1,norec:0,ok:6}));
  await page.close();
  await check('no page errors',async()=>assert.deepEqual(errors,[]));
 }finally{await browser.close()}
 console.log(`${passed} of ${passed+failed.length} pass`);
 process.exitCode=failed.length?1:0;
})();
