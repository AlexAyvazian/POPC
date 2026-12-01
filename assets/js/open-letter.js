import {signatureSlot,requiredPageCount} from "./open-letter-layout.js";
import {loadChangeOrgRoster,mergeSignatures} from "./open-letter-roster.js?v=20261201-clean1";

const byId=id=>document.getElementById(id);
const form=byId("letter-form"),button=byId("letter-submit"),status=byId("letter-status");
const docs={
 jeffries:{
  originalUrl:"/documents/letters/POPC%20-%20OPEN%20LETTER.pdf",
  frame:byId("jeffries-document"),download:byId("jeffries-download"),status:byId("jeffries-document-status"),objectUrl:null
 },
 schumer:{
  originalUrl:"/documents/letters/POPC%20-%20OPEN%20LETTER%20-%20CHUCK%20SCHUMER.pdf",
  frame:byId("schumer-document"),download:byId("schumer-download"),status:byId("schumer-document-status"),objectUrl:null
 }
};
let token="",widget=null,ready=false,busy=false,generation=0,sitekey="";
const tell=(node,msg,error=false)=>{node.textContent=msg;node.dataset.error=String(error)};
function sync(){button.disabled=!(ready&&token&&!busy);}
async function getPage(query=""){const r=await fetch("/api/letter"+query,{cache:"no-store"});if(!r.ok)throw Error("Unable to load");return r.json();}
async function buildPDF(templateUrl,signatures){
 if(!signatures.length)return null;
 const {PDFDocument,StandardFonts,rgb}=await import("https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm");
 const bytes=await fetch(templateUrl).then(r=>{if(!r.ok)throw Error("PDF unavailable");return r.arrayBuffer()});
 const pdf=await PDFDocument.load(bytes),template=await PDFDocument.load(bytes);
 const font=await pdf.embedFont(StandardFonts.Helvetica);
 const templateCount=pdf.getPageCount();
 if(templateCount<2)throw Error("Unexpected template page count");
 const neededPages=requiredPageCount(templateCount,signatures.length);
 while(pdf.getPageCount()<neededPages){const [page]=await pdf.copyPages(template,[templateCount-1]);pdf.addPage(page);}
 for(let i=0;i<signatures.length;i++){
  const s=signatures[i],slot=signatureSlot(i),page=pdf.getPage(slot.pageIndex);
  const text=s.full_name+" — "+s.city+", "+s.zip;
  const width=page.getWidth(),height=page.getHeight();
  const outerMargin=39,columnGap=24,usableWidth=Math.max(200,width-(outerMargin*2)-columnGap),columnWidth=usableWidth/2;
  const x=outerMargin+slot.column*(columnWidth+columnGap),y=height-72-25*slot.row,maxWidth=columnWidth;
  try{const textWidth=font.widthOfTextAtSize(text,10.5);page.drawText(text,{x,y,size:Math.min(10.5,maxWidth/textWidth*10.5),font,color:rgb(.12,.12,.12)});}
  catch{
   const c=document.createElement("canvas");c.width=820;c.height=48;const ctx=c.getContext("2d");ctx.font="30px Arial, sans-serif";ctx.fillStyle="#202020";ctx.textBaseline="middle";ctx.fillText(text,0,24,820);
   const png=await pdf.embedPng(c.toDataURL("image/png"));page.drawImage(png,{x,y:y-3,width:maxWidth,height:16});
  }
 }
 return pdf.save();
}
function archiveList(items){
 const root=byId("letter-archive");root.replaceChildren();
 if(!items.length){root.textContent="No delivered letters have been archived yet.";return;}
 const list=document.createElement("ul");list.className="letter-archive-list";
 for(const item of items){const li=document.createElement("li"),a=document.createElement("a");a.href=item.file_path;a.textContent=new Date(item.delivered_at).toLocaleDateString()+" — "+Number(item.signature_count).toLocaleString()+" signatures";li.append(a);list.append(li);}root.append(list);
}
async function renderDocument(key,signatures,count,run){
 const item=docs[key];
 try{
  const bytes=await buildPDF(item.originalUrl,signatures);if(run!==generation)return;
  const old=item.objectUrl;item.objectUrl=bytes?URL.createObjectURL(new Blob([bytes],{type:"application/pdf"})):null;
  const url=item.objectUrl||item.originalUrl;item.frame.src=url+"#toolbar=0";item.download.href=url;
  if(old)URL.revokeObjectURL(old);
  tell(item.status,Number(count).toLocaleString()+" signatures on this letter.");
 }catch{tell(item.status,"The signed PDF could not be generated. The original letter remains available.",true);}
}
async function refresh(){
 const run=++generation,first=await getPage();ready=first.ready;sitekey=first.sitekey;archiveList(first.archive);sync();
 const importedPromise=loadChangeOrgRoster();
 const live=[...first.signatures];let cursor=first.next;
 while(cursor!==null){const p=await getPage("?after="+cursor+"&snapshot="+first.snapshot);live.push(...p.signatures);cursor=p.next;if(run!==generation)return;}
 const imported=await importedPromise;if(run!==generation)return;
 const all=mergeSignatures(imported,live);
 byId("letter-count").textContent=Number(all.length).toLocaleString();
 await renderDocument("jeffries",all,all.length,run);if(run!==generation)return;
 await renderDocument("schumer",all,all.length,run);
}
function installChallenge(){
 if(!ready||!sitekey){tell(status,"Signing is temporarily unavailable.",true);return;}
 const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";script.async=true;
 script.onload=()=>{widget=window.turnstile.render("#letter-challenge",{sitekey,action:"sign_letter",callback:value=>{token=value;sync();},"expired-callback":()=>{token="";sync();},"error-callback":()=>{token="";sync();tell(status,"Security verification unavailable. Please refresh.",true);}});tell(status,"");};
 script.onerror=()=>tell(status,"Security verification unavailable. Please refresh.",true);
 document.head.append(script);
}
form.addEventListener("submit",async e=>{
 e.preventDefault();if(busy||!token||!form.reportValidity())return;busy=true;sync();
 const data=new FormData(form);tell(status,"Saving your signature to both letters…");
 try{
  const r=await fetch("/api/letter",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({full_name:data.get("full_name"),city:data.get("city"),zip:data.get("zip"),token})});
  const body=await r.json();if(!r.ok){tell(status,body.error||"Your signature could not be saved.",true);return;}
  form.reset();tell(status,"Your signature has been added to both letters.");
  try{await refresh();}catch{for(const item of Object.values(docs))tell(item.status,"Signature saved; refresh the page to update the signed document.",true);}
 }catch{tell(status,"Unable to confirm the submission. Please try again.",true);}
 finally{busy=false;token="";if(widget!==null)window.turnstile.reset(widget);sync();}
});
refresh().then(installChallenge).catch(()=>{tell(status,"Signing service temporarily unavailable.",true);for(const item of Object.values(docs))tell(item.status,"The original letter is available; live signatures could not be loaded.",true);byId("letter-archive").textContent="Archive unavailable.";});