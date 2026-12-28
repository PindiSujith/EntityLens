const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const url = 'https://entitylens.test/EntityLens/';
const capture = async (p,name) => {
  if (process.env.SCREENSHOTS) await p.screenshot({path:path.join(process.env.SCREENSHOTS,name+'.png')});
};
async function open(browser, mode, width, height, mobile=false, configure) {
  const p = await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on('pageerror',err=>errors.push(err.message));
  p.on('console',msg=>{if (msg.type()==='error' && !configure) errors.push(msg.text())});
  p.check = async () => {
    assert.deepEqual(errors,[]);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),mode+' overflow '+width);
    assert.ok(await p.evaluate(()=>[...document.querySelectorAll('dialog[open],.tools,.company-card,.results-heading')]
      .every(el=>el.scrollWidth<=el.clientWidth+1)),mode+' component overflow '+width);
  };
  if (mode!=='offline') {
    const dir = mode==='dist'?path.join(root,'dist'):root;
    await p.route('**/*', async r=>{
      const link = r.request().url();
      if (!link.startsWith(url)) {errors.push('External request '+link);return r.abort()}
      const file = link.slice(url.length).split('?')[0] || 'index.html';
      const type = {mjs:'text/javascript',css:'text/css',csv:'text/csv',json:'application/json',html:'text/html'}[file.split('.').pop()];
      if (!type || file.includes('..')) return r.fulfill({status:404});
      await r.fulfill({path:path.join(dir,file),contentType:type});
    });
  }
  if (configure) await configure(p);
  await p.goto(mode==='offline'?pathToFileURL(path.join(root,'EntityLens.html')).href:url,{waitUntil:'commit'});
  return p;
}
const cards = p => p.locator('#results .cin').allTextContents();
const count = async (p,n)=>assert.match(await p.innerText('#result-count'),new RegExp('^'+n+' compan'));
async function query(p,q) {
  await p.fill('#query',q);
  await p.press('#query','Enter');
}
async function desktop(browser,mode) {
  const p=await open(browser,mode,1440,1000);
  await p.waitForSelector('.company-card');
  await count(p,600);
  await p.check();
  assert.equal(await p.locator('.company-name').first().textContent(),'Aarohan Agro Limited');
  assert.equal(await p.locator('.letter:disabled').allTextContents().then(ns=>ns.join('')),'X');
  await p.focus('.letter[value=""]');
  await p.keyboard.press('End');
  assert.equal(await p.evaluate(()=>document.activeElement.value),'Z');
  await p.keyboard.press('Enter');
  await count(p,22);
  await p.selectOption('#category','Chemicals');
  const categoryCount = await p.locator('#category option:checked').textContent();
  await count(p,Number(categoryCount.match(/\d+/)[0]));
  await p.click('#reset-all');
  await p.click('#next');
  const second = await cards(p);
  await p.selectOption('#layout','table');
  assert.deepEqual(await cards(p),second);
  await p.click('[data-order="low"]');
  assert.equal(await p.inputValue('#sort'),'low');
  assert.match(await p.innerText('#page-info'),/^1–12/);
  await p.click('[data-order="low"]');
  assert.equal(await p.inputValue('#sort'),'high');
  assert.equal(await p.getAttribute('[aria-sort]','aria-sort'),'descending');
  await p.selectOption('#state','Kerala');
  assert.equal(await p.inputValue('#sort'),'high');
  await p.click('#reset-all');
  if (mode!=='offline') {
    await p.reload();
    await p.waitForSelector('.registry');
    assert.equal(await p.inputValue('#layout'),'table');
  }
  await query(p,'Udayan Healthcare Limited');
  await count(p,3);
  assert.equal(await p.inputValue('#sort'),'best');
  assert.equal(await p.textContent('.former mark'),'Udayan Healthcare Limited');
  const names = await cards(p);
  await p.selectOption('#layout','cards');
  assert.deepEqual(await cards(p),names);
  await p.click('.letter[value="V"]');
  await count(p,1);
  await p.selectOption('#category','Healthcare');
  await count(p,0);
  assert.match(await p.innerText('#guidance'),/former-name match/);
  await p.click('#journey .step:nth-child(2) button.step-part');
  await count(p,1);
  await p.click('.remove-clue');
  await count(p,3);
  await query(p,'manthan');
  assert.match(await p.innerText('#guidance'),/word was in/);
  const matched = await cards(p);
  await p.selectOption('#layout','groups');
  const groups = p.locator('.name-group');
  assert.ok(await groups.count()>1);
  assert.equal(await groups.first().evaluate(d=>d.open),true);
  assert.deepEqual((await cards(p)).sort(),matched.sort());
  await groups.first().locator('input').first().check();
  await groups.nth(1).locator(':scope > summary').press('Enter');
  await groups.nth(1).locator('input').first().check();
  await p.click('#open-compare');
  await p.waitForSelector('dialog[open]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('dialog',{state:'hidden'});
  assert.equal(await p.evaluate(()=>document.activeElement.id),'open-compare');
  await p.click('#clear-compare');
  await p.selectOption('#layout','cards');
  await p.click('#next');
  const page2=await cards(p);
  const profile = p.locator('.company-name').nth(2);
  await profile.focus();
  await profile.press('Enter');
  await p.waitForSelector('dialog[open]');
  await p.goBack();
  await p.waitForSelector('dialog',{state:'hidden'});
  assert.deepEqual(await cards(p),page2);
  assert.ok(await profile.evaluate(e=>e===document.activeElement));
  await p.keyboard.press('/');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'query');
  await query(p,'Indrayani Pkg India');
  assert.match(await p.innerText('#results'),/Abbreviation match/);
  await query(p,'165623');
  assert.equal(await p.textContent('.cin mark'),'165623');
  await query(p,'zzzzzzzzz');
  await p.click('.empty button:first-of-type');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'query');
  await query(p,'#@$%');
  assert.match(await p.innerText('#results'),/letters or numbers/);
  await p.click('#reset-all');
  await count(p,600);
  await p.click('nav a[href="#help"]');
  await p.waitForSelector('#help-view');
  assert.match(await p.title(),/Search help/);
  await p.goBack();
  await p.waitForSelector('#search-view');
  await p.check();
  await p.close();
  console.log('PASS desktop',mode);
}

