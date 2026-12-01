import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';

const root=path.resolve(new URL('..',import.meta.url).pathname);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.tsv':'text/tab-separated-values','.png':'image/png','.webp':'image/webp','.pdf':'application/pdf'};
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 let p=decodeURIComponent(u.pathname).replace(/^\//,'')||'index.html';
 if(!path.extname(p))p+='.html';
 try{const data=await fs.readFile(path.join(root,p));res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');res.end(data);}
 catch{res.statusCode=404;res.end('not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});
const page=await browser.newPage();
const errors=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});

await page.route('https://static.cloudflareinsights.com/**',route=>route.fulfill({contentType:'text/javascript',body:''}));

const emptyApi={count:0,signatures:[],archive:[],ready:false,next:null,snapshot:0,sitekey:''};
await page.route('**/api/letter*',route=>route.fulfill({contentType:'application/json',body:JSON.stringify(emptyApi)}));
await page.route('**/data/signatures/change-org-signature-roster-*.tsv*',route=>route.fulfill({contentType:'text/tab-separated-values',body:''}));
await page.route('**/data/signatures/change-org-signature-geo-2026-12-01.tsv*',route=>route.fulfill({contentType:'text/tab-separated-values',body:''}));

await page.goto(base+'/pages/grassroots-support.html',{waitUntil:'networkidle'});
assert.equal(await page.locator('.grassroots-map').count(),2);
assert((await page.locator('#signature-cities-map .grassroots-state').count())>=51);
assert.equal(await page.locator('#signature-cities-map .grassroots-dot').count(),0);
assert.equal(await page.locator('#signature-intensity-map .grassroots-intensity').count(),0);
assert.equal(await page.locator('#grassroots-signature-count').innerText(),'0');

await page.unroute('**/data/signatures/change-org-signature-roster-*.tsv*');
await page.unroute('**/data/signatures/change-org-signature-geo-2026-12-01.tsv*');
await page.route('**/data/signatures/change-org-signature-roster-*.tsv*',route=>{
 const pathname=new URL(route.request().url()).pathname;
 const isFirst=pathname.endsWith('change-org-signature-roster-2026-11-30-01.tsv');
 return route.fulfill({contentType:'text/tab-separated-values',body:isFirst
  ?'Signer One\tFresno\t93720\nSigner Two\tSeattle\t98118\nSigner Three\tPortland\t04101\n'
  :''});
});
await page.route('**/data/signatures/change-org-signature-geo-2026-12-01.tsv*',route=>route.fulfill({
 contentType:'text/tab-separated-values',
 body:'93720\tCA\t36.8396\t-119.8004\n98118\tWA\t47.5412\t-122.268\n04101\tME\t43.6627\t-70.2568\n'
}));

await page.reload({waitUntil:'networkidle'});
assert.equal(await page.locator('#signature-cities-map .grassroots-dot').count(),3);
assert.equal(await page.locator('#signature-intensity-map .grassroots-intensity').count(),3);
assert.equal(await page.locator('#grassroots-signature-count').innerText(),'3');
assert.equal(await page.locator('#grassroots-city-count').innerText(),'3');

await page.goto(base+'/pages/open-letter.html',{waitUntil:'domcontentloaded'});
await page.locator('#letter-form').waitFor({state:'attached'});
assert.equal(await page.locator('#letter-form').count(),1);
assert.equal(await page.locator('.letter-document iframe').count(),2);
assert((await page.locator('body').innerText()).includes('Hakeem Jeffries Open Letter'));
assert((await page.locator('body').innerText()).includes('Chuck Schumer Open Letter'));

assert.deepEqual(errors,[]);
await browser.close();
await new Promise(resolve=>server.close(resolve));
console.log('PASS grassroots merged roster maps browser verification');
