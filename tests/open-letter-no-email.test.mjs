import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateSignature} from '../functions/lib/open-letter-validation.js';
import {onRequestPost} from '../functions/api/letter.js';

const valid={full_name:'Test Person',city:'Fresno',zip:'93720',token:'valid-test-token'};

test('open-letter form does not ask signers for email',()=>{
 const html=readFileSync(new URL('../pages/open-letter.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../assets/js/open-letter.js',import.meta.url),'utf8');
 assert.doesNotMatch(html,/<input[^>]*name="email"/i);
 assert.doesNotMatch(html,/Your email address will be stored privately/i);
 assert.doesNotMatch(js,/data\.get\(["']email["']\)/);
 assert.match(html,/name="full_name"[^>]*required/);
 assert.match(html,/name="city"[^>]*required/);
 assert.match(html,/name="zip"[^>]*required/);
 assert.doesNotMatch(html,/name="consent"|I have read both open letters/);
 assert.match(html,/Your full name, city and ZIP code will appear on both public signed letters/);
 assert.doesNotMatch(js,/data\.has\(["']consent["']\)/);
});

test('signature validation accepts no email but still requires name, city, ZIP and security token',()=>{
 assert.deepEqual(validateSignature(valid),{full_name:'Test Person',city:'Fresno',zip:'93720',token:'valid-test-token'});
 for(const key of ['full_name','city','zip','token']){
  assert.equal(validateSignature({...valid,[key]:''}),null,key);
 }
 assert.equal(validateSignature({...valid,zip:'1234'}),null);
 assert.deepEqual(validateSignature({...valid,consent:false}),validateSignature(valid));
});

test('POST signs both letters without email and prevents identical repeat signatures',async()=>{
 const oldFetch=globalThis.fetch, seen=new Set(), inserts=[];
 globalThis.fetch=async url=>{
  if(String(url).includes('challenges.cloudflare.com/turnstile/v0/siteverify')){
   return Response.json({success:true,hostname:'peopleoverpower.pages.dev',action:'sign_letter'});
  }
  throw new Error('Unexpected fetch: '+url);
 };
 const db={
  prepare(sql){
   return {
    bind(...values){
     return {
      async run(){
       if(sql.startsWith('INSERT OR IGNORE INTO signatures')){
        inserts.push(values);
        if(seen.has(values[4]))return {meta:{changes:0}};
        seen.add(values[4]);return {meta:{changes:1}};
       }
       return {meta:{changes:0}};
      },
      async first(){
       if(sql.includes('FROM signature_geo WHERE zip='))return {zip:'93720',state:'CA',lat:36.85,lon:-119.76};
       return null;
      }
     };
    },
    async run(){return {meta:{changes:0}};}
   };
  }
 };
 const post=body=>onRequestPost({
  request:new Request('https://peopleoverpower.pages.dev/api/letter',{
   method:'POST',headers:{Origin:'https://peopleoverpower.pages.dev','Content-Type':'application/json'},
   body:JSON.stringify(body)
  }),
  env:{LETTER_DB:db,LETTER_TURNSTILE_SECRET:'secret'}
 });
 try{
  const first=await post(valid);
  assert.equal(first.status,201);
  assert.deepEqual(await first.json(),{ok:true});
  assert.equal(inserts[0][7],'');
  assert.match(inserts[0][4],/^[a-f0-9]{64}$/);
  const repeated=await post({...valid,full_name:'test person',city:'FRESNO'});
  assert.equal(repeated.status,409);
  assert.match((await repeated.json()).error,/already been recorded/);
  assert.equal(inserts[1][4],inserts[0][4]);
  const secondSigner=await post({...valid,full_name:'Another Person'});
  assert.equal(secondSigner.status,201);
 }finally{
  globalThis.fetch=oldFetch;
 }
});
