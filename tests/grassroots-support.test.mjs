import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('grassroots page renders exactly two live signature maps even with no data',()=>{
  const html=read('pages/grassroots-support.html');
  assert.doesNotMatch(html,/http-equiv="refresh"/i);
  assert.match(html,/id="signature-cities-map"/);
  assert.match(html,/id="signature-intensity-map"/);
  assert.equal((html.match(/class="grassroots-map"/g)||[]).length,2);
  assert.match(html,/assets\/js\/grassroots-support\.js/);
  assert.match(html,/assets\/js\/geo-colors\.js/);
  assert.match(html,/assets\/vendor\/us-atlas-counties-albers-10m\.js/);
});

test('letter API exposes aggregated geography without names or email',()=>{
  const api=read('functions/api/letter.js');
  assert.match(api,/view[^\n]+geo/);
  assert.match(api,/signature_geo/);
  assert.match(api,/AVG\(g\.lat\)/);
  assert.match(api,/AVG\(g\.lon\)/);
  assert.match(api,/COUNT\(\*\) AS count/);
  assert.doesNotMatch(api,/SELECT[^;]+email[^;]+view[^;]+geo/is);
});

test('one signature is used for both Jeffries and Schumer open letters',()=>{
  const html=read('pages/open-letter.html');
  const js=read('assets/js/open-letter.js');
  assert.equal((html.match(/<form id="letter-form"/g)||[]).length,1);
  assert.match(html,/Hakeem Jeffries Open Letter/);
  assert.match(html,/Chuck Schumer Open Letter/);
  assert.match(html,/POPC%20-%20OPEN%20LETTER%20-%20CHUCK%20SCHUMER\.pdf/);
  assert.match(js,/jeffries/);
  assert.match(js,/schumer/);
  assert.match(js,/buildPDF/);
});

test('home page links to grassroots support data',()=>{
  const html=read('index.html');
  assert.match(html,/href="\/pages\/grassroots-support\.html"[^>]*>[\s\S]*Grassroots Support Data/);
});
