// node render.mjs --out out/film.mp4 [--from 0 --to 22.4 --scale 1 --q 1]     |     --stills 0,1.5,3 --out out/still
// scale: size of the picture. q: how many sub-frames are averaged for motion blur (1 is 18 of them).
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const A=Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map(s=>{const[k,...v]=s.trim().split(' ');return[k,v.join(' ')]}));
const root=path.dirname(fileURLToPath(import.meta.url)),src=path.join(root,'src'),dat=path.join(root,'plates');const sc=+(A.scale||1),W=Math.round(1080*sc/2)*2,H=Math.round(1920*sc/2)*2,fps=+(A.fps||30),q=+(A.q||1);
const stills=A.stills?A.stills.split(',').map(Number):null;const from=+(A.from||0),to=+(A.to||22.4);const times=stills||Array.from({length:Math.round((to-from)*fps)},(_,i)=>from+i/fps);
const vf=['-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-r',String(fps),'-i','-','-vf','vflip'];
const args=stills?['-y','-v','error',...vf,'-start_number','0',`${A.out}_%02d.png`]:['-y','-v','error',...vf.slice(0,-1),'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset',A.preset||'medium','-crf',A.crf||'10','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',A.out];
const ff=spawn('ffmpeg',args,{stdio:['pipe','inherit','inherit']});
const srv=http.createServer((q,r)=>{if(q.method==='POST'){const c=[];q.on('data',d=>c.push(d));q.on('end',()=>{const b=Buffer.concat(c);if(ff.stdin.write(b))r.end('ok');else ff.stdin.once('drain',()=>r.end('ok'))});return}
  const u=q.url.split('?')[0],isD=u.startsWith('/data/'),base=isD?dat:src,f=path.join(base,u==='/'?'index.html':path.normalize(isD?u.slice(5):u));if(!f.startsWith(base)||!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream');fs.createReadStream(f).pipe(r)}).listen(0,'127.0.0.1');
await new Promise(r=>srv.once('listening',r));
const b=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-watchdog']});
const p=await b.newPage();p.on('console',m=>m.text().includes('404')||console.log('[page]',m.text().slice(0,1500)));p.on('pageerror',e=>console.log('[err]',e.message.slice(0,1500)));
let fail=0;try{await p.goto(`http://127.0.0.1:${srv.address().port}/`);await p.waitForFunction('window.boot',null,{timeout:6000});await p.evaluate(([w,h,q])=>window.boot(w,h,q),[W,H,q]);const t0=Date.now();
for(let i=0;i<times.length;i++){const ms=await p.evaluate(([t,f,n])=>window.shoot(t,f,n),[times[i],fps,i]);if(stills||i%30===0)console.log(`t=${times[i].toFixed(2)} ${ms.toFixed(0)}ms  ${(100*(i+1)/times.length).toFixed(0)}%`)}
console.log('done',((Date.now()-t0)/1000).toFixed(1)+'s')}catch(e){fail=1;console.log(String(e).slice(0,2500))}
await b.close();srv.close();ff.stdin.end();await new Promise(r=>ff.on('close',r));process.exit(fail);
