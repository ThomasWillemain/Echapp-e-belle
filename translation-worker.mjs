const workerData=await new Promise(ok=>process.once('message',ok));
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const {data,from,to,strings,lib,wasm}=workerData;
const {loadBergamot}=await import(pathToFileURL(lib).href);
const M=await new Promise((ok,reject)=>{let b=loadBergamot({INITIAL_MEMORY:41943040,wasmBinary:fs.readFileSync(wasm),print(){},printErr(){},onAbort(){reject(Error())},onRuntimeInitialized(){queueMicrotask(()=>ok(b))}})});
function read(p,a){
 const size=fs.statSync(p).size,mem=new M.AlignedMemory(size,a),fd=fs.openSync(p,'r');
 try{if(fs.readSync(fd,mem.getByteArrayView(),0,size,0)!==size)throw Error()}finally{fs.closeSync(fd)}
 return mem
}
const model=read(data.model,256),lex=read(data.lex,64),voc=new M.AlignedMemoryList();
for(const f of data.vocab?[data.vocab]:[data.srcvocab,data.trgvocab])voc.push_back(read(f,64));
const conf='beam-size: 1\nnormalize: 1.0\nword-penalty: 0\nmax-length-break: 64\nmini-batch-words: 128\nworkspace: 16\nmax-length-factor: 2.0\nskip-cost: true\ncpu-threads: 0\nquiet: true\nquiet-translation: true\ngemm-precision: int8shiftAlphaAll\nalignment: soft\n';
const lang=new M.TranslationModel(from,to,conf,model,lex,voc,null);
const service=new M.BlockingService({cacheSize:0});
function translate(chunk){
 const input=new M.VectorString(),opt=new M.VectorResponseOptions();
 input.push_back(chunk);opt.push_back({html:false,alignment:false,qualityScores:false});
 const result=service.translate(lang,input,opt);
 const text=result.get(0).getTranslatedText().trim();
 result.delete();input.delete();opt.delete();
 if(!text)throw Error();
 return text;
}
process.send(strings.map(s=>(s.match(/[^.!?。！？\n]{1,360}[.!?。！？]*|[.!?。！？]+|\n+/gu)||[s]).map(part=>/\p{L}/u.test(part)?translate(part.trim()):part).join(' ')),()=>process.exit(0));