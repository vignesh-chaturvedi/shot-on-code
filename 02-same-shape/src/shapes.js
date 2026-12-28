// The four shapes, each as polylines in units where the circle has radius 1. Same point count, so they can melt into each other.
import {lerp,clamp} from './gl.js';
export const N=176,PI=Math.PI,TAU=2*PI;
export const circle=(a0=-PI/2,k=1)=>Array.from({length:N+1},(_,i)=>{const a=a0+TAU*i/N*k;return[Math.cos(a),Math.sin(a)]});
export const GB=.25;                                                                     // growth of the locked spiral: about 3x per turn
export const spiral=(turns=2.75,a1=0,out=1.62,dir=1,b=GB)=>Array.from({length:N+1},(_,i)=>{const u=1-i/N,a=u*turns*TAU,r=out*Math.exp(-b*a);return[r*Math.cos(a1-dir*a),r*Math.sin(a1-dir*a)]});
export const hexagon=(rot=0,k=1)=>Array.from({length:N+1},(_,i)=>{const s=6*i/N,j=Math.min(5,Math.floor(s)),f=s-j,p=q=>{const a=rot+PI/6+q*PI/3;return[k*Math.cos(a),k*Math.sin(a)]},a=p(j),b=p(j+1);return[lerp(a[0],b[0],f),lerp(a[1],b[1],f)]});
export const vline=(y0=1.9,y1=-1.6)=>Array.from({length:N+1},(_,i)=>[0,lerp(y0,y1,i/N)]);
export const mix=(A,B,k)=>A.map((p,i)=>{const q=typeof k==='function'?k(i/N):k;return[lerp(p[0],B[i][0],q),lerp(p[1],B[i][1],q)]});
// a tree that grows: list of {p:[pts], t0,t1} where t is how far growth has reached (0..1)
export function tree(seed=3,up=1,o={}){const rnd=(s=>()=>{s=Math.imul(s^s>>>15,1|s);s^=s+Math.imul(s^s>>>7,61|s);return((s^s>>>14)>>>0)/4294967296})(seed*7919+1);const out=[];const go=(x,y,a,l,d,t)=>{const n=7,p=[[x,y]];let A=a;for(let i=0;i<n;i++){A+=(rnd()-.5)*.24;x+=Math.cos(A)*l/n;y+=Math.sin(A)*l/n;p.push([x,y])}const t1=t+l*.42;out.push({p,t0:t,t1,d});if(d<(o.depth??5)){const sp=.42+.20*rnd();go(x,y,A-sp*(.8+.5*rnd()),l*(.72+.10*rnd()),d+1,t1);go(x,y,A+sp*(.8+.5*rnd()),l*(.72+.10*rnd()),d+1,t1);if(d<3&&rnd()<.55)go(x,y,A+(rnd()-.5)*.3,l*.66,d+1,t1)}};
  go(0,up>0?1.75:-1.75,up>0?-PI/2:PI/2,o.len??1.05,0,0);const T=Math.max(...out.map(s=>s.t1));out.forEach(s=>{s.t0/=T;s.t1/=T});return out}
export const grown=(tr,g)=>tr.filter(s=>s.t0<g).map(s=>{const k=clamp((g-s.t0)/(s.t1-s.t0));if(k>=1)return s.p;const m=(s.p.length-1)*k,i=Math.floor(m),f=m-i,q=s.p.slice(0,i+1);if(i<s.p.length-1)q.push([lerp(s.p[i][0],s.p[i+1][0],f),lerp(s.p[i][1],s.p[i+1][1],f)]);return q}).filter(p=>p.length>1);
export const part=(P,a,b)=>{const n=P.length-1,x=clamp(a)*n,y=clamp(b)*n;if(y-x<.01)return null;const at=q=>{const i=Math.min(n-1,Math.floor(q)),f=q-i;return[lerp(P[i][0],P[i+1][0],f),lerp(P[i][1],P[i+1][1],f)]};const o=[at(x)];for(let i=Math.floor(x)+1;i<y;i++)o.push(P[i]);o.push(at(y));return o};
export const put=(P,c,s,r=0)=>{const C=Math.cos(r)*s,S=Math.sin(r)*s;return P.map(p=>[c[0]+p[0]*C-p[1]*S,c[1]+p[0]*S+p[1]*C])};
// circle -> spiral as one continuous family: the ring keeps winding inwards while its end swings out
export const wind=(k,b,a1=0)=>{const T=lerp(1,2.75,k),g=b*k,o=lerp(1,1.62,k);return Array.from({length:N+1},(_,i)=>{const a=(1-i/N)*T*TAU,r=o*Math.exp(-g*a);return[r*Math.cos(a1-a),r*Math.sin(a1-a)]})};
// spiral -> straight line by letting its curvature go to zero, the way a rope unrolls
export const unroll=(P,k,x0=0,y0=1.75,len=4.1)=>{const n=P.length-1,L=[],H=[];let p=null;for(let i=n;i>0;i--){const dx=P[i-1][0]-P[i][0],dy=P[i-1][1]-P[i][1];L.push(Math.hypot(dx,dy));let h=Math.atan2(dy,dx);if(p!==null){while(h-p>PI)h-=TAU;while(h-p<-PI)h+=TAU}H.push(h);p=h}const tot=L.reduce((a,b)=>a+b,0),h0=H[0];const base=-PI/2;const o=[[lerp(P[n][0],x0,k),lerp(P[n][1],y0,k)]];const sc=lerp(1,len/tot,k);for(let i=0;i<n;i++){const f=i/n,q=clamp(k*1.6-f*.6),h=lerp(H[i],base+Math.round((H[i]-base)/TAU)*0,q);const l=o[o.length-1];o.push([l[0]+Math.cos(h)*L[i]*sc,l[1]+Math.sin(h)*L[i]*sc])}return o};
