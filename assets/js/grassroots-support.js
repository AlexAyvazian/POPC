import {loadChangeOrgRoster} from "./open-letter-roster.js?v=20261201-clean1";
import {
  loadSignatureGeo,
  enrichImportedSignatures,
  mergeGeoSignatures,
  aggregateSignatureLocations
} from "./grassroots-signature-data.js?v=20261201-clean1";

const byId=id=>document.getElementById(id);
const topology=window.US_ATLAS,colors=window.GEO_COLORS,d3=window.d3,topojson=window.topojson;
const stateByAbbr=Object.fromEntries((window.GEO_STATES||[]).map(s=>[s.abbr,s]));
const states=topojson.feature(topology,topology.objects.states).features;
const path=d3.geoPath();
const projection=d3.geoAlbersUsa().scale(1300).translate([487.5,305]);
const fmt=new Intl.NumberFormat("en-US");
let loading=false,lastPayload=null,staticPromise=null;

function drawBase(svg){
 const sel=d3.select(svg);sel.selectAll("*").remove();
 sel.append("g").selectAll("path").data(states).join("path")
  .attr("class","grassroots-state")
  .attr("d",path)
  .attr("stroke",d=>colors.state(String(d.id).padStart(2,"0")).fill);
}
function projected(row){
 const p=projection([Number(row.lon),Number(row.lat)]);
 return p&&p.every(Number.isFinite)?p:null;
}
function tooltipFor(id){
 const node=byId(id);
 return {
  show(ev,row){node.hidden=false;node.textContent=row.city+", "+row.state+" — "+fmt.format(row.count)+" signature"+(row.count===1?"":"s");const box=ev.currentTarget.ownerSVGElement.getBoundingClientRect();node.style.left=(ev.clientX-box.left)+"px";node.style.top=(ev.clientY-box.top)+"px";},
  move(ev){const box=ev.currentTarget.ownerSVGElement.getBoundingClientRect();node.style.left=(ev.clientX-box.left)+"px";node.style.top=(ev.clientY-box.top)+"px";},
  hide(){node.hidden=true;}
 };
}
function renderCities(rows){
 const svg=byId("signature-cities-map"),tip=tooltipFor("cities-tooltip");drawBase(svg);
 const points=rows.map(row=>({row,p:projected(row)})).filter(x=>x.p);
 d3.select(svg).append("g").selectAll("circle").data(points).join("circle")
  .attr("class","grassroots-dot")
  .attr("cx",d=>d.p[0]).attr("cy",d=>d.p[1]).attr("r",4)
  .attr("fill",d=>colors.state(stateByAbbr[d.row.state]?.fips||"00").fill)
  .attr("fill-opacity",.88)
  .style("filter",d=>`drop-shadow(0 0 3px ${colors.state(stateByAbbr[d.row.state]?.fips||"00").fill})`)
  .on("mouseenter",(ev,d)=>tip.show(ev,d.row)).on("mousemove",ev=>tip.move(ev)).on("mouseleave",()=>tip.hide());
}
function renderIntensity(rows){
 const svg=byId("signature-intensity-map"),tip=tooltipFor("intensity-tooltip");drawBase(svg);
 const points=rows.map(row=>({row,p:projected(row)})).filter(x=>x.p);
 const max=Math.max(1,...points.map(x=>x.row.count));
 const radius=d3.scaleSqrt().domain([1,max]).range([4,max===1?4:34]);
 d3.select(svg).append("g").selectAll("circle").data(points).join("circle")
  .attr("class","grassroots-intensity")
  .attr("cx",d=>d.p[0]).attr("cy",d=>d.p[1]).attr("r",d=>radius(d.row.count))
  .attr("stroke",d=>colors.state(stateByAbbr[d.row.state]?.fips||"00").fill)
  .attr("stroke-opacity",.86)
  .on("mouseenter",(ev,d)=>tip.show(ev,d.row)).on("mousemove",ev=>tip.move(ev)).on("mouseleave",()=>tip.hide());
}
function apply(payload){
 lastPayload=payload;
 const rows=Array.isArray(payload.locations)?payload.locations:[];
 const count=Number(payload.count)||0,cityCount=Number(payload.cityCount)||0,mapped=Number(payload.mappedCount)||0;
 byId("grassroots-signature-count").textContent=fmt.format(count);
 byId("grassroots-city-count").textContent=fmt.format(cityCount);
 byId("signature-cities-status").textContent=cityCount?fmt.format(cityCount)+" signature cit"+(cityCount===1?"y":"ies"):"0 signature cities";
 byId("signature-intensity-status").textContent=mapped?fmt.format(mapped)+" signature"+(mapped===1?"":"s")+" mapped":"0 signatures mapped";
 renderCities(rows);renderIntensity(rows);
}
async function getPage(query=""){
 const r=await fetch("/api/letter"+query,{cache:"no-store"});
 if(!r.ok)throw Error("Unable to load live signatures");
 return r.json();
}
async function loadLiveSignatures(){
 const first=await getPage();
 const all=[...(Array.isArray(first.signatures)?first.signatures:[])];
 let cursor=first.next;
 while(cursor!==null&&cursor!==undefined){
  const page=await getPage("?after="+encodeURIComponent(cursor)+"&snapshot="+encodeURIComponent(first.snapshot));
  all.push(...(Array.isArray(page.signatures)?page.signatures:[]));
  cursor=page.next;
 }
 return all;
}
async function loadImportedSignatures(){
 if(!staticPromise){
  staticPromise=Promise.all([loadChangeOrgRoster(),loadSignatureGeo()])
   .then(([roster,geo])=>enrichImportedSignatures(roster,geo))
   .catch(error=>{staticPromise=null;throw error;});
 }
 return staticPromise;
}
async function fallbackLiveGeo(){
 const r=await fetch("/api/letter?view=geo",{cache:"no-store"});
 if(!r.ok)throw Error("geo unavailable");
 return r.json();
}
async function refresh(){
 if(loading)return;loading=true;
 try{
  const imported=await loadImportedSignatures();
  let live=[],liveUnavailable=false;
  try{live=await loadLiveSignatures();}catch{liveUnavailable=true;}
  const merged=mergeGeoSignatures(imported,live);
  apply(aggregateSignatureLocations(merged));
  byId("grassroots-updated").textContent=liveUnavailable
   ?"Imported Change.org roster shown; live POPC additions are temporarily unavailable."
   :"Roster and live signatures updated "+new Date().toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});
 }catch{
  try{
   apply(await fallbackLiveGeo());
   byId("grassroots-updated").textContent="Imported roster temporarily unavailable; showing live POPC signatures.";
  }catch{
   if(!lastPayload)apply({count:0,cityCount:0,mappedCount:0,locations:[]});
   byId("grassroots-updated").textContent="Signature data is temporarily unavailable; the maps will retry automatically.";
  }
 }finally{loading=false;}
}
drawBase(byId("signature-cities-map"));drawBase(byId("signature-intensity-map"));
refresh();
setInterval(refresh,15000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")refresh();});
window.addEventListener("focus",refresh);
