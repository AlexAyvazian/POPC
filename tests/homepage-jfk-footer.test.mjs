import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('homepage JFK footer mirrors the Roosevelt hero sizing with an inverted top fade',()=>{
  const html=read('index.html');
  const css=read('assets/css/styles.css');

  assert.match(html,/class="landing-jfk-footer"/);
  assert.match(html,/JFK%20Peaceful%20Revolution%20Poster\.png/);
  assert.match(css,/\.landing-jfk-footer img\{[^}]*width:min\(100%,1050px,98svh\)/);
  assert.match(css,/\.landing-jfk-footer::before\{[^}]*top:0;[^}]*height:24%/);
  assert.match(css,/linear-gradient\(to bottom,#f7f7f8 0%,rgba\(247,247,248,\.72\) 28%,rgba\(247,247,248,\.18\) 72%,rgba\(247,247,248,0\) 100%\)/);

  const jfkBlock=css.slice(css.indexOf('/* Homepage JFK footer art:'));
  assert.doesNotMatch(jfkBlock,/filter:blur/);
  assert.doesNotMatch(jfkBlock,/background:url\(/);
});
