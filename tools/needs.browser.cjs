// Needs you, end to end: a line in the report that waits for Jack's yes is his, even when the report files it under someone else.
// Run from the project root like dashboard.browser.cjs. Local files only, nothing leaves this machine.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const vm=require('node:vm');
const files=['index.html','data.js','dashboard.css','checks.js','freshness.js','manifest.webmanifest','icon-180.png'];
const server=http.createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!files.includes(path)){res.writeHead(404);return res.end()}
 res.setHeader('content-type',path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':path.endsWith('.png')?'image/png':path.endsWith('.webmanifest')?'application/manifest+json':'text/html');
 res.end(fs.readFileSync(path));
});
const box={window:{}};vm.runInNewContext(fs.readFileSync('data.js','utf8'),box);
// The two drafts lines the report wrote on Dec 24, filed under Claude, and the lines beside them.
const evening="Open draft PRs awaiting review and Jack's yes (verified open 7:03 PM ET): Sports-Hub 38-42, Golf 133-138, Ebay 144-145, portfolio-dashboard 468, 469, 474, 475, 477, Opera";
const morning="Open draft PRs awaiting review and Jack's yes (verified open on GitHub 7:00 AM ET): Sports-Hub 36-38, Golf 133-135, CFP-Study-Lab 23, 25, 26, portfolio-dashboard 466-470,";
const usage={who:'third',text:'Usage limit: 4 enabled tasks show FAILED with usage limit reached on their last recorded run (SCHEDULER): CFP search lab Dec 23 8:40 PM, Claude OS · eBay bookkeeper Dec 2'};
const refund={who:'claude',text:"Card refund: Claude chat recorded Jack's word (Dec 1 9:00 AM ET) about a demo sale",hint:'next run'};
const claude=text=>({who:'claude',text,hint:'next Claudex sync'});
const base=blockers=>({asOfISO:'2026-12-24T19:03:00-05:00',partial:false,paused:[],blockers,
 areas:[{id:'sports',name:'Sports Hub',icon:'basket',tasks:[{n:'Lab',c:'Daily 10:52 PM',l:'Dec 23 10:52 PM',s:'ok',v:'no'}]}]});