async function touch(browser,width,height) {
  const p=await open(browser,'dist',width,height,true);
  await p.waitForSelector('.company-card');
  await p.check();
  assert.equal(await p.inputValue('#layout'),'cards');
  assert.ok(!(await p.isVisible('#filters')));
  await p.tap('.letter[value="Z"]');
  await count(p,22);
  assert.ok(await p.locator('.letter[value="Z"]').evaluate(b=>b.getBoundingClientRect().right<=innerWidth));
  await p.tap('#filter-toggle');
  await p.selectOption('#category','Agro');
  assert.equal(await p.textContent('#active-count'),'(2)');
  await p.check();
  await p.tap('#filter-toggle');
  await p.tap('#reset-all');
  await p.tap('.example[data-query="Manthan Logistics Private Limited"]');
  await count(p,5);
  await p.locator('.guide-option').filter({hasText:'Telangana'}).tap();
  await count(p,2);
  await p.check();
  await p.getByRole('button',{name:'Compare these two'}).tap();
  await p.waitForSelector('dialog[open]');
  await p.check();
  await capture(p,'compare-'+width);
  await p.tap('#close-dialog');
  await p.waitForSelector('dialog',{state:'hidden'});
  await p.tap('#clear-compare');
  await p.locator('.twin').filter({hasText:'1997'}).tap();
  await count(p,1);
  await p.tap('.company-name');
  await p.waitForSelector('dialog[open]');
  await p.check();
  await p.goBack();
  await p.waitForSelector('dialog',{state:'hidden'});
  await count(p,1);
  await p.tap('#reset-all');
  await p.tap('#query');
  await p.fill('#query','Manthan Logistcs');
  await p.setViewportSize({width,height:Math.max(280,Math.floor(height*.54))});
  await p.press('#query','Enter');
  await count(p,7);
  assert.ok(await p.evaluate(()=>document.activeElement.id!=='query'));
  await p.setViewportSize({width,height});
  await p.selectOption('#layout','table');
  await p.check();
  assert.ok(await p.locator('.table-scroll').evaluate(e=>e.scrollWidth>e.clientWidth));
  await p.setViewportSize({width:height,height:width});
  await p.check();
  await p.selectOption('#layout','cards');
  await p.check();
  await capture(p,'landscape-'+width);
  await p.setViewportSize({width,height});
  await p.tap('#reset-all');
  await p.tap('nav a[href="#insights"]');
  await p.waitForSelector('#insights-view');
  await p.check();
  await capture(p,'insights-'+width);
  await p.tap('[data-chart-value="Delhi"]');
  await count(p,70);
  await p.check();
  await p.close();
  console.log('PASS touch and rotation',width,height);
}

async function resilience(browser) {
  for (const invalid of [false,true]) {
    const p=await open(browser,'dist',1024,800,false,p=>p.addInitScript(bad=>{
      if(bad) localStorage.setItem('entitylens.view','malformed');
      else Object.defineProperty(window,'localStorage',{get(){throw new Error('Disabled')}});
    },invalid));
    await p.waitForSelector('.company-card');
    await p.selectOption('#layout','table');
    await query(p,'manthan log');
    await count(p,7);
    await p.check();
    await p.close();
  }
  let resume;
  const hold = new Promise(resolve=>{resume=resolve});
  const p=await open(browser,'dist',1366,800,false,async p=>{
    await p.route('**/data/companies.csv',async r=>{await hold;await r.fallback()});
    await p.route('**/data/evaluation.json',r=>r.fulfill({status:503,body:''}));
  });
  await p.waitForSelector('#result-count');
  await p.fill('#query','Orchidale');
  await p.getByText(/Still loading/).waitFor();
  resume();
  await p.waitForSelector('.company-card');
  assert.match(await p.innerText('#result-count'),/Orchidale/);
  await p.click('nav a[href="#insights"]');
  await p.getByText(/Evaluation report unavailable/).waitFor();
  await p.check();
  await p.close();
  const bad=await open(browser,'dist',375,800,true,p=>p.route('**/data/companies.csv',r=>r.fulfill({status:200,body:'incomplete'})));
  await bad.waitForSelector('.empty');
  assert.ok(await bad.getByRole('button',{name:'Reload'}).isVisible());
  await bad.check();
  await bad.close();
  console.log('PASS storage, slow, invalid data and report outage');
}

(async()=>{
  const browser = await pw.chromium.launch({...(process.env.BROWSER_EXECUTABLE ? {executablePath:process.env.BROWSER_EXECUTABLE}:{}),headless:true,args:['--disable-gpu']});
  try {
    const checks = await Promise.allSettled([
      ...['source','dist','offline'].map(mode=>desktop(browser,mode)),
      ...[[320,640],[375,812],[390,844],[768,1024]].map(([w,h])=>touch(browser,w,h)),
      resilience(browser)
    ]);
    const failures = checks.filter(test=>test.status==='rejected');
    for (const failure of failures) console.error(failure.reason);
    if (failures.length) throw new Error(failures.length + ' release checks failed');
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
