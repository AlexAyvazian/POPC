import {signatureKey} from "./open-letter-roster.js?v=20261201-clean1";

export const CHANGE_ORG_GEO_FILE="/data/signatures/change-org-signature-geo-2026-12-01.tsv";
export const CHANGE_ORG_GEO_VERSION="20261201-clean1";

const clean=v=>String(v??"").normalize("NFC").trim().replace(/\s+/g," ");
const coord=v=>(v===null||v===undefined||v==="")?null:(Number.isFinite(Number(v))?Number(v):null);

export function parseSignatureGeoTsv(text){
 const rows=new Map();
 for(const rawLine of String(text??"").split(/\r?\n/)){
  if(!rawLine)continue;
  const parts=rawLine.split("\t");
  if(parts.length!==4)throw new TypeError("Invalid signature geography row");
  const zip=clean(parts[0]),state=clean(parts[1]).toUpperCase();
  if(!/^\d{5}$/.test(zip)||!/^[A-Z]{2}$/.test(state))throw new TypeError("Invalid signature geography row");
  const lat=parts[2]===""?null:Number(parts[2]),lon=parts[3]===""?null:Number(parts[3]);
  if((lat!==null&&!Number.isFinite(lat))||(lon!==null&&!Number.isFinite(lon)))throw new TypeError("Invalid signature coordinates");
  rows.set(zip,{state,lat,lon});
 }
 return rows;
}

export function enrichImportedSignatures(signatures,geoByZip){
 return (signatures||[]).map(signature=>{
  const geo=geoByZip?.get?.(clean(signature?.zip))||{};
  return {
   full_name:clean(signature?.full_name),
   city:clean(signature?.city),
   zip:clean(signature?.zip),
   state:clean(geo.state).toUpperCase()||null,
   lat:coord(geo.lat),
   lon:coord(geo.lon)
  };
 });
}

function normalizedGeoSignature(signature){
 const normalized={
  full_name:clean(signature?.full_name),
  city:clean(signature?.city),
  zip:clean(signature?.zip),
  state:clean(signature?.state).toUpperCase()||null,
  lat:coord(signature?.lat),
  lon:coord(signature?.lon)
 };
 signatureKey(normalized);
 if(normalized.state&&!/^[A-Z]{2}$/.test(normalized.state))normalized.state=null;
 return normalized;
}

export function mergeGeoSignatures(...groups){
 const merged=[],byKey=new Map();
 for(const group of groups){
  for(const signature of group||[]){
   const normalized=normalizedGeoSignature(signature),key=signatureKey(normalized);
   const existing=byKey.get(key);
   if(existing){
    if((existing.lat===null||existing.lon===null)&&normalized.lat!==null&&normalized.lon!==null){
     existing.lat=normalized.lat;existing.lon=normalized.lon;
    }
    if(!existing.state&&normalized.state)existing.state=normalized.state;
    continue;
   }
   byKey.set(key,normalized);merged.push(normalized);
  }
 }
 return merged;
}

export function aggregateSignatureLocations(signatures){
 const groups=new Map();
 for(const signature of signatures||[]){
  const city=clean(signature?.city),state=clean(signature?.state).toUpperCase();
  if(!city||!/^[A-Z]{2}$/.test(state))continue;
  const key=city.toLocaleLowerCase("en-US")+"\u0000"+state;
  let group=groups.get(key);
  if(!group){group={city,state,count:0,latSum:0,lonSum:0,coordinateCount:0};groups.set(key,group);}
  group.count++;
  const lat=coord(signature?.lat),lon=coord(signature?.lon);
  if(lat!==null&&lon!==null){
   group.latSum+=lat;group.lonSum+=lon;group.coordinateCount++;
  }
 }
 const locations=[];let mappedCount=0;
 for(const group of groups.values()){
  if(!group.coordinateCount)continue;
  mappedCount+=group.count;
  locations.push({
   city:group.city,state:group.state,
   lat:group.latSum/group.coordinateCount,
   lon:group.lonSum/group.coordinateCount,
   count:group.count
  });
 }
 locations.sort((a,b)=>b.count-a.count||a.city.localeCompare(b.city));
 return {count:(signatures||[]).length,cityCount:groups.size,mappedCount,locations};
}

export async function loadSignatureGeo(fetcher=fetch){
 const response=await fetcher(`${CHANGE_ORG_GEO_FILE}?v=${CHANGE_ORG_GEO_VERSION}`,{cache:"force-cache"});
 if(!response?.ok)throw new Error("Unable to load imported signature geography");
 return parseSignatureGeoTsv(await response.text());
}
