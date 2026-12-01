import {validateSignature,pageNumber,VERSION} from "../lib/open-letter-validation.js";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const GEO_TABLE=`CREATE TABLE IF NOT EXISTS signature_geo (
 zip TEXT PRIMARY KEY,
 state TEXT NOT NULL,
 lat REAL NOT NULL,
 lon REAL NOT NULL,
 updated_at TEXT NOT NULL
)`;
async function ensureGeoTable(db){await db.prepare(GEO_TABLE).run();}
async function ensureZipGeo(db,zip){
 await ensureGeoTable(db);
 const existing=await db.prepare("SELECT zip,state,lat,lon FROM signature_geo WHERE zip=?").bind(zip).first();
 if(existing)return existing;
 try{
  const r=await fetch("https://api.zippopotam.us/us/"+encodeURIComponent(zip),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(7000)});
  if(!r.ok)return null;
  const body=await r.json(),place=body?.places?.[0];
  const lat=Number(place?.latitude),lon=Number(place?.longitude),state=String(place?.["state abbreviation"]||"").trim().toUpperCase();
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||!/^[A-Z]{2}$/.test(state))return null;
  await db.prepare("INSERT INTO signature_geo(zip,state,lat,lon,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(zip) DO UPDATE SET state=excluded.state,lat=excluded.lat,lon=excluded.lon,updated_at=excluded.updated_at")
   .bind(zip,state,lat,lon,new Date().toISOString()).run();
  return {zip,state,lat,lon};
 }catch{return null;}
}
async function geoView(db){
 await ensureGeoTable(db);
 const unresolved=await db.prepare("SELECT DISTINCT s.zip FROM signatures s LEFT JOIN signature_geo g ON g.zip=s.zip WHERE g.zip IS NULL LIMIT 8").all();
 await Promise.all((unresolved.results||[]).map(row=>ensureZipGeo(db,row.zip)));
 const rows=await db.prepare(`SELECT
   MIN(s.city) AS city,
   g.state AS state,
   AVG(g.lat) AS lat,
   AVG(g.lon) AS lon,
   COUNT(*) AS count
  FROM signatures s
  JOIN signature_geo g ON g.zip=s.zip
  GROUP BY LOWER(TRIM(s.city)),g.state
  ORDER BY count DESC,city
  LIMIT 10000`).all();
 const total=await db.prepare("SELECT COUNT(*) AS count FROM signatures").first();
 const locations=(rows.results||[]).map(row=>({
  city:String(row.city||""),
  state:String(row.state||""),
  lat:Number(row.lat),
  lon:Number(row.lon),
  count:Number(row.count)||0
 })).filter(row=>row.city&&/^[A-Z]{2}$/.test(row.state)&&Number.isFinite(row.lat)&&Number.isFinite(row.lon)&&row.count>0);
 return {count:Number(total?.count)||0,cityCount:locations.length,mappedCount:locations.reduce((sum,row)=>sum+row.count,0),locations};
}
export async function onRequestGet({request,env}){
 if(!env.LETTER_DB)return json({error:"Signing service unavailable"},503);
 try{
  const url=new URL(request.url),db=env.LETTER_DB;
  if(url.searchParams.get("view")==="geo")return json(await geoView(db));
  const after=pageNumber(url.searchParams.get("after")),supplied=url.searchParams.get("snapshot");
  const max=await db.prepare("SELECT COALESCE(MAX(id),0) AS last_id,COUNT(*) AS count FROM signatures").first();
  const snapshot=supplied===null?max.last_id:Math.min(max.last_id,pageNumber(supplied));
  await ensureGeoTable(db);\n  const rows=await db.prepare("SELECT s.id,s.full_name,s.city,s.zip,g.state,g.lat,g.lon FROM signatures s LEFT JOIN signature_geo g ON g.zip=s.zip WHERE s.id>? AND s.id<=? ORDER BY s.id LIMIT 500").bind(after,snapshot).all();
  const count=snapshot===max.last_id?max.count:(await db.prepare("SELECT COUNT(*) AS count FROM signatures WHERE id<=?").bind(snapshot).first()).count;
  let archive=[];
  if(after===0){const a=await db.prepare("SELECT delivered_at,signature_count,file_path FROM delivered_letters ORDER BY delivered_at DESC").all();archive=a.results.filter(x=>/^\/letters\/[a-zA-Z0-9_.-]+\.pdf$/.test(x.file_path));}
  return json({count,snapshot,signatures:rows.results,next:rows.results.length===500?rows.results[499].id:null,archive,sitekey:env.LETTER_TURNSTILE_SITEKEY||"",ready:!!env.LETTER_TURNSTILE_SECRET&&!!env.LETTER_TURNSTILE_SITEKEY});
 }catch{return json({error:"Unable to load the letter"},503);}
}
export async function onRequestPost({request,env,waitUntil}){
 if(!env.LETTER_DB||!env.LETTER_TURNSTILE_SECRET)return json({error:"Signing service unavailable"},503);
 const url=new URL(request.url);
 const forwardedHost=request.headers.get("X-POPC-Public-Host");
 const isAllowedPublicHost=(host)=>host==="popc-8rk.pages.dev"
  ||host==="peopleoverpower.pages.dev"
  ||/^[a-f0-9]{8}\.peopleoverpower\.pages\.dev$/.test(host)
  ||/^[a-f0-9]{8}\.popc-8rk\.pages\.dev$/.test(host);
 const publicHost=forwardedHost&&isAllowedPublicHost(forwardedHost)?forwardedHost:url.hostname;
 const publicOrigin=publicHost===url.hostname?url.origin:`https://${publicHost}`;
 if(request.headers.get("Origin")!==publicOrigin)return json({error:"Invalid request origin"},403);
 if(!request.headers.get("Content-Type")?.startsWith("application/json"))return json({error:"Invalid request"},415);
 if(Number(request.headers.get("Content-Length"))>6000)return json({error:"Request too large"},413);
 try{
  const raw=await request.text();if(raw.length>6000)return json({error:"Request too large"},413);
  let body;try{body=JSON.parse(raw);}catch{return json({error:"Invalid request"},400);}
  const s=validateSignature(body);if(!s)return json({error:"Please provide your full name, city and five-digit ZIP code."},400);
  const verify=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret:env.LETTER_TURNSTILE_SECRET,response:s.token}),signal:AbortSignal.timeout(10000)});
  if(!verify.ok)return json({error:"Verification temporarily unavailable."},503);
  const challenge=await verify.json();
  if(!challenge.success||challenge.hostname!==publicHost||challenge.action!=="sign_letter")return json({error:"Please complete the security verification again."},400);
  const key=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode([s.full_name.toLowerCase(),s.city.toLowerCase(),s.zip].join("\u0000")))),b=>b.toString(16).padStart(2,"0")).join("");
  const db=env.LETTER_DB;
  const result=await db.prepare("INSERT OR IGNORE INTO signatures(full_name,city,state,zip,identity_key,signed_at,consent_version,email) VALUES(?,?,?,?,?,?,?,?)").bind(s.full_name,s.city,"",s.zip,key,new Date().toISOString(),VERSION,"").run();
  if(!result.meta.changes)return json({error:"A signature with this name, city and ZIP code has already been recorded."},409);
  const geoWork=ensureZipGeo(db,s.zip);
  if(typeof waitUntil==="function")waitUntil(geoWork);else await geoWork;
  return json({ok:true},201);
 }catch{return json({error:"Your signature could not be saved. Please try again."},503);}
}