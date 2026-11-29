import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost} from '../functions/api/letter.js';

test('accepts a clean public Pages hostname forwarded by the trusted proxy', async () => {
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async (url,opts)=>{
    if(String(url).includes('/turnstile/v0/siteverify')){
      return Response.json({success:true,hostname:'peopleoverpower.pages.dev',action:'sign_letter'});
    }
    throw new Error('unexpected fetch '+url);
  };

  const db={
    prepare(sql){
      return {
        bind(){
          return {
            async run(){
              if(sql.startsWith('INSERT OR IGNORE INTO signatures')) return {meta:{changes:1}};
              if(sql.startsWith('CREATE TABLE IF NOT EXISTS signature_geo')) return {meta:{changes:0}};
              return {meta:{changes:0}};
            },
            async first(){
              if(sql.startsWith('SELECT zip,state,lat,lon FROM signature_geo')) return {zip:'93720',state:'CA',lat:36.85,lon:-119.76};
              return null;
            }
          };
        },
        async run(){ return {meta:{changes:0}}; }
      };
    }
  };

  const body={full_name:'Test Person',city:'Fresno',zip:'93720',email:'test@example.com',consent:true,token:'valid-test-token'};
  const request=new Request('https://popc-8rk.pages.dev/api/letter',{
    method:'POST',
    headers:{
      'Origin':'https://peopleoverpower.pages.dev',
      'Content-Type':'application/json',
      'X-POPC-Public-Host':'peopleoverpower.pages.dev'
    },
    body:JSON.stringify(body)
  });

  try{
    const response=await onRequestPost({
      request,
      env:{LETTER_DB:db,LETTER_TURNSTILE_SECRET:'secret',LETTER_TURNSTILE_SITEKEY:'sitekey'},
      waitUntil(){}
    });
    assert.equal(response.status,201);
    assert.deepEqual(await response.json(),{ok:true});
  }finally{
    globalThis.fetch=originalFetch;
  }
});


test('accepts a Cloudflare deployment preview hostname for the clean public site', async () => {
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async (url,opts)=>{
    if(String(url).includes('/turnstile/v0/siteverify')){
      return Response.json({success:true,hostname:'0079d9bc.peopleoverpower.pages.dev',action:'sign_letter'});
    }
    throw new Error('unexpected fetch '+url);
  };

  const db={
    prepare(sql){
      return {
        bind(){
          return {
            async run(){
              if(sql.startsWith('INSERT OR IGNORE INTO signatures')) return {meta:{changes:1}};
              if(sql.startsWith('CREATE TABLE IF NOT EXISTS signature_geo')) return {meta:{changes:0}};
              return {meta:{changes:0}};
            },
            async first(){
              if(sql.startsWith('SELECT zip,state,lat,lon FROM signature_geo')) return {zip:'93710',state:'CA',lat:36.82,lon:-119.75};
              return null;
            }
          };
        },
        async run(){ return {meta:{changes:0}}; }
      };
    }
  };

  const body={full_name:'Preview Test',city:'Fresno',zip:'93710',email:'preview@example.com',consent:true,token:'valid-preview-token'};
  const request=new Request('https://popc-8rk.pages.dev/api/letter',{
    method:'POST',
    headers:{
      'Origin':'https://0079d9bc.peopleoverpower.pages.dev',
      'Content-Type':'application/json',
      'X-POPC-Public-Host':'0079d9bc.peopleoverpower.pages.dev'
    },
    body:JSON.stringify(body)
  });

  try{
    const response=await onRequestPost({
      request,
      env:{LETTER_DB:db,LETTER_TURNSTILE_SECRET:'secret',LETTER_TURNSTILE_SITEKEY:'sitekey'},
      waitUntil(){}
    });
    assert.equal(response.status,201);
    assert.deepEqual(await response.json(),{ok:true});
  }finally{
    globalThis.fetch=originalFetch;
  }
});
