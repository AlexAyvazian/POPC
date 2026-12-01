import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseRosterTsv,mergeSignatures,CHANGE_ORG_ROSTER_FILES,loadChangeOrgRoster} from '../assets/js/open-letter-roster.js';

test('Change.org roster parser keeps name city and ZIP only',()=>{
  const rows=parseRosterTsv('Alex Example\tFresno\t93720\nSam Example\tLos Angeles\t90012\n');
  assert.deepEqual(rows,[
    {full_name:'Alex Example',city:'Fresno',zip:'93720'},
    {full_name:'Sam Example',city:'Los Angeles',zip:'90012'}
  ]);
});

test('signature merge removes repeated identities case-insensitively',()=>{
  const imported=[{full_name:'Alex Example',city:'Fresno',zip:'93720'}];
  const live=[
    {full_name:' alex   example ',city:' FRESNO ',zip:'93720'},
    {full_name:'New Signer',city:'Clovis',zip:'93612'}
  ];
  assert.deepEqual(mergeSignatures(imported,live),[
    {full_name:'Alex Example',city:'Fresno',zip:'93720'},
    {full_name:'New Signer',city:'Clovis',zip:'93612'}
  ]);
});

test('checked-in Change.org rosters resolve 31,536 rows to 31,263 unique signatures',()=>{
  const rows=CHANGE_ORG_ROSTER_FILES.flatMap(path=>parseRosterTsv(readFileSync(new URL('..'+path,import.meta.url),'utf8')));
  assert.equal(rows.length,31536);
  assert.equal(mergeSignatures(rows).length,31263);
  assert.equal(CHANGE_ORG_ROSTER_FILES.length,12);
});

test('loader reads every roster chunk',async()=>{
  const calls=[];
  const rows=await loadChangeOrgRoster(async path=>{calls.push(path);return {ok:true,text:async()=>`Signer ${calls.length}\tCity\t93720\n`};});
  assert.equal(calls.length,12);
  assert.equal(rows.length,12);
});
