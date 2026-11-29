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

test('grassroots page uses the Lyndon Johnson hero with the shared fade and firefly treatment',()=>{
  const html=read('pages/grassroots-support.html');
  assert.match(html,/assets\/css\/roosevelt-header\.css/);
  assert.match(html,/body class="grassroots-page ca-roosevelt-page"/);
  assert.match(html,/class="site-hero ca-roosevelt-hero"/);
  assert.match(html,/Lyndon%20B\.%20Johnson%20Marble%20Tribute\.png/);
  assert.match(html,/class="ca-header-fireflies"/);
  assert.match(html,/assets\/js\/roosevelt-fireflies\.js/);
  assert.doesNotMatch(html,/people_over_power_coalition_larger_title\.png/);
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
