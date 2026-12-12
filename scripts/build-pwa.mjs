import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
const out="dist";
const rgb = hex => [parseInt(hex.slice(0,2),16),parseInt(hex.slice(2,4),16),parseInt(hex.slice(4,6),16)];
const bg=rgb("0D0D0D"),dark=rgb("16120D"),gold=rgb("C9A24E"),light=rgb("E3BF82"),brass=rgb("9F7841"),red=rgb("7B1E28"),rim=rgb("79562D");
function sample(x,y){
  const r=Math.hypot(x,y),angle=Math.atan2(y,x),a=((angle/(Math.PI*2))%1+1)%1;
  const ray=Math.round(a*32),rayDistance=Math.abs(a*32-ray)*Math.PI*2*r/32;
  if(r>64&&r<(ray%2?79:86)&&rayDistance<.55)return brass;
  if(r>63.4)return bg;
  if(r>62.4)return light;
  if(r>60)return gold;
  if(r>52){
    const tickDist=Math.abs(a*80-Math.round(a*80))*Math.PI*2*r/80;
    return r>=53&&r<=58&&tickDist<.8?gold:dark;
  }
  if(r>50)return rim;
  if(Math.abs(r-47)<.55)return red;
  const ax=Math.abs(x),ay=Math.abs(y);
  // Stamped geometric lens inside a closed coin; not the everyday Sovereign sigil.
  const eye=ax<=34 && ay<=(ax<=16? 20-ax*.25 : (34-ax)*16/18);
  if(r<5)return gold;
  if(r<10)return dark;
  if(r<15)return gold;
  if(eye)return dark;
  return gold;
}
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([len,name,data,crc]);}
function png(size){
  const raw=Buffer.alloc(size*(size*3+1)),stride=size*3+1;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const sums=[0,0,0];
    for(const dy of [.25,.75])for(const dx of [.25,.75]){
      const c=sample((x+dx)*220/size-110,(y+dy)*220/size-110);
      for(let j=0;j<3;j++)sums[j]+=c[j];
    }
    const off=y*stride+1+x*3;for(let j=0;j<3;j++)raw[off+j]=Math.round(sums[j]/4);
  }
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ihdr),chunk("IDAT",deflateSync(raw)),chunk("IEND",Buffer.alloc(0))]);
}
await Promise.all([[192,"icon-192.png"],[512,"icon-512.png"],[180,"apple-touch-icon.png"]].map(([size,name])=>writeFile(join(out,name),png(size))));
async function walk(dir){const entries=await readdir(dir,{withFileTypes:true});const result=[];for(const entry of entries){const p=join(dir,entry.name);if(entry.isDirectory())result.push(...await walk(p));else result.push(p);}return result;}
const paths=(await walk(out)).filter(p=>relative(out,p)!=="sw.js").sort();
const files=paths.map(p=>"/"+relative(out,p).replaceAll("\\","/"));
const hash=createHash("sha256");
for(const p of paths){hash.update(p);hash.update(await readFile(p));}
const template=await readFile("scripts/sw-template.js","utf8");hash.update(template);
const cache="the-deuce-shell-"+hash.digest("hex").slice(0,16);
const code=template.replace("__CACHE_NAME__",JSON.stringify(cache)).replace("__FILES__",JSON.stringify(files));
if(!files.includes("/index.html")||!files.includes("/manifest.webmanifest")||!files.some(f=>f.startsWith("/assets/")&&f.endsWith(".js")))throw Error("Missing app-shell assets");
await writeFile(join(out,"sw.js"),code);
console.log("PWA built:",cache,files.length,"precache assets");
