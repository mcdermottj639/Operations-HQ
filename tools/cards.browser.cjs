// Cards end to end: the real app is one tap away, Back closes a card, Home dates the project notes.
// Run from the project root like dashboard.browser.cjs. Local files only. The app addresses are stubbed and nothing leaves this machine.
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
const box={window:{}};
for(const file of ['data.js','ledger.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),box);
const H=box.window.HQ_DATA,noon=Date.parse(H.projectsAsOf+' 12:00:00 GMT-0500'),DAY=864e5;
const ledger={...structuredClone(box.window.HQ_LEDGER),asOfISO:new Date(noon).toISOString(),partial:false,
 areas:[{id:'sports',name:'Sports Hub',icon:'basket',tasks:[{n:'Forecast lab',s:'fail',c:'Daily',l:'Dec 15 10:00 PM',v:'no',r:'usage limit'}]}],
 blockers:[{who:'jack',text:'Review the latest draft'}]};
const BASE='https://mcdermottj639.github.io/';
const APPS={spatial:'Oculus/',portfolio:'portfolio-dashboard/',sports:'Sports-Hub/',ebay:'Ebay/',golf:'Golf/',cfp:'CFP-Study-Lab/'};
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 // A pressed link makes the browser look up the real site early, so every other host is switched off.
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1']});
 const failed=[];
 // Each check starts on a fresh Home and reports by itself.
 const check=async(name,run,{width=500,height=720,at=noon+8*DAY,zone='America/New_York'}={})=>{
  const context=await browser.newContext({viewport:{width,height},timezoneId:zone}),errors=[];
  try{
   await context.route(BASE+'**',route=>route.fulfill({contentType:'text/html',body:'<title>the app</title>'}));
   const page=await context.newPage();
   page.setDefaultTimeout(4000);page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/ledger.js*',route=>route.fulfill({contentType:'application/javascript',body:'window.HQ_LEDGER='+JSON.stringify(ledger)}));
   await page.clock.setFixedTime(new Date(at));
   await page.goto(url);await page.locator('.ring').waitFor();
   const tools={page,context,
    go:view=>page.locator((width<740?'.tab':'.nav-item')+'[data-view="'+view+'"]').click(),
    open:async id=>{await page.locator('#projects-grid [data-open="'+id+'"]').click();await page.locator('#detail.show').waitFor()},
    closed:()=>page.waitForFunction(()=>!document.querySelector('#detail.show')&&!history.state?.card),
    on:view=>page.locator('#view-'+view).waitFor()};
   await run(tools);
   assert.deepEqual(errors,[]);
   console.log('PASS '+name);
  }catch(e){failed.push(name);console.log('FAIL '+name+' · '+e.message.split('\n').filter(Boolean).slice(0,2).join(' '))}
  finally{await context.close()}
 };
 try{
  await check('each app opens at its own plain address in a new tab',async({page,context,go,open,closed})=>{
   await go('projects');
   for(const [id,path] of Object.entries(APPS)){
    await open(id);
    const buttons=page.locator('#detail a.button');
    assert.match(await buttons.nth(0).textContent(),/^Open the app/);
    const [tab]=await Promise.all([context.waitForEvent('page'),buttons.nth(0).click()]);
    await tab.waitForLoadState();
    assert.equal(tab.url(),BASE+path);
    assert.equal(await tab.evaluate(()=>window.opener),null);
    await tab.close();
    assert.match(await buttons.nth(1).textContent(),/^Open handoff/);
    assert.equal(await page.locator('#detail .button.primary').count(),1);
    await page.locator('#detail-close').click();await closed();
   }
  });
  await check('a card without an app keeps its handoff as the main button',async({page,go,open,closed})=>{
   await go('projects');
   const others=H.projects.filter(p=>!p.app);
   assert.ok(others.length&&others.length+Object.keys(APPS).length<=H.projects.length);
   for(const p of others){
    await open(p.id);
    assert.equal(await page.locator('#detail .detail-app').count(),0);
    assert.match(await page.locator('#detail .button.primary').textContent(),/^Open handoff/);
    await page.locator('#detail-close').click();await closed();
   }
  });
  await check('Back closes the card and leaves the list as it was',async({page,go,open,closed,on})=>{
   await go('projects');
   await page.locator('#project-search').fill('a');
   await page.locator('[data-filter="inprogress"]').click();
   await page.locator('#projects-grid [data-open="ebay"]').scrollIntoViewIfNeeded();
   const list=()=>page.evaluate(()=>[location.hash,scrollY,document.querySelector('#project-search').value,document.querySelector('[data-filter][aria-pressed="true"]').dataset.filter,document.querySelectorAll('#projects-grid [data-open]').length]);
   const before=await list();
   await open('ebay');await page.goBack();await closed();await on('projects');
   assert.deepEqual(await list(),before);
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.open),'ebay');
   await page.goBack();await on('overview');
  });
  for(const [name,close] of [
   ['X',p=>p.locator('#detail-close').click()],['Close',p=>p.locator('#detail [data-detail-close]').last().click()],
   ['Escape',p=>p.keyboard.press('Escape')],['a tap beside it',p=>p.locator('#backdrop').click({position:{x:4,y:4}})],
   ['a reload',p=>p.reload()]])
   await check('closing with '+name+' leaves no extra Back step',async({page,go,open,closed,on})=>{
    await go('projects');
    for(let i=0;i<2;i++){await open('golf');await close(page);await closed();await on('projects')}
    await page.goBack();await on('overview');
   });
  await check('View all failures goes to Tasks and one Back returns Home',async({page,on})=>{
   await page.locator('#needs-other [data-need]').first().click();
   await page.locator('#detail [data-proof-filter="fail"]').click();
   await on('automations');assert.equal(await page.locator('#detail.show').count(),0);
   await page.goBack();await on('overview');
   assert.equal(await page.locator('#detail.show').count(),0);
  });
  await check('a check-off closes its card and leaves no extra Back step',async({page,go,closed,on})=>{
   await go('projects');await go('overview');
   await page.locator('#needs-jack [data-need]').first().click();
   await page.locator('#detail [data-check]').click();
   await page.locator('#needs-done .undo').waitFor();await closed();
   await page.goBack();await on('projects');
  });
  // A device far from New York still counts Eastern days.
  for(const [days,words] of [[0,'today'],[1,'yesterday'],[8,'8 days ago']])
   await check('Home says the notes are from '+words,async({page})=>
    assert.equal(await page.locator('#watch-age').textContent(),'Notes from '+H.projectsAsOf.replace(/, \d{4}$/,'')+', '+words),{at:noon+days*DAY,zone:'Asia/Tokyo'});
  for(const [width,height] of [[320,620],[390,844],[500,720],[960,676],[1280,800]])
   await check('fits '+width+'x'+height+' in both themes',async({page,go,open,closed})=>{
    for(const theme of ['light','dark']){
     if(await page.evaluate(()=>document.documentElement.classList.contains('light'))!==(theme==='light'))await page.locator('#theme-toggle').click();
     await go('overview');
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     await go('projects');
     for(const id of Object.keys(APPS)){
      await open(id);
      const [card,button,wide]=await page.evaluate(()=>{const d=document.querySelector('#detail');return [d,d.querySelector('.detail-app')].map(x=>x.getBoundingClientRect().toJSON()).concat(d.scrollWidth-d.clientWidth)});
      assert.ok(wide<=0,id+' card is wider than itself');
      assert.ok(button.height>=44&&button.left>=card.left&&button.right<=card.right,id+' button size');
      assert.ok(button.bottom<=height,id+' button is below the first screen');
      await page.locator('#detail-close').click();await closed();
     }
    }
   },{width,height});
 }finally{await browser.close();server.close()}
 if(failed.length){console.log(failed.length+' failed');process.exitCode=1}else console.log('All card checks passed');
})();
