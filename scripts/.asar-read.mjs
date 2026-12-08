import fs from 'fs';
const P='D:/Program Files/DeepSeekHarness/resources/app.asar';
function header(){
  const fd=fs.openSync(P,'r');
  const b=Buffer.alloc(16); fs.readSync(fd,b,0,16,0);
  const jsonSize=b.readUInt32LE(12);
  const json=Buffer.alloc(jsonSize); fs.readSync(fd,json,0,jsonSize,16);
  fs.closeSync(fd);
  return { h:JSON.parse(json.toString()), base:16+jsonSize };
}
export function readAsar(inner){
  const {h,base}=header();
  const parts=inner.split('/').filter(Boolean);
  let node=h;
  for(const part of parts){
    if(!node.files||!node.files[part]) throw new Error('not found: '+inner+' at '+part);
    node=node.files[part];
  }
  if(node.files) throw new Error('is dir: '+inner);
  if(node.unpacked) return fs.readFileSync(P.replace(/app\.asar$/,'app.asar.unpacked/')+inner);
  const fd=fs.openSync(P,'r');
  const data=Buffer.alloc(node.size);
  fs.readSync(fd,data,0,node.size,base+Number(node.offset));
  fs.closeSync(fd);
  return data;
}
export function listAsar(prefix=''){
  const {h}=header();
  let node=h;
  for(const part of prefix.split('/').filter(Boolean)){
    if(!node.files||!node.files[part]) throw new Error('not found: '+prefix+' at '+part);
    node=node.files[part];
  }
  const out=[];
  function walk(n,path){ for(const [k,v] of Object.entries(n.files||{})){ const name=path?path+'/'+k:k; if(v.files) walk(v,name); else out.push({name:prefix?prefix+'/'+name:name,rel:name,size:v.size,unpacked:v.unpacked}); } }
  walk(node,'');
  return out;
}
if(process.argv[1]&&process.argv[1].endsWith('asar-read.mjs')){
  const inner=process.argv[2];
  process.stdout.write(readAsar(inner));
}
