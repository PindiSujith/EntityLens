const pw=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
const browser=await pw.chromium.launch({...(process.env.BROWSER_EXECUTABLE ? {executablePath:process.env.BROWSER_EXECUTABLE} : {}),headless:true,args:['--disable-gpu']});
try {
const p=await browser.newPage({viewport:{width:1440,height:1000}});
await p.context().grantPermissions(['clipboard-read','clipboard-write'], {origin:'https://entitylens.test'}); const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('https://entitylens.test/**', async r=>{let file=new URL(r.request().url()).pathname.slice(1)||'index.html'; await r.fulfill({path:path.resolve(__dirname,'..',file),contentType:file.endsWith('.mjs')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.csv')?'text/csv':file.endsWith('.json')?'application/json':'text/html'});});
await p.goto('https://entitylens.test/');
await p.locator('.company-card').first().waitFor();
const count=async n=>assert.match(await p.locator('#result-count').innerText(),new RegExp('^'+n+' compan'));
const search=async q=>{await p.locator('#query').fill(q);await p.locator('#search-form button[type=submit]').click()};
await count(600);
assert.ok(await p.locator('.mini-demo span').evaluateAll(nodes=>nodes.every(el=>Number(getComputedStyle(el).opacity)>=.85)));
await search('U28346 DL 1997 PTC 181789');await count(1);
assert.equal(await p.locator('#year').inputValue(),'');
assert.match(await p.locator('.company-card').innerText(),/Exact CIN/);
await p.locator('#home').click();await count(600);
await p.getByRole('button',{name:'Similar names',exact:true}).click();
await count(5);
assert.equal(await p.locator('#query').inputValue(),'Manthan Logistics Private Limited');
await p.locator('.guide-option').filter({hasText:'Telangana'}).click();
assert.equal(await p.locator('.twin').count(),2);
assert.deepEqual(await p.locator('#journey strong').allTextContents(),['5','2']);
await p.getByRole('button',{name:'Compare these two'}).click();
assert.match(await p.locator('dialog').innerText(),/Harbourly Trading/);
await p.keyboard.press('Escape');
await p.locator('.twin').filter({hasText:'1997'}).click();
assert.deepEqual(await p.locator('#journey strong').allTextContents(),['5','2','1']);
await p.click('#reset-filters');
await search('manthanlogistics');await count(7);
assert.equal(await p.locator('#compare-bar').isVisible(),false);
assert.match(await p.locator('#results').innerText(),/Spacing adjusted/);
await search('Udayan Health Care');await count(5);
await search('Manthan Log1stics Telangana 1997');await count(1);
assert.equal(await p.locator('#state').inputValue(),'Telangana');
assert.match(await p.locator('.company-card').innerText(),/U16488TG1997PTC100685/);
await p.click('#reset-filters');
await search('100685');await count(1);assert.match(await p.locator('#guidance').innerText(),/part of the CIN/);
await search('   ');await count(600);
await p.locator('#next').click();
assert.match(await p.locator('#page-info').innerText(),/13.*24/);
await p.locator('#previous').click();
await p.locator('#home').click();

await search('Manthan Logistics Private Limited');await count(5);assert.equal(await p.locator('.hero.compact').count(),1);
await p.locator('#guidance .guide-option').filter({hasText:'Telangana'}).click();await count(2);assert.equal(await p.locator('#result-mode').innerText(),'Filtered results');
await p.locator('#guidance .guide-option').filter({hasText:'1997'}).click();await count(1);
await p.locator('#year').selectOption('1994');await count(0);
assert.match(await p.locator('#guidance').innerText(),/Conflicting filters/i);
await p.locator('#guidance .guide-option').filter({hasText:'Remove state'}).click();await count(1);
assert.match(await p.locator('.company-card').innerText(),/Karnataka/);
await p.locator('#reset-filters').click();
await search('manthna logistics');await count(7);assert.match(await p.locator('.company-card').first().innerText(),/Close spelling match/);
await search('Harbourly Electrcials Pvt Ltd');await count(4);const former=p.locator('.company-card').filter({hasText:'U16488TG1997PTC100685'});await former.locator('summary').click();assert.match(await former.innerText(),/former name: Harbourly Electricals Private Limited/);assert.match(await former.innerText(),/electrcials.*electricals/);await search('Udayan Healthcare Limited');await count(3);assert.match(await p.locator('#results').innerText(),/Formerly: Udayan Healthcare Limited/);
await p.locator('.compare-choice input').nth(0).check();await p.locator('.compare-choice input').nth(1).check();await p.locator('#open-compare').click();assert.equal(await p.locator('dialog').isVisible(),true);assert.match(await p.locator('dialog').innerText(),/Different/);assert.match(await p.locator('dialog').innerText(),/What distinguishes these companies/);await p.locator('#close-dialog').click();await p.locator('#clear-compare').click();
await p.locator('.company-name').first().click();assert.match(await p.locator('dialog').innerText(),/Source: fictional/);await p.getByRole('button',{name:'Copy CIN'}).click();await p.getByText('Company number copied.').waitFor();assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'U42279DL2015PLC104384');const pending=p.waitForEvent('download');await p.getByRole('button',{name:'Download identity card (.txt)'}).click();const download=await pending;assert.equal(download.suggestedFilename(),'EntityLens-U42279DL2015PLC104384.txt');assert.match(require('node:fs').readFileSync(await download.path(),'utf8'),/FICTIONAL DEMO DATA/);await p.locator('#close-dialog').click();
await search('U16488TG1997PTC100686');await count(1);assert.match(await p.locator('#guidance').innerText(),/exact CIN/);
await search('Udayan Healthcare Limited');await count(3);
assert.equal(await p.locator('#identity-map').evaluate(d=>d.open),false);
await p.locator('#identity-map > summary').click();
assert.equal(await p.locator('.map-node').count(),3);
const formerNode=p.locator('.map-node.former-match');
assert.match(await formerNode.innerText(),/Vasundhra Packaging Limited/);
await formerNode.click();assert.match(await p.locator('dialog').innerText(),/Vasundhra Packaging Limited/);
await p.locator('#close-dialog').click();
await search('zzzzzzzzzz');await count(0);assert.match(await p.locator('#results').innerText(),/No matching companies/);
await search('x'.repeat(257));assert.match(await p.locator('#results').innerText(),/Search is too long/);
await search('<img src=x onerror=alert(1)>');assert.equal(await p.locator('#results img').count(),0);
await p.locator('#clear-query').click();await count(600);assert.equal(await p.locator('.hero.compact').count(),0);await p.locator('#state').selectOption('Delhi');assert.equal(await p.locator('#result-mode').innerText(),'Filtered results');await p.locator('#reset-filters').click();
await p.locator('nav a[href="#insights"]').click();assert.equal(await p.locator('#insight-stats .stat').count(),4);await p.locator('#quality-report .quality-stat').first().waitFor();assert.match(await p.locator('#quality-report').innerText(),/97.3%/);assert.match(await p.locator('#quality-report').innerText(),/1,313 of 1,349/);
await p.locator('[data-chart-field="status"][data-chart-value="Active"]').click();
await count(339);assert.equal(await p.locator('#status').inputValue(),'Active');
await p.locator('nav a[href="#insights"]').click();
await p.locator('[data-chart-field="state"][data-chart-value="Delhi"]').click();
await count(70);assert.equal(await p.locator('#state').inputValue(),'Delhi');assert.equal(await p.locator('#status').inputValue(),'');
await p.locator('nav a[href="#insights"]').click();
await p.getByRole('combobox',{name:'Choose incorporation decade'}).selectOption('1990');
assert.equal(await p.locator('[data-chart-field="year"]').count(),10);
await p.getByRole('combobox',{name:'Choose incorporation decade'}).selectOption('2020');
await p.locator('[data-chart-field="year"][data-chart-value="2024"]').click();
await count(12);assert.equal(await p.locator('#year').inputValue(),'2024');assert.equal(await p.locator('#status').inputValue(),'');
await p.locator('#reset-filters').click();
await p.locator('nav a[href="#help"]').click();await p.locator('.glossary').waitFor({state:'visible'});
await p.locator('nav a[href="#search"]').click();await p.locator('#search-view').waitFor({state:'visible'});
for (const width of [390,320]) {
await p.setViewportSize({width,height:844});
await search('Manthan Logistics Private Limited');await count(5);assert.equal(await p.locator('.hero.compact').count(),1);
const sizes=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
assert.ok(sizes[0]<=sizes[1],JSON.stringify(sizes));

await p.locator('#guidance .guide-option').filter({hasText:'Telangana'}).click();await count(2);assert.equal(await p.locator('#result-mode').innerText(),'Filtered results');
await p.locator('#identity-map > summary').click();
assert.equal(await p.locator('.map-node').count(),2);
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await p.locator('#identity-map > summary').click();
await p.locator('.compare-choice input').nth(0).check();
await p.locator('.compare-choice input').nth(1).check();
await p.locator('#open-compare').click();
assert.match(await p.locator('dialog').innerText(),/incorporation date/);
assert.ok(await p.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
await p.locator('#close-dialog').click();
await p.locator('#clear-compare').click();
await p.locator('#reset-filters').click();
}
await p.emulateMedia({reducedMotion:'reduce'});
await search('Manthan Logistics Private Limited');
assert.equal(await p.locator('.company-card').first().evaluate(el=>getComputedStyle(el).animationName),'none');
await p.emulateMedia({reducedMotion:'no-preference'});
await search('Udayan Healthcare Limited');
assert.equal(await p.locator('.company-card').first().evaluate(el=>getComputedStyle(el).animationName),'settle-in');
await p.locator('nav a[href="#insights"]').click();
await p.locator('#insights-view').waitFor({state:'visible'});
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
assert.deepEqual(errors,[]);
await p.locator('nav a[href="#search"]').click();
await p.locator('#home').click();
for (const width of [320,375,390,768,820,1024,1366]) {
  await p.setViewportSize({width,height:820});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'home '+width);
  await search('A'.repeat(256));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no results '+width);
  await p.click('#home');
}
await p.route('**/data/companies.csv', route=>route.fulfill({status:503,body:''}));
await p.reload();
await p.getByText('Registry unavailable').waitFor({state:'visible'});
assert.equal(await p.getByRole('button',{name:'Reload'}).isVisible(),true);

console.log('PASS: browser search, guidance, recovery, former name, typo CIN, comparisons, profile, invalid/long/empty, insights/help, match evidence, report, downloaded card, identity map, reduced motion, responsive 390/320px; no page errors');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});




