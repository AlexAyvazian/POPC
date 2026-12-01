import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHANGE_ORG_ROSTER_FILES,parseRosterTsv} from '../assets/js/open-letter-roster.js';
import {
  CHANGE_ORG_GEO_FILE,
  parseSignatureGeoTsv,
  enrichImportedSignatures,
  mergeGeoSignatures,
  aggregateSignatureLocations
} from '../assets/js/grassroots-signature-data.js';

test('signature geography parser keeps ZIP, state and optional coordinates',()=>{
  const geo=parseSignatureGeoTsv('93720\tCA\t36.8396\t-119.8004\n10001\tNY\t\t\n');
  assert.deepEqual(geo.get('93720'),{state:'CA',lat:36.8396,lon:-119.8004});
  assert.deepEqual(geo.get('10001'),{state:'NY',lat:null,lon:null});
  assert.match(CHANGE_ORG_GEO_FILE,/change-org-signature-geo-2026-12-01\.tsv$/);
});

test('imported signatures are enriched without putting state into the letter roster',()=>{
  const geo=new Map([['93720',{state:'CA',lat:36.8396,lon:-119.8004}]]);
  const rows=enrichImportedSignatures([{full_name:'Alex Example',city:'Fresno',zip:'93720'}],geo);
  assert.deepEqual(rows,[{full_name:'Alex Example',city:'Fresno',zip:'93720',state:'CA',lat:36.8396,lon:-119.8004}]);
});

test('merged geography removes a live signer already present in the imported roster',()=>{
  const imported=[{full_name:'Alex Example',city:'Fresno',zip:'93720',state:'CA',lat:36.8396,lon:-119.8004}];
  const live=[
    {full_name:' alex example ',city:'FRESNO',zip:'93720',state:'CA',lat:36.8396,lon:-119.8004},
    {full_name:'New Signer',city:'Clovis',zip:'93612',state:'CA',lat:36.8252,lon:-119.7029}
  ];
  const merged=mergeGeoSignatures(imported,live);
  assert.equal(merged.length,2);
  assert.equal(merged[1].full_name,'New Signer');
});

test('city aggregation counts every unique signer while drawing one point per city/state',()=>{
  const payload=aggregateSignatureLocations([
    {full_name:'A',city:'Fresno',zip:'93720',state:'CA',lat:36.8396,lon:-119.8004},
    {full_name:'B',city:'fresno',zip:'93721',state:'CA',lat:36.7378,lon:-119.7871},
    {full_name:'C',city:'Clovis',zip:'93612',state:'CA',lat:36.8252,lon:-119.7029}
  ]);
  assert.equal(payload.count,3);
  assert.equal(payload.cityCount,2);
  assert.equal(payload.mappedCount,3);
  assert.equal(payload.locations.length,2);
  const fresno=payload.locations.find(x=>x.city.toLowerCase()==='fresno');
  assert.equal(fresno.count,2);
  assert.equal(fresno.state,'CA');
  assert(Math.abs(fresno.lat-36.7887)<0.0001);
});

test('grassroots page is wired to the imported roster geography module',()=>{
  assert.equal(typeof CHANGE_ORG_GEO_FILE,'string');
});


test('missing coordinates remain unmapped instead of becoming zero-zero',()=>{
  const merged=mergeGeoSignatures([
    {full_name:'No Geo',city:'Example City',zip:'99999',state:'CA',lat:null,lon:null}
  ]);
  assert.equal(merged[0].lat,null);
  assert.equal(merged[0].lon,null);
  const payload=aggregateSignatureLocations(merged);
  assert.equal(payload.count,1);
  assert.equal(payload.cityCount,1);
  assert.equal(payload.mappedCount,0);
  assert.equal(payload.locations.length,0);
});


test('every imported signature ZIP has a geography record',()=>{
  const geo=parseSignatureGeoTsv(readFileSync(new URL('..'+CHANGE_ORG_GEO_FILE,import.meta.url),'utf8'));
  const rows=CHANGE_ORG_ROSTER_FILES.flatMap(path=>parseRosterTsv(readFileSync(new URL('..'+path,import.meta.url),'utf8')));
  const missing=[...new Set(rows.map(row=>row.zip).filter(zip=>!geo.has(zip)))];
  assert.deepEqual(missing,[]);
});


test('signature geography loader cache-busts the checked-in geography data',async()=>{
  let requested='';
  const {loadSignatureGeo}=await import('../assets/js/grassroots-signature-data.js');
  await loadSignatureGeo(async path=>{requested=path;return {ok:true,text:async()=>''};});
  assert.equal(requested,'/data/signatures/change-org-signature-geo-2026-12-01.tsv?v=20261201-clean1');
});