const own=box.window.HQ_DATA.needs.length;
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1']});
 const failed=[];
 // Each check starts on a fresh Home and reports by itself.
 const check=async(name,blockers,run,{width=500,height=720}={})=>{
  const context=await browser.newContext({viewport:{width,height},timezoneId:'America/New_York'}),errors=[];
  let ledger=base(blockers);
  try{
   const page=await context.newPage();
   page.setDefaultTimeout(4000);page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/ledger.js*',route=>route.fulfill({contentType:'application/javascript',body:'window.HQ_LEDGER='+JSON.stringify(ledger)}));
   await page.clock.setFixedTime(new Date('2026-12-24T19:30:00-05:00'));
   const ready=()=>page.waitForFunction(()=>!document.querySelector('#reload').disabled&&document.querySelector('.ring'));
   await page.goto(url);await ready();
   const rows=box=>page.locator(box+' [data-need]').evaluateAll(all=>all.map(row=>({
    title:row.querySelector('.row-title').textContent,desc:row.querySelector('.row-desc')?.textContent||'',who:row.querySelector('.row-meta').textContent})));
   await run({page,
    mine:()=>rows('#needs-jack'),others:()=>rows('#needs-other'),
    count:async()=>Number(await page.locator('.tally b').textContent()),
    // The next report arrives: same page, new lines.
    next:async lines=>{ledger=base(lines);await page.locator('#reload').click();await ready()},
    open:async text=>{await page.locator('[data-need]').filter({hasText:text}).first().click();await page.locator('#detail.show').waitFor();return page.locator('#detail').innerText()},
    done:text=>page.locator('#needs-jack .row').filter({hasText:text}).locator('[data-check]').click()});
   assert.deepEqual(errors,[]);
   console.log('PASS '+name);
  }catch(e){failed.push(name);console.log('FAIL '+name+' · '+e.message.split('\n').filter(Boolean).slice(0,2).join(' '))}
  finally{await context.close()}
 };
 try{
  for(const [when,line,apps] of [['evening',evening,'Sports Hub, Caddie HQ, Card Vault, Portfolio and more.'],['morning',morning,'Sports Hub, Caddie HQ, CFP Study Lab, Portfolio and more.']])
   await check('the '+when+' report: the drafts are first under Needs you, in plain words',[usage,claude(line),refund],async({mine,others,count})=>{
    assert.equal(await count(),own+1);
    assert.deepEqual((await mine())[0],{title:'App updates wait for your yes',desc:apps,who:'Waiting on you'});
    assert.deepEqual((await others()).map(row=>row.title),['Usage limit','Card refund']);
   });
  for(const size of [{width:500,height:720},{width:960,height:676}])
   await check('its card says what to do at '+size.width+'x'+size.height,[claude(evening)],async({page,open})=>{
    const card=await open('App updates');
    assert.match(card,/^Needs you/);assert.match(card,/what to do/i);assert.match(card,/show me what's ready/);
    assert.doesNotMatch(card,/Nothing\.|Waiting on Claude|No steps/);
    assert.match(card,/475, 477…/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   },size);
  await check('other plain ways to say it waits for his yes',[
   claude("Caddie HQ: the fairway stripes merge waits on Jack's 'merge' reply"),
   {who:'third',text:'Sports Hub: the model branch is blocked on Jack\u2019s explicit approval'},
   claude("Spatial HQ: the new room needs Jack's OK"),
   claude("Open draft PRs awaiting Jack's review: Golf 140")],async({mine,others,count})=>{
    assert.equal(await count(),own+4);
    assert.deepEqual((await mine()).slice(0,3).map(row=>row.title),['Caddie HQ','Sports Hub','Spatial HQ']);
    assert.deepEqual(await others(),[]);
   });
  await check('a line that only mentions him stays where the report put it',[
   claude('Portfolio: paper research data is open on GitHub; nothing in the handoff asks Jack to act on it'),
   claude('Dec 9 reset: Jack asked for it himself'),
   claude('Entry alerts: no approval quote from Jack for Claude to take over sending'),
   refund,
   claude("Sports Hub: the release no longer waits for Jack's yes"),
   claude("Card Vault: the price change does not need Jack's approval"),
   claude("Caddie HQ: the course batch isn't waiting on Jack's answer"),
   {who:'chatgpt',text:'Open draft PRs awaiting review by ChatGPT: Golf 141'}],async({mine,count,page})=>{
    assert.equal(await count(),own);
    assert.equal((await mine()).length,own);
    assert.equal(await page.locator('#needs-other [data-need]').count(),8);
    assert.doesNotMatch(await page.locator('#needs-other').textContent(),/App updates/);
   });
  await check('cut text ends on a whole word and short text is left alone',[usage,claude('Card Vault: the sync has not read the shop yet')],async({others,open})=>{
   const [cut,short]=await others();
   assert.match(cut.desc,/eBay bookkeeper Dec…$/);assert.equal(short.desc,'The sync has not read the shop yet');
   const card=await open('Usage limit');
   assert.match(card,/bookkeeper Dec…\n/);assert.doesNotMatch(card,/……|Dec 2…/);
  });
  await check('checked off, it stays closed until the list of drafts changes',[claude(evening)],async({mine,next,done,page,count})=>{
   await done('App updates');
   assert.equal(await count(),own);
   for(const time of ['7:02 AM','10:55 PM'])await next([claude(evening.replace('7:03 PM',time).slice(0,170))]),assert.equal(await count(),own,time);
   assert.match(await page.locator('#needs-done').textContent(),/Checked off \(1\)/);
   await next([claude(evening.replace('38-42','38-43'))]);
   assert.equal((await mine())[0].title,'App updates wait for your yes');assert.equal(await count(),own+1);
  });
  await check('a line the report already files under him reads as before',[{who:'jack',text:"Spatial HQ: check the new room on the headset",hint:'headset check'}],async({mine,count})=>{
   assert.equal(await count(),own+1);
   assert.deepEqual((await mine())[0],{title:'Spatial HQ',desc:'Check the new room on the headset',who:'Waiting on you · headset check'});
  });
 }finally{await browser.close();server.close()}
 if(failed.length){console.error(failed.length+' failed');process.exitCode=1}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
