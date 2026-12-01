export const CHANGE_ORG_ROSTER_VERSION="20261201-clean1";
export const CHANGE_ORG_ROSTER_FILES=[
 ...Array.from({length:6},(_,i)=>`/data/signatures/change-org-signature-roster-2026-11-30-${String(i+1).padStart(2,"0")}.tsv`),
 ...Array.from({length:19},(_,i)=>`/data/signatures/change-org-signature-roster-2026-12-01-${String(i+1).padStart(2,"0")}.tsv`)
];

const clean=v=>String(v??"").normalize("NFC").trim().replace(/\s+/g," ");

export function signatureKey(signature){
 const fullName=clean(signature?.full_name).toLocaleLowerCase("en-US");
 const city=clean(signature?.city).toLocaleLowerCase("en-US");
 const zip=clean(signature?.zip);
 if(!fullName||!city||!/^\d{5}$/.test(zip))throw new TypeError("Invalid signature");
 return [fullName,city,zip].join("\u0000");
}

export function parseRosterTsv(text){
 const rows=[];
 for(const rawLine of String(text??"").split(/\r?\n/)){
  if(!rawLine)continue;
  const parts=rawLine.split("\t");
  if(parts.length!==3)throw new TypeError("Invalid imported signature row");
  const full_name=clean(parts[0]),city=clean(parts[1]),zip=clean(parts[2]);
  signatureKey({full_name,city,zip});
  rows.push({full_name,city,zip});
 }
 return rows;
}

export function mergeSignatures(...groups){
 const merged=[],seen=new Set();
 for(const group of groups){
  for(const signature of group||[]){
   const normalized={full_name:clean(signature?.full_name),city:clean(signature?.city),zip:clean(signature?.zip)};
   const key=signatureKey(normalized);
   if(seen.has(key))continue;
   seen.add(key);merged.push(normalized);
  }
 }
 return merged;
}

export async function loadChangeOrgRoster(fetcher=fetch){
 const responses=await Promise.all(CHANGE_ORG_ROSTER_FILES.map(path=>fetcher(`${path}?v=${CHANGE_ORG_ROSTER_VERSION}`,{cache:"force-cache"})));
 const chunks=await Promise.all(responses.map(async(response,index)=>{
  if(!response?.ok)throw new Error(`Unable to load imported signature roster chunk ${index+1}`);
  return parseRosterTsv(await response.text());
 }));
 return chunks.flat();
}
