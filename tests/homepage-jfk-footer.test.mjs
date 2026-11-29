import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('homepage JFK footer keeps a restrained 10 percent top-edge fade',()=>{
  const html=read('index.html');
  const css=read('assets/css/styles.css');

  assert.match(html,/class="landing-jfk-footer"/);
  assert.match(html,/JFK%20Peaceful%20Revolution%20Poster\.png/);
  assert.match(css,/\.landing-jfk-footer img\{[^}]*width:min\(100%,1050px,98svh\)/);
  assert.match(css,/\.landing-jfk-footer::before\{[^}]*top:0;[^}]*height:10%/);

  const jfkBlock=css.slice(css.indexOf('/* Homepage JFK footer art:'));
  assert.doesNotMatch(jfkBlock,/filter:blur/);
  assert.doesNotMatch(jfkBlock,/background:url\(/);
  assert.doesNotMatch(jfkBlock,/height:24%/);
});

test('homepage JFK footer adds a reduced-motion-safe autumn wind leaf overlay',()=>{
  const html=read('index.html');
  const css=read('assets/css/styles.css');
  const js=read('assets/js/jfk-autumn-wind.js');

  assert.match(html,/class="jfk-autumn-wind"/);
  assert.match(html,/assets\/js\/jfk-autumn-wind\.js/);
  assert.match(css,/\.jfk-autumn-wind\{/);
  assert.match(css,/\.jfk-autumn-leaf\{/);
  assert.match(css,/@keyframes jfk-autumn-gust/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)[^{]*\{[^}]*\.jfk-autumn-wind/);
  assert.match(js,/jfk-autumn-wind/);
  assert.match(js,/jfk-autumn-leaf/);
  assert.match(js,/innerWidth<700\\?12:28/);
  assert.match(js,/const flowLeft = Math\.random\(\) < 0\.45/);
  assert.match(js,/flowLeft \? rand\(52,88\)/);
  assert.match(js,/flowLeft \? rand\(-260,-90\)/);
});
