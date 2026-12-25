// Who does what, the newest decisions, and job counts that are true today. Synthetic ledger, no live fetches.
// Run from the project root: node tools/roles.browser.cjs   (ROOT=<folder> checks another copy)
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=process.env.ROOT||'.';
// The report lists a switched-off job twice, and the old copy of a lab under the name of the lab that still runs.
const ledger={asOfISO:'2026-12-24T19:03:00-05:00',partial:false,blockers:[],
 paused:['Market Check refresh','Lab','Lab — original','CFP Study Lab','Morning brief','Card <b>notes</b>',
  'Sports Hub Market Check refresh','Sports Hub lab','Sports Hub lab — original'],areas:[
 {id:'sports',name:'Sports Hub',icon:'basket',tasks:[{n:'Lab',c:'Daily 10:52 PM',l:'Dec 23 10:52 PM',s:'ok',v:'no'}]},
 {id:'apps',name:'App health',icon:'shield',tasks:[
  {n:'CFP Study Lab',c:'Daily 1:13 AM',l:'Dec 24 1:13 AM',s:'ok',v:'no'},
  {n:'Operations HQ site refresh',c:'Daily 7:10 AM, 7:10 PM',l:'Dec 24 7:10 AM',s:'ok',v:'no'}]}]};
const files=['index.html','freshness.js','dashboard.css','manifest.webmanifest','data.js','icon-180.png'];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 let passed=0;const failed=[],errors=[];
 const check=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name)}catch(e){failed.push(name);console.log('FAIL '+name+' · '+e.message.split('\n').slice(0,4).join(' ').slice(0,200))}};
 async function open(view,{source=ledger,size={width:500,height:720},data}={}){
  const page=await browser.newPage({viewport:size,timezoneId:'America/Los_Angeles'});
  page.setDefaultTimeout(4000);page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url()),file=u.pathname.slice(1)||'index.html',js='application/javascript';
   if(u.origin!=='http://127.0.0.1')return route.abort();
   if(file==='ledger.js')return route.fulfill({contentType:js,body:'window.HQ_LEDGER='+JSON.stringify(source)});
   if(file==='checks.js')return route.fulfill({contentType:js,body:'window.HQ_CHECKS={items:{}}'});
   if(file==='data.js'&&data)return route.fulfill({contentType:js,body:fs.readFileSync(path.join(root,file),'utf8')+';'+data});
   return files.includes(file)?route.fulfill({path:path.join(root,file)}):route.abort();
  });
  await page.clock.install({time:new Date('2026-12-24T23:50:00-05:00')});
  await page.goto('http://127.0.0.1/#'+view);
  await page.waitForFunction(()=>document.querySelector('.ring b'));
  return page;
 }
 const text=(page,sel)=>page.evaluate(s=>document.querySelector(s)?.textContent??'',sel);
 try{
  let page=await open('decisions');
  await check('each tile says who leads what, as approved on Dec 23',async()=>{
   const roles=Object.fromEntries(await page.evaluate(()=>[...document.querySelectorAll('.role')].map(r=>[r.querySelector('b').textContent,r.lastElementChild.textContent])));
   assert.deepEqual(Object.keys(roles).sort(),['ChatGPT','Claude','Duet','You']);
   assert.match(roles.Claude,/logic, data, models and tests/);
   assert.match(roles.ChatGPT,/screens, visuals/);
   assert.match(roles.You,/Every go-live/);
  });
  await check('the newest decisions are on the page, each with its date',async()=>{
   const notes=await page.evaluate(()=>[...document.querySelectorAll('#decisions .event-time')].map(e=>e.textContent));
   assert.ok(notes.length>=3);
   for(const n of notes)assert.match(n,/^(Dec|Jan) \d+ · \S/);
  });
  await check('the release rule is the current one, and no heading is a code',async()=>{
   const view=await text(page,'#view-decisions');
   assert.match(view,/One builder per feature\. Claude and ChatGPT check each other\. You approve every go-live\./);
   assert.doesNotMatch(view,/One owner per change|First run recorded/);
   assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#view-decisions h2')].map(h=>h.textContent).filter(t=>/^[A-Z]+-/.test(t))),[]);
  });
  for(const width of [320,390,500,678,960,1280]){
   await page.setViewportSize({width,height:720});
   await check(width+' wide: nothing is cut off or runs off the page',async()=>assert.deepEqual(await page.evaluate(()=>[
     ...[...document.querySelectorAll('.role,.role *,#decisions *')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent.slice(0,40)),
     ...(document.documentElement.scrollWidth>innerWidth?['page']:[])]),[]));
  }
  await page.close();

  page=await open('automations');
  await check('a complete report counts the jobs, so the Dec 16 count is gone',async()=>{
   assert.equal(await text(page,'#scheduler-audit'),'3 jobs on · 3 paused');
  });
  await check('a switched-off job is listed once, and a running lab is never called paused',async()=>{
   assert.equal(await text(page,'#cpaused-sum'),'3 paused');
   const list=await page.evaluate(()=>document.querySelector('#cpaused').firstChild.textContent);
   assert.equal(list,'Morning brief, Card <b>notes</b>, Sports Hub Market Check refresh');
   assert.match(await text(page,'#old-copies'),/still run: CFP Study Lab, Sports Hub lab\.$/);
  });
  await check('the ChatGPT list has the current times, and what ended is under Pause history',async()=>{
   const list=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#task-list .task')].map(t=>[t.querySelector('h3').textContent,t.querySelector('.task-time').textContent+' '+t.querySelector('.week').getAttribute('aria-label')])));
   assert.match(list['Improve Operations HQ'],/^8:15 AM/);
   assert.match(list['Optimize Portfolio Dashboard'],/^3:30 AM/);
   assert.match(list['Improve Sports Hub'],/^4:30 AM/);
   assert.match(list['Card pricing & Buy Radar'],/^10:00 AM, 7:00 PM Runs Thu, Sun /);
   assert.match(list['CFP saved-question review'],/^5:00 PM Runs Thu /);
   for(const gone of ['Improve Spatial HQ','Improve Links','Upgrade Card Vault']){
    assert.equal(list[gone],undefined);
    assert.ok((await text(page,'#paused-list')).includes(gone));
   }
   assert.equal(await text(page,'#schedule-count'),'11 schedules');
   assert.match(await text(page,'#schedule-date'),/^Checked Dec 17, updated Dec 24 · ET/);
  });
  await page.close();

  for(const [name,source] of [['partial',{...ledger,partial:true}],['older',{...ledger,asOfISO:'2026-12-16T06:58:00-05:00'}]]){
   page=await open('automations',{source});
   await check('with '+(name==='partial'?'a partial':'an older')+' report the dated count still stands',async()=>assert.match(await text(page,'#scheduler-audit'),/Dec 16, 2026 · 33 Claude · 3 Duet/));
   await page.close();
  }

  page=await open('decisions',{data:'delete HQ_DATA.decisions;delete HQ_DATA.chatgptUpdated;'});
  await check('a saved older data file opens too, without an empty card',async()=>{
   assert.equal(await page.evaluate(()=>document.querySelector('#latest-decisions').getClientRects().length),0);
   assert.match(await text(page,'#schedule-date'),/^Dec 17, 2026 · ET/);
   assert.ok(await page.evaluate(()=>document.querySelectorAll('#milestones .event').length));
  });
  await page.close();
  await check('no page errors',async()=>assert.deepEqual(errors,[]));
 }finally{await browser.close()}
 console.log(`\n${passed} passed, ${failed.length} failed`);
 if(failed.length)process.exitCode=1;
})();
