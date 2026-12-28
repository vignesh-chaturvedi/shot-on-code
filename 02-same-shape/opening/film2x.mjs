// node film2x.mjs first last out.raw : draws film frames at twice the size, so they stay sharp while the camera falls into them
import {createRequire} from 'module';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const here=path.dirname(fileURLToPath(import.meta.url)),SS=path.join(here,'..'),{chromium}=createRequire(path.join(SS,'render.mjs'))('playwright-core');
const [a,z,out]=process.argv.slice(2),sc=2,W=1080*sc,H=1920*sc,src=path.join(SS,'src'),dat=path.join(SS,'plates');let parts=new Map();
const srv=http.createServer((q,r)=>{if(q.method==='POST'){const c=[];q.on('data',d=>c.push(d));q.on('end',()=>{parts.set(+new URL(q.url,'http://x').searchParams.get('o'),Buffer.concat(c));r.end('ok')});return}
  const u=q.url.split('?')[0],isD=u.startsWith('/data/'),base=isD?dat:src,f=path.join(base,u==='/'?'index.html':path.normalize(isD?u.slice(5):u));if(!f.startsWith(base)||!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream');fs.createReadStream(f).pipe(r)}).listen(0,'127.0.0.1');
await new Promise(r=>srv.once('listening',r));
const b=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-watchdog']});
const p=await b.newPage();p.on('pageerror',e=>console.log('[err]',e.message.slice(0,500)));await p.goto(`http://127.0.0.1:${srv.address().port}/`);await p.waitForFunction('window.boot',null,{timeout:6000});await p.evaluate(([w,h])=>window.boot(w,h,1),[W,H]);
const fd=fs.openSync(out,'w');
for(let n=+a;n<=+z;n++){parts=new Map();const len=await p.evaluate(async t=>{const x=await window.film.frame(t,30),u=x instanceof Blob?new Uint8Array(await x.arrayBuffer()):new Uint8Array(x.buffer||x,x.byteOffset||0,x.byteLength),S=3<<20;for(let o=0;o<u.length;o+=S)for(let k=0;;k++){try{await fetch('/f?o='+o,{method:'POST',body:u.slice(o,o+S)});break}catch(e){if(k>40)throw e;await new Promise(r=>setTimeout(r,120))}}return u.length},n/30);
  const all=Buffer.concat([...parts.keys()].sort((x,y)=>x-y).map(k=>parts.get(k)));if(all.length!==len||len!==W*H*4)throw new Error('size '+all.length);const o=Buffer.allocUnsafe(W*H*3);for(let y=0;y<H;y++){let s=(H-1-y)*W*4,d=y*W*3;for(let x=0;x<W;x++,s+=4,d+=3){o[d]=all[s];o[d+1]=all[s+1];o[d+2]=all[s+2]}}fs.writeSync(fd,o)}
fs.closeSync(fd);await b.close();srv.close();console.log('frames',a,'to',z,W,H);
