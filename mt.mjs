import fs from 'node:fs/promises';
import {fork} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
const catalog=JSON.parse(await fs.readFile(new URL('./registry.json',import.meta.url),'utf8'));
const cache=await fs.mkdtemp(join(tmpdir(),'eb-translation-'));
const root='https://cdn.jsdelivr.net/npm/';
// TinyLD (MIT) and Mozilla Bergamot (MPL-2.0), pinned public releases.
// Only static dependencies are downloaded. Neither texts nor user identifiers are sent.
const assets={
 'detect.mjs':[root+'tinyld@1.3.4/dist/tinyld.normal.node.mjs','267f9431c86ce0cc5481b528365eec166c7f32b5188de5da57114da461827270'],
 'lib.cjs':['https://raw.githubusercontent.com/mozilla-firefox/firefox/48d55cf7ec80093903e2ef7f58b61a84a22ef716/toolkit/components/translations/bergamot-translator/bergamot-translator.js','faff1ef6285b0d26f01787776fd49299dfb756ecb9688aa990c250e66797b47d'],
 'moz.wasm':['https://firefox-settings-attachments.cdn.mozilla.net/main-workspace/translations-wasm-v2/a76f9efe-b185-4a7f-9c3b-5f5d216d12e6.zst','f38ef807636a7c994afedaab7ff8ffe0d590d21897f05139f747b80fd7bbe926']
};
const files=new Map();
async function ensure(list){
 const needed=list.filter(([id])=>!files.has(id));
 if(!needed.length)return;
 await new Promise((ok,fail)=>{
   const child=fork(new URL('./translation-assets.mjs',import.meta.url),[],{env:{},execArgv:[],stdio:['ignore','ignore','ignore','ipc'],windowsHide:true});
   const timer=setTimeout(()=>child.kill('SIGKILL'),75000);
   child.once('error',()=>{clearTimeout(timer);fail(Error('asset'))});
   child.once('close',code=>{clearTimeout(timer);if(code===0)ok();else fail(Error('asset'))});
   child.send({cache,assets:needed});
 });
 for(const [id] of needed)files.set(id,join(cache,id))
}
async function phase(from,to,strings){
 const parts=catalog[from+to];if(!parts)throw Error('pair');
 const data={};
 await ensure(Object.values(parts).map(v=>[v.expectedSha256Hash,v.name,v.expectedSha256Hash]));
 for(const [k,v] of Object.entries(parts))data[k]=files.get(v.expectedSha256Hash);
 const ceiling=from==='zh'||to==='zh'?154:236;
 if(process.memoryUsage.rss()>ceiling*1024*1024)throw Error('capacity');
 return new Promise((ok,fail)=>{
   const child=fork(new URL('./translation-worker.mjs',import.meta.url),[],{env:{},execArgv:[],stdio:['ignore','ignore','ignore','ipc'],windowsHide:true});
   const timer=setTimeout(()=>child.kill('SIGKILL'),65000);
   let result;
   child.once('message',answer=>{result=answer});
   child.once('error',()=>{child.kill();clearTimeout(timer);fail(Error('worker'))});
   child.once('close',code=>{
     clearTimeout(timer);
     if(code===0&&Array.isArray(result)&&result.length===strings.length)ok(result);
     else fail(Error('translation'))
   });
   child.send({from,to,data,strings,lib:join(cache,'lib.cjs'),wasm:join(cache,'moz.wasm')});
 });
}
export async function prepare(){
 await ensure(Object.entries(assets).map(([k,v])=>[k,...v]));
 return import(pathToFileURL(join(cache,'detect.mjs')).href);
}
export async function convert(from,to,texts){
 if(from===to)return texts;
 await prepare();
 if(from==='en'||to==='en')return phase(from,to,texts);
 return phase('en',to,await phase(from,'en',texts))
}

export const languages=['fr','en','es','it','pt','de','ru','ar','zh'];
const words={
 fr:'bonjour bonsoir salut merci bienvenue maison appartement chambres plage piscine votre arrivée séjour voyageurs personnes disponible pour deux avec une dans les vous est près location gîte nuit',
 en:'hello hi welcome thanks thank please house apartment bedroom beach pool guests arrival available check checkin booking price for with the and is near your stay',
 es:'hola gracias buenos días noches playa habitaciones llegada viajeros anfitrión alojamiento reserva precio para los las está cerca piscina',
 pt:'olá obrigado obrigada bom dia praia quartos chegada hóspedes reserva preço com uma os as está perto pessoas disponível',
 it:'ciao buongiorno grazie benvenuti camere arrivo ospiti prenotazione prezzo con gli della casa spiaggia vicino per disponibile grazie',
 de:'hallo danke guten willkommen haus wohnung strand zimmer anreise gäste danke der das für mit und ist am verfügbar'
};
function identify(text,detect){
 if(/\p{Script=Han}/u.test(text))return 'zh';
 if(/\p{Script=Arabic}/u.test(text))return 'ar';
 if(/\p{Script=Cyrillic}/u.test(text))return 'ru';
 const tokens=text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
 if(!tokens.length)return '';
 const scored=Object.entries(words).map(([k,list])=>[k,tokens.reduce((s,t)=>s+Number(list.split(' ').includes(t)),0)]).sort((a,b)=>b[1]-a[1]);
 if(scored[0][1]>scored[1][1])return scored[0][0];
 return detect(text,{only:Object.keys(words)})||'';
}
const publicResults=new Map();
async function translateBatch(rows,to,isPublic){
 const {detect}=await prepare();
 const groups=new Map(),output=[];
 for(const {id,values} of rows){
  const key=isPublic&&createHash('sha256').update(JSON.stringify([id,values,to])).digest('hex');
  if(key&&publicResults.has(key)){output.push(publicResults.get(key));continue}
  const source=identify(values.join(' '),detect);
  const item={id,source,values:[]};output.push(item);
  if(!source||source===to)continue;
  if(!groups.has(source))groups.set(source,[]);
  groups.get(source).push({item,key,values});
 }
 for(const [from,group] of groups){
  try{
   const result=await convert(from,to,group.flatMap(r=>r.values));
   for(const {item,key,values} of group){
    item.values=result.splice(0,values.length);
    if(key){
     if(publicResults.size>=160)publicResults.delete(publicResults.keys().next().value);
     publicResults.set(key,item)
    }
   }
  }catch{for(const r of group)r.item.unavailable=true}
 }
 return output;
}
let tail=Promise.resolve(),waiting=0;
export function translateRows(rows,to,isPublic){
 if(!rows.length)return Promise.resolve([]);
 if(waiting>=8)return Promise.reject(Error('busy'));
 waiting++;
 const pending=tail.then(()=>translateBatch(rows,to,isPublic));
 tail=pending.then(()=>{},()=>{}).finally(()=>{waiting--});
 return pending;
}
