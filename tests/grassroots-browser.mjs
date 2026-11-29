import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';

const root=path.resolve(new URL('..',import.meta.url).pathname);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.pdf':'application/pdf'};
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

await page.route('**/api/letter?view=geo',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({count:0,cityCount:0,mappedCount:0,locations:[]})}));
await page.goto(base+'/pages/grassroots-support.html',{waitUntil:'networkidle'});
assert.equal(await page.locator('.grassroots-map').count(),2);
assert((await page.locator('#signature-cities-map .grassroots-state').count())>=51);
assert.equal(await page.locator('#signature-cities-map .grassroots-dot').count(),0);
assert.equal(await page.locator('#signature-intensity-map .grassroots-intensity').count(),0);
assert.equal(await page.locator('#grassroots-signature-count').innerText(),'0');

await page.unroute('**/api/letter?view=geo');
await page.route('**/api/letter?view=geo',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({
 count:14,cityCount:3,mappedCount:14,locations:[
  {city:'Fresno',state:'CA',lat:36.7378,lon:-119.7871,count:9},
  {city:'Seattle',state:'WA',lat:47.6062,lon:-122.3321,count:4},
  {city:'Portland',state:'ME',lat:43.6591,lon:-70.2568,count:1}
 ]
})}));
await page.reload({waitUntil:'networkidle'});
assert.equal(await page.locator('#signature-cities-map .grassroots-dot').count(),3);
assert.equal(await page.locator('#signature-intensity-map .grassroots-intensity').count(),3);
const radii=await page.locator('#signature-intensity-map .grassroots-intensity').evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute('r'))));
assert(Math.max(...radii)>Math.min(...radii));
assert.equal(await page.locator('#grassroots-signature-count').innerText(),'14');
assert.equal(await page.locator('#grassroots-city-count').innerText(),'3');

await page.route('**/api/letter',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({count:0,signatures:[],archive:[],ready:false,next:null,snapshot:0,sitekey:''})}));
await page.goto(base+'/pages/open-letter.html',{waitUntil:'networkidle'});
assert.equal(await page.locator('#letter-form').count(),1);
assert.equal(await page.locator('.letter-document iframe').count(),2);
assert((await page.locator('body').innerText()).includes('Hakeem Jeffries Open Letter'));
assert((await page.locator('body').innerText()).includes('Chuck Schumer Open Letter'));

assert.deepEqual(errors,[]);
await browser.close();
await new Promise(resolve=>server.close(resolve));
console.log('PASS grassroots live maps browser verification');
