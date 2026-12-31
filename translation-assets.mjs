import {createHash,randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {createWriteStream,createReadStream} from 'node:fs';
import fs from 'node:fs/promises';
import {createZstdDecompress} from 'node:zlib';
const {cache,assets}=await new Promise(ok=>process.once('message',ok));
async function download(id,url,expected){
 const filename=join(cache,id),tmp=filename+randomUUID();
 try{
  const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(60000)});
  if(!res.ok)throw Error('asset');
  await pipeline(res.body,...(id==="moz.wasm"?[createZstdDecompress()]:[]),createWriteStream(tmp,{flags:'wx',mode:0o600}));
  const h=createHash('sha256');for await(const part of createReadStream(tmp))h.update(part);
  if(h.digest('hex')!==expected)throw Error('integrity');
  if(id==='lib.cjs')await fs.appendFile(tmp,'\nexports.loadBergamot=loadBergamot;\n');
  await fs.rename(tmp,filename);
  return filename;
 }finally{await fs.rm(tmp,{force:true})}
}

await Promise.all(assets.map(args=>download(...args)));
process.exit(0);
