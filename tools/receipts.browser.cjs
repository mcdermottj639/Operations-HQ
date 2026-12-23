// Local-only receipt regression. All source responses, names and times are synthetic.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const stamp=time=>'2026-12-17T'+time+':00-05:00';
const failed={n:'Offer relay',c:'Daily',s:'fail',r:'usage limit reached',l:'Dec 14 11:06 PM',v:'no'};
const duplicate={who:'jack',text:'Card Vault offer relay: last run Dec 14 11:06 PM FAILED, usage limit reached (SCHEDULER)'};
const device={who:'jack',text:'Spatial HQ: headset comfort and saved layouts not verified on the Quest 3'};
const draft={who:'jack',text:'Review this draft'};
const ledger={asOfISO:stamp('07:03'),areas:[{id:'cards',name:'Card Vault',icon:'alert',tasks:[failed]}],blockers:[duplicate,device,draft]};
const checks={verifiedAtISO:stamp('08:20'),items:{}};
const data={needs:[{key:'probe',title:'Check demo output',who:'jack',verify:{test:'Check exported file'}},
 {key:'hq-duo',who:'jack',verify:'ack',title:'Confirm on device'}]};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const p=await browser.newPage({viewport:{width:466,height:677}});
  const errors=[];
  p.setDefaultTimeout(3500);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!=='http://127.0.0.1')return r.abort();
   const file=u.pathname.slice(1)||'index.html';
   const js=body=>r.fulfill({contentType:'application/javascript',body});
   if(file==='ledger.js')return js('window.HQ_LEDGER='+JSON.stringify(ledger));
   if(file==='checks.js')return js('window.HQ_CHECKS='+JSON.stringify(checks));
   if(file==='data.js')return js(require('node:fs').readFileSync(file,'utf8')+'\nObject.assign(window.HQ_DATA,'+JSON.stringify(data)+')');
   return ['index.html','freshness.js','dashboard.css','manifest.webmanifest','icon-180.png'].includes(file)?r.fulfill({path:file}):r.abort();
  });
  const wait=()=>p.waitForFunction(()=>!document.querySelector('#reload').disabled&&document.querySelector('.ring'));
  const reload=async()=>{await p.reload();await wait()};
  const refresh=async()=>{await p.locator('#reload').click();await wait()};
  const active=()=>p.locator('#needs-jack').textContent();
  const history=()=>p.locator('#needs-done').textContent();
  const entries=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ohq-checks')||'{}'));
  const check=name=>p.getByRole('button',{name:'Mark done: '+name,exact:true}).click();
  await p.clock.setFixedTime(new Date(stamp('19:00')));
  await p.goto('http://127.0.0.1/');await wait();
  assert.doesNotMatch(await active(),/relay/i);
  assert.equal(await p.locator('#needs-other [data-need]').filter({hasText:'Offer relay'}).count(),1);
  for(const tail of ['; next run Dec 21 11:00 PM','; no run since; next run Dec 24 11:02 PM']){
   ledger.blockers[0]={...duplicate,text:duplicate.text+tail};
   await refresh();assert.doesNotMatch(await active(),/relay/i,'a status tail is still the failed task above');
  }
  ledger.blockers[0]=duplicate;
  for(const more of [' Check delivery.','; approve the new sender']){
   ledger.blockers.push({...duplicate,text:duplicate.text+more});
   await refresh();assert.match(await active(),/Check delivery|approve the new sender/,'added words can be a new request');
   ledger.blockers.pop();
  }
  await refresh();
  await check('Spatial HQ');await check(draft.text);await check('Check demo output');await check('Confirm on device');
  assert.equal(Object.keys(await entries()).length,4);
  ledger.asOfISO=stamp('08:00');await reload();
  assert.match(await active(),/All checked off/);
  assert.match(await history(),/Checked off \(4\)/);
  assert.match(await history(),/7:00 PM ET/);
  ledger.asOfISO=stamp('18:00');ledger.blockers=[];ledger.partial=true;await refresh();
  assert.match(await history(),/Checked off \(4\)/);
  await p.clock.setFixedTime(new Date(stamp('20:00')));
  ledger.asOfISO=stamp('19:15');ledger.partial=false;
  ledger.blockers=[{...device,text:'Spatial HQ: check headset comfort and saved layouts on Quest 3 (carried)'},{...draft,text:'Carried: Review this draft'},draft];
  await refresh();assert.match(await active(),/All checked off/);
  assert.equal(Object.keys(await entries()).length,4);
  // The tails the real ledger put on this one item between Dec 17 and Dec 23 2026.
  for(const tail of ['; Oculus draft open','; Oculus open','; Oculus PRs, and open','; Oculus main moved to f9e3dc2',' (SCHEDULER, re-read this run); no run since']){
   ledger.blockers=[{...device,text:device.text+tail},draft];
   await refresh();assert.match(await active(),/All checked off/,tail);
  }
  assert.equal(Object.keys(await entries()).length,4);
  // A date inside a note names a new occurrence, so it is a new item.
  ledger.blockers=[{...draft,text:'Review this draft (Dec 18 9:00 AM ET, SCHEDULER)'},draft];
  await refresh();assert.match(await active(),/Review this draft/);
  ledger.blockers=[device,draft];await refresh();
  console.log('PASS matching failure, separate instructions, later replay, missing source, carried text, status tails and alias');
  const verify=(time,note)=>{checks.items.probe={atISO:stamp(time),state:'open',note}};
  checks.verifiedAtISO=stamp('19:30');
  for(const [time,note] of [['18:59','Old evidence'],['19:00','Same minute'],['19:03',''],['21:00','Future evidence']]){
   verify(time,note);await refresh();assert.match(await active(),/All checked off/);
  }
  verify('19:03','Export file missing');
  await refresh();assert.match(await active(),/Still open/);
  checks.verifiedAtISO=stamp('18:00');checks.items.probe.state='resolved';
  await refresh();assert.match(await active(),/Still open/);
  checks.verifiedAtISO=stamp('19:30');checks.items.probe.state='open';
  await p.locator('#needs-jack [data-need]').first().click();
  assert.match(await p.locator('#detail').innerText(),/Export file missing/);
  await p.locator('#detail [data-check]').click();
  await reload();assert.match(await active(),/All checked off/);
  assert.equal((await entries()).probe.at,Date.parse(stamp('20:00')));
  checks.items.probe.state='resolved';await refresh();
  assert.match(await history(),/Check demo output/);
  await p.locator('#needs-done summary').click();
  await p.getByRole('button',{name:'Undo check: Review this draft'}).click();
  assert.equal(await p.locator('#needs-jack [data-need]').count(),1);
  console.log('PASS item-specific recheck, actual completion time, receipt retention and undo');
  const migrate=async legacy=>{await p.evaluate(c=>localStorage.setItem('ohq-checks',JSON.stringify(c)),legacy);await reload()};
  const oldKey=text=>'blk-'+text.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,48);
  await migrate({[oldKey(device.text)]:{rep:Date.parse(stamp('09:20'))},'hq-duo':{at:Date.parse(stamp('11:00')),seen:0}});
  assert.doesNotMatch(await active(),/Spatial HQ|Confirm on device/);
  assert.match(await history(),/Earlier check/);
  // Receipts for items that are gone stay for 30 days, then leave. A listed item keeps its receipt.
  const day=864e5,at=Date.parse(stamp('20:00'));
  await migrate({'text:gone lately':{title:'Gone lately',at:at-29*day},'text:gone long ago':{title:'Gone long ago',at:at-31*day},
   'text:review this draft':{title:draft.text,at:at-90*day},'malformed':{title:'Invalid entry'}});
  assert.match(await history(),/Gone lately/);assert.doesNotMatch(await history(),/Gone long ago|Invalid entry/);
  assert.match(await history(),/Review this draft/);
  assert.equal((await entries())['text:gone long ago'],undefined);
  console.log('PASS earlier receipts and the 30-day limit');
  const prefix='This is a repeated heading longer than a legacy ledger key. ';
  ledger.blockers=['first','second'].map(k=>({who:'jack',text:prefix+k}));
  await migrate({[oldKey(prefix)]:{at:Date.parse(stamp('08:05'))}});
  assert.equal(await p.locator('#needs-jack [data-need]').filter({hasText:prefix}).count(),2);
  await check(prefix+'first');await reload();
  assert.match(await active(),/second/);assert.doesNotMatch(await active(),/first/);
  ledger.blockers=[{...draft,key:'review',occurrence:'today'}];await refresh();
  await check(draft.text);
  ledger.blockers[0].text='Same task, different wording';await refresh();
  assert.doesNotMatch(await active(),/Same task/);
  ledger.blockers[0].occurrence='tomorrow';await refresh();
  assert.match(await active(),/Same task/);
  console.log('PASS legacy receipts, ambiguous prefix, stable event key and new occurrence');
  for(const width of [320,390,466,677,768,960,1280]){
   await p.setViewportSize({width,height:677});
   assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1));
  }
  await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('No storage')}});
  await check('Same task, different wording');
  assert.match(await active(),/Same task/);
  assert.match(await p.locator('#check-feedback').textContent(),/Could not save/);
  assert.deepEqual(errors,[]);
  console.log('PASS widths and unavailable storage');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
