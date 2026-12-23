import {clamp,lerp,ss,ease,hash,hash2,track,v3,target,program,sampler,FSQ} from './gl.js';
import {Board} from './board.js';import {Space} from './space.js';import {Post} from './post.js';
export const DUR=25.5, CUT={B:3,C:11,D:14,E:20.5};
const CH='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,;/-=[]'.split('');const L=Object.fromEntries(CH.map((c,i)=>[c,i]));L.enter=CH.length;L.vg=CH.length+1;
const ADV={};
function legends(gl){const S=1024,n=CH.length+2;const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,11,gl.R8,S,S,n);
  const c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d',{willReadFrequently:true});gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  const put=(i,fn)=>{x.filter='none';x.fillStyle='#000';x.fillRect(0,0,S,S);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='alphabetic';x.filter='blur(2.2px)';fn();const d=x.getImageData(0,0,S,S).data,o=new Uint8Array(S*S);for(let k=0;k<o.length;k++)o[k]=d[k*4];gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,S,S,1,gl.RED,gl.UNSIGNED_BYTE,o)};
  CH.forEach((ch,i)=>put(i,()=>{x.font='500 700px Futura';ADV[ch]=x.measureText(ch).width/S;if(ch==='.'){x.beginPath();x.arc(S/2,S/2+165,98,0,7);x.fill();return}x.textAlign='left';const m=x.measureText(ch);x.fillText(ch,S/2-(m.actualBoundingBoxRight-m.actualBoundingBoxLeft)/2,S/2+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2)}));
  put(L.enter,()=>{x.font='500 176px Futura';x.fillText('enter',S/2-60,S/2+52);x.lineWidth=15;x.strokeStyle='#fff';x.beginPath();x.moveTo(S/2+300,S/2-52);x.lineTo(S/2+300,S/2+18);x.lineTo(S/2+190,S/2+18);x.moveTo(S/2+226,S/2-20);x.lineTo(S/2+188,S/2+18);x.lineTo(S/2+226,S/2+56);x.stroke()});
  put(L.vg,()=>{x.font='600 210px Baskerville';x.fillText('VG Ships',S/2,S/2+62)});
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D_ARRAY,an.TEXTURE_MAX_ANISOTROPY_EXT,16);return t}
const F57={N:['10001','11001','10101','10011','10001','10001','10001'],O:['01110','10001','10001','10001','10001','10001','01110'],F:['11111','10000','10000','11110','10000','10000','10000'],T:['11111','00100','00100','00100','00100','00100','00100'],A:['01110','10001','10001','11111','10001','10001','10001'],G:['01110','10001','10000','10111','10001','10001','01110'],E:['11111','10000','10000','11110','10000','10000','11111']};
F57.N=['10001','11001','11101','10111','10011','10001','10001'];
function sign(gl){const W=48,H=128,d=new Uint8Array(W*H*4);const put=(ch,x0,yTop,sx,sy,o)=>F57[ch].forEach((r,j)=>[...r].forEach((b,i)=>{if(b==='1')for(let a=0;a<sx;a++)for(let c=0;c<sy;c++){const x=x0+i*sx+a,y=yTop-j*sy-c,k=(y*W+x)*4;d[k]=255;d[k+1]=clamp(o+hash2(x,y)*.09,0,1)*255}}));
  put('N',7,49,3,3,.02);put('O',26,49,3,3,.16);[...'FOOTAGE'].forEach((c,i)=>put(c,3+i*6,24,1,2,.34+i*.075));
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);return t}

// ---------- key press behaviour ----------
const press=d=>d<0?0:d<.04?ease.out(d/.04,2):d<.10?1:Math.exp(-(d-.10)*22)*Math.cos((d-.10)*34);
const WARM=[1,.84,.68],CORAL=[1,.30,.11];
export const TYPE_A=[['N',0,0,.50],['O',1,0,.625],['C',-2,1,1.0],['A',-1,1,1.125],['M',0,1,1.25],['E',1,1,1.375],['R',2,1,1.5],['A',3,1,1.625]].map(([c,i,z,t])=>({c,x:i-.5,z,t}));
export const TYPE_E=[['O',-1.5,0,20.3],['P',-.5,0,21.0],['U',.5,0,21.125],['S',1.5,0,21.25],['5',-1,1,21.5],['.',0,1,21.75],['6',1,1,22.0]].map(([c,x,z,t])=>({c,x,z,t}));
const ENTER={x:1.5,z:3,t:3.0};
export const OPEN=[];{for(let i=0;i<9;i++)OPEN.push({t:-.06+i*.0625,i})}
const stagger=(iz)=>(iz>=0&&iz<=1)||iz===3?0:[.25,-.25,.5,0,-.4][Math.floor(hash(iz*31+5)*5)];
const KEYS=[];for(let iz=-34;iz<=13;iz++)for(let ix=-13;ix<=13;ix++){const x=ix-.5;if(iz===3&&Math.abs(x-ENTER.x)<1.3)continue;
  const s=hash2(ix,iz,1),d=Math.hypot(x-ENTER.x,iz-ENTER.z);const near=Math.abs(x-1)<.6;
  let H=near?lerp(2.1,5.2,hash2(ix,iz,2)):lerp(1.2,6.6,Math.pow(hash2(ix,iz,2),1.5));if(iz>3)H=lerp(1,3,hash2(ix,iz,2));
  const plaza=iz<=-19&&iz>=-31&&Math.abs(x-1)<3;
  KEYS.push({ix,iz,x,s,d,H,plaza,foot:lerp(.66,.80,hash2(ix,iz,3)),leg:Math.floor(hash2(ix,iz,4)*36),tier:hash2(ix,iz,5),tH:lerp(.4,1.5,hash2(ix,iz,6)),tw:lerp(.45,.75,hash2(ix,iz,7))})}
const LET_A=new Map(TYPE_A.map(k=>[k.x+','+k.z,k]));
const BRIDGES=[-2.5,-5.5,-8.5,-12.5,-15.5].map((z,i)=>({z,y:[1.55,.75,1.75,.62,1.35][i]}));
const CARS=[];for(let i=0;i<420;i++){const main=i<150;CARS.push({main,st:main?1:Math.floor(hash(i*3+1)*9)-3,cross:!main&&i%2,row:-Math.floor(hash(i*5+2)*20)-.5+2,o:hash(i*7+3)*40,v:lerp(2.2,4.4,hash(i*11+4)),dir:hash(i*13+5)<.5?1:-1})}

// ---------- cameras ----------
export const camAB=track([ // eye xyz, target xyz, roll, fov, ap, focusScale
 [0.00,[-2.7,1.15,6.5,  -.9,-.15,3.0,  -.20,50,.040,1]],
 [0.38,[-1.5,1.75,5.5, -.3,.05,1.5,   -.10,50,.05,1]],
 [0.95,[0,11.3,8.4,    0,.3,.62,     0,50,.10,1]],
 [2.32,[0,10.7,7.8,     0,.3,.66,     0,50,.10,1]],
 [2.86,[1.5,4.0,7.9,   1.5,.3,2.95,  0,50,.09,1]],
 [3.02,[1.5,3.8,7.75,  1.5,.3,2.95,  0,50,.09,1]],
 [3.45,[1.35,6.6,8.0,  1.35,.2,1.6,  .03,58,.05,1]],
 [4.10,[1.05,6.0,5.8,  1.0,1.5,-2.5, -.03,62,.02,1]],
 [4.75,[1.0,2.6,2.6,   1.0,1.3,-3.6, 0,66,.004,1]],
 [5.20,[1.0,1.15,-.6,  1.0,1.05,-6.5,.25,72,.002,1]],
 [5.75,[1.0,1.15,-5.6, 1.0,1.15,-12, 2.6,76,.002,1]],
 [6.30,[1.0,1.10,-10.8,1.0,1.05,-17, 5.7,74,.002,1]],
 [6.70,[1.0,.80,-14.6, 1.0,1.2,-21,  6.33,66,.002,1]],
 [7.15,[1.0,.72,-18.3, 1.0,1.25,-26.9,6.2832,54,.002,1]],
 [7.50,[1.0,.70,-19.8,1.0,1.36,-27, 6.2832,50,.002,1]],
 [8.60,[1.0,.78,-20.85,1.0,1.42,-27,6.2832,50,.002,1]],
 [9.20,[1.0,3.6,-24.3, 1.0,9.0,-27.2,6.33,64,.002,1]],
 [9.70,[1.0,9.5,-25.9, 1.0,22,-27.6, 6.50,74,.002,1]],
 [10.2,[1.0,19,-26.3,  1.0,46,-29,   6.60,70,.002,1]],
 [11.0,[1.0,42,-26.6,  1.0,90,-30,   6.60,60,.002,1]]]);
const shake=(t,t0,a,f=17,dec=5)=>{const d=t-t0;if(d<0)return[0,0];const e=a*Math.exp(-d*dec);return[e*Math.sin(d*f*2.1+1),e*Math.sin(d*f*2.9)]};
function glowSet(list){const g=new Float32Array(56),c=new Float32Array(42);list.slice(0,14).forEach((q,i)=>{g.set([q.x,q.z,q.i,q.r],i*4);c.set(q.c||CORAL,i*3)});return[g,c]}

function boardAB(B,t){const S={t};const k=camAB(t);const sh=shake(t,3.0,.16),s2=shake(t,7.25,.03),s3=shake(t,7.5,.03);const y0=sh[0]+s2[0]+s3[0],x0=sh[1]+s2[1];
  const eye=[k[0]+x0*(t<4.5?1:.2),k[1]+y0,k[2]],tg=[k[3]+x0*.3,k[4]+y0*.4,k[5]];S.cam={eye,target:tg,roll:k[6],fov:k[7]*punch(t),ap:k[8],focus:v3.len(v3.sub(tg,eye)),near:t>4?.012:.05};
  const c=ss(3.25,4.7,t);S.city=c;S.keyDir=v3.norm(v3.lerp([-.55,.62,-.62],[.45,.85,.35],c));S.keySize=lerp(.75,.10,c);S.keyCol=v3.lerp([3.1,2.8,2.55],[.20,.29,.52],ss(3,4,t));S.skyCol=v3.lerp([.13,.17,.26],[.10,.13,.23],c);
  if(t<.5){const q=lerp(.85,1,ss(-.1,.5,t));S.keyCol=v3.mul(S.keyCol,q)}
  S.fog=.030*ss(3.6,5.2,t)-.008*ss(6.6,7.2,t);S.fogLo=[.060,.027,.021];S.fogHi=[.0075,.012,.027];S.street=1.5*ss(3.6,5,t);S.win=ss(3.5,4.6,t)*1.25;
  const R=(t-3)*11.5;S.shock=[ENTER.x,ENTER.z,Math.max(0,R),t<3?0:2.1*Math.exp(-(t-3)*1.55)];
  S.sign=[clamp((t-7.22)/.72),ss(7.0,7.6,t)];S.pool=[tg[0],tg[2],lerp(4.2,60,ss(3,3.8,t)),lerp(.16,1,ss(3,3.6,t))];if(t<1)S.pool[2]=lerp(6.5,4.2,ss(.3,1,t));
  const g=[];for(const q of TYPE_A){const d=t-q.t;if(d>0&&t<4.6)g.push({x:q.x,z:q.z,i:(.55+1.8*Math.exp(-d*9))*(1-ss(3.6,4.6,t)),r:.62})}
  g.push({x:ENTER.x-.7,z:3,i:(.5*ss(1.9,2.7,t)+(t>3?8*Math.exp(-(t-3)*4):0)+.8*ss(3.2,3.6,t)),r:.9},{x:ENTER.x+.7,z:3,i:(.5*ss(1.9,2.7,t)+(t>3?8*Math.exp(-(t-3)*4):0)+.8*ss(3.2,3.6,t)),r:.9});
  if(t<1)g.push({x:lerp(-1.6,.6,t/.6),z:lerp(3.4,-2,t/.6),i:1.5*(1-ss(.35,.8,t)),r:1.5});
  [S.glow,S.glowCol]=glowSet(g);
  B.begin();const early=t<3.2;const ez=eye[2];
  for(const q of KEYS){
    if(early){if(Math.abs(q.iz-tg[2])>11&&t<3)continue;if(Math.abs(q.x)>9)continue}else if(q.iz>ez+3.2&&t>5)continue;
    const st=3.06+q.d*.056,r=t<st?0:ease.back((t-st)/1.45,1.15),m=ss(st+.02,st+.42,t);if(q.plaza&&t>5)continue;const pl=q.plaza?0:1;
    let y=0,lit=0,col=WARM,leg=q.leg;const L0=LET_A.get(q.x+','+q.iz);
    if(L0){leg=L[L0.c];const d=t-L0.t;y-=.15*press(d);if(d>0)lit=(2.6+7*Math.exp(-d*10))}
    // opening run of keys rippling away from the lens
    if(t<1.0){const w=(6.0-q.iz)*.062+Math.abs(q.x+.8+(q.iz-6)*.18)*.05-.24+q.s*.05;const d=t-w;if(Math.abs(q.x+.8)<3.2&&q.iz<6&&q.iz>-4&&!L0){y-=.15*press(d);if(d>0)lit=5*Math.exp(-d*9)*(1-ss(.45,.8,t))}}
    if(t>3){const w=(q.d-R)/.75;y+=.42*Math.exp(-w*w)*Math.exp(-(t-3)*.8)*(1-m);y-=.10*press(t-3)*Math.exp(-q.d*.5)}
    const sx=lerp(.92,q.foot,m),x=q.x+stagger(q.iz)*(1-m)+Math.sign(q.x-1)*.22*m;
    B.add(x,y,q.iz,q.H*r*pl,sx,sx,m*pl,q.s,leg,lit,0,L0?.98:.78,...v3.mul(col,1.0));
    if(m>.9&&q.H>2&&q.tier>.35&&pl){const tr=ease.out((t-st-.9)/.7);if(tr>0){const top=q.H*r+.36;B.add(x,top-.02,q.iz,q.tH*tr,q.foot*q.tw,q.foot*q.tw,1,q.s*.7+.1,-1,0,4,1);
       if(q.tier>.7){const by=top+q.tH*tr+.36;B.add(x,by,q.iz,.30,.012,.012,1,.5,-1,0,5,1,.25,.25,.3,.5);B.add(x,by+.30,q.iz,.016,.02,.02,1,.5,-1,0,5,1,1,.10,.05,8*(.25+.75*ss(.4,.6,(t*.9+q.s*3)%1)))}}}
  }
  {const d=t-3,p=t<3?0:press(d)*1;const ant=.03*ss(2.75,2.95,t)*(t<3?1:0);B.add(ENTER.x,-.19*p+ant,3,0,2.92,.92,0,.4,L.enter,1,1,2.0,...v3.mul(WARM,.25+(t>3?5*Math.exp(-d*5):0)))}
  if(t>3.6){
    B.add(1,0,-28.5,13.6*ease.io((t-4.6)/2.0,3),3,3,1,.33,-1,0,3,1);
    if(t>9.0){B.add(1,14.0,-28.5,.9,2.2,2.2,1,.61,-1,0,4,1);B.add(1,15.2,-28.5,.02,2.3,.04,1,.61,-1,0,5,1,1,.3,.12,5)}
    for(const b of BRIDGES){const a=ss(5-.5,5+.2,t);if(a>0&&b.z<ez+2)B.add(1,b.y+ (1-a)*-3,b.z,.11,.62,.13,1,.77,-1,0,6,1)}
    const ta=ss(4.2,5,t);for(const q of CARS){const w=((q.o+t*q.v)%40);let x,z,sx=.020,sz=.046;if(q.cross){x=(q.dir>0?w:40-w)-19;z=q.row+(q.dir>0?.035:-.035);[sx,sz]=[sz,sx]}else{x=q.st+(q.dir>0?.040:-.040);z=q.dir>0?-34+w:6-w}
      if(z>ez+1||(q.main&&z<-26.8)||(!q.main&&!q.cross&&q.st===1))continue;const away=q.cross?q.dir>0:q.dir<0;const cl=away?[1,.09,.035]:[1,.80,.56];B.add(x,.006,z,.014,sx,sz,1,.5,-1,0,5,1,...cl,(away?5:8)*ta)}
  }
  const zc=t<3.2?tg[2]:lerp(tg[2],ez-5,ss(3.2,5,t));S.center=[t<3.2?tg[0]:1,t>8.7?lerp(1,Math.min(eye[1],12),ss(8.7,9.6,t)):1,t>7?Math.max(zc,-26):zc];S.extent=lerp(8,13,ss(3.1,4.2,t));return S}

const camE=track([[20.5,[-1.5,1.86,.001, -1.5,.38,0, 0,50,.012]],[20.72,[-1.5,1.98,.03, -1.5,.38,0, .0,50,.02]],[21.05,[-1.05,5.2,1.3, -.95,.3,.22, -.06,50,.07]],[21.6,[-.05,8.35,4.1, 0,.3,.78, .012,50,.15]],[22.4,[0,8.45,4.3, 0,.3,.85, 0,50,.17]],[26,[0,7.75,4.1, 0,.3,.88, 0,50,.17]]]);
const LET_E=new Map(TYPE_E.map(k=>[k.x+','+k.z,k]));const OFF=24.5;
function boardE(B,t){const S={t};const k=camE(t);const sh=shake(t,22,.085);const eye=[k[0]+sh[1],k[1]+sh[0],k[2]],tg=[k[3]+sh[1]*.5,k[4],k[5]];S.cam={eye,target:tg,roll:k[6],fov:k[7]*punch(t),ap:k[8],focus:v3.len(v3.sub(tg,eye)),up:[0,0,-1],near:.05};
  const up=ss(20.62,21.5,t),off=t>OFF?Math.exp(-(t-OFF)*16):1;S.city=0;S.keyDir=v3.norm([-.55,.62,-.62]);S.keySize=.75;S.keyCol=v3.mul([3.0,2.7,2.45],up*(.10+.90*off));S.skyCol=v3.mul([.13,.17,.26],up*(.12+.88*off));
  S.fog=0;S.fogLo=S.fogHi=[0,0,0];S.street=0;S.win=0;S.sign=[0,0];S.pool=[0,.8,3.6,.14];S.shock=[1,1,Math.max(0,(t-22)*8),t<22?0:.95*Math.exp(-(t-22)*1.9)];
  const blink=t<OFF?1:(t-OFF<.5?1:(t-OFF<.75?0:1));const g=[];for(const q of TYPE_E){const d=t-q.t;if(d>0){const dot=q.c==='.';g.push({x:q.x,z:q.z,i:(.42*up+(q.c==='O'?0:1.8*Math.exp(-d*9)))*(dot?(.9+.1)*blink*(t>OFF?1.3:1.2):off),r:.62})}}
  if(t>22)g.push({x:0,z:2,i:.55*ss(22,22.5,t)*off,r:1.1});[S.glow,S.glowCol]=glowSet(g);
  B.begin();for(let iz=-9;iz<=9;iz++)for(let ix=-9;ix<=9;ix++){let x=ix+(iz===0?.5:iz===1?0:iz===2?0:stagger(iz+40));if(iz===2&&Math.abs(x)<1.6)continue;const q=LET_E.get(x+','+iz);const s=hash2(ix,iz,9);let y=0,lit=0,col=WARM,leg=Math.floor(hash2(ix,iz,10)*36),ty=0;
    if(q){leg=L[q.c];const d=t-q.t;y-=.15*press(d);if(d>0)lit=(2.6+(q.c==='O'?1.2*(1-ss(20.55,21.2,t)):7*Math.exp(-d*10)))*off;if(q.c==='.'){col=[1,.36,.14];if(d>0)lit=(4.6+8*Math.exp(-d*8))*blink}}
    if(t>22){const r=(t-22)*8,d=Math.hypot(x-1,iz-1),w=(d-r)/.8;y+=.16*Math.exp(-w*w)*Math.exp(-(t-22)*1.6)}
    B.add(x,y,iz,0,.92,.92,0,s,leg,lit,ty,q?1.0:.78,...col)}
  B.add(0,-.15*press(t-OFF),2,0,2.92,.92,0,.4,L.vg,1,1,2.0,...v3.mul(WARM,.30*ss(22,22.6,t)*off));S.center=[0,0,.5];S.extent=8;return S}

const rad=d=>d*Math.PI/180;
const planetK=track([[11,[.085,-5.2,50,-7.5,.0]],[11.9,[.15,-1.0,50,-7,.0]],[12.5,[.20,.95,50,-7,.0]],[13.45,[.235,1.75,48,-6.4,.0]],[13.8,[.24,1.85,20,-1.2,0]],[14.0,[.24,1.9,5.5,0,0]]]);
function planet(t){const[alt,sunA,fov,look]=planetK(t);const r=1+alt,dip=Math.acos(1/r);const e=-dip+rad(sunA);const sun=[Math.sin(.0)*Math.cos(e),Math.sin(e),-Math.cos(e)];
  const zoom=ss(13.4,13.85,t);const pitch=lerp(-dip-rad(look),e,zoom);const eye=[0,r,0];const roll=lerp(-.10,.03,ss(11,13.4,t))*(1-zoom);
  return{cam:{eye,target:[0,r+Math.sin(pitch),-Math.cos(pitch)],fov,roll},u:{uSun:sun,uSunI:1.0,uCityL:2.6,uFl:ss(11.95,12.35,t)*(1+2.5*ss(13.3,13.9,t)),uT:t}}}
function spaceText(t){const out=[];const tan0=Math.tan(rad(24.5)),fov=planetK(t)[2],z=tan0/Math.tan(rad(fov/2));const lay=(w,y,t0,s)=>{const sp=.030+.02*ss(12,13.5,t);let W=0;for(const c of w)W+=ADV[c]*2*s+sp;W-=sp;let x=-W/2;[...w].forEach((c,i)=>{const a=ADV[c]*2*s;const d=t-(t0+i*.0625);const cx=(x+a/2);x+=a+sp;if(d<0)return;
     const y1=y+(1-ease.out(d/.5,4))*-.055;out.push({x:cx*z,y:(y1+.24)*z-.24*1,s:s*z*(1+.0*d),layer:L[c],a:(1-ss(13.62,13.8,t)),sweep:lerp(-.15,1.35,ease.out(d/.55,2)),col:v3.mul([1,.90,.80],1.15+2.2*Math.exp(-d*6))})})};
  if(t>12)(lay('JUST',.50,12.0,.30),lay('CODE',.20,12.5,.30));return out}

// a star falls in: radius shrinks, orbital speed climbs, light bends over the top
const STAR=(()=>{const o=[];let ph=2.55;for(let i=0;i<=1000;i++){const t=14.3+i*.005,r=lerp(10.5,2.9,Math.pow(ss(14.3,19.0,t),.85));o.push([r,ph]);ph-=.005*lerp(9.5,13,ss(16,18.5,t))*Math.pow(r,-1.32)*2.05}return o})();
export const star=t=>{const i=clamp((t-14.3)/.005,0,999),k=Math.floor(i),u=i-k;return[lerp(STAR[k][0],STAR[k+1][0],u),lerp(STAR[k][1],STAR[k+1][1],u)]};
const PUNCH=[[5,.05],[7.25,.07],[7.5,.045],[16,.10],[18,.10],[19,.07],[22,.045]];const punch=t=>{let z=1;for(const[a,k]of PUNCH)if(t>=a)z-=k*Math.exp(-(t-a)*5.5);return z};
export const BOLT=[[10.375,1],[10.5,.55],[10.8125,.8]];const bolt=t=>{let b=0;for(const[a,k]of BOLT)if(t>=a)b+=k*Math.exp(-(t-a)*13);return b};
const holeK=track([ // theta, r, fov, roll, phi, outer, gain
 [14.0,[89.75,44,7,0,.2,13,1.0,0]],[14.35,[89.2,34,30,0,.22,13,1.0,0]],[14.9,[86.2,25,54,.10,.3,13,1.0,0]],[16.0,[82.5,18,58,.46,.62,13.5,1.0,0]],[17.5,[77,12.2,64,.80,1.25,14,1.0,0]],[18.5,[71,8.6,76,1.2,1.9,14,1.05,0]],[19.2,[50,7.6,82,2.2,3.0,13,1.1,0]],[19.85,[16,12.5,60,3.05,4.0,6.4,1.0,0]],[20.2,[3,18,54,3.1416,4.35,3.5,1.6,0]],[20.5,[.05,19.5,52,3.1416,4.4,3.02,7.5,0]]]);
function hole(t){const[th,r,fov,roll,ph,ou,g]=holeK(t);const a=rad(th),st=Math.sin(a),ct=Math.cos(a),sp=Math.sin(ph),cp=Math.cos(ph);const eye=[r*st*sp,r*ct,r*st*cp],up=[-ct*sp,st,-ct*cp];const s=shake(t,14,.5,13,2.5);const w=ss(17.5,19.2,t)*(1-ss(19.3,20,t))*.10;
  return{cam:{eye,target:[s[0]*.3+Math.sin(t*41)*w,s[1]*.3+Math.sin(t*53)*w,0],roll,fov:fov*punch(t),up},u:{uIn:lerp(2.75,2.05,ss(19.5,20.3,t)),uOut:ou,uGain:g*1.25,uDop:lerp(.62,.15,ss(19.2,20.2,t)),uStars:1-ss(19.3,20.1,t),uH:lerp(1,.8,ss(19,20,t)),uT:t-14,uStar:[...star(t),5.2*ss(14.35,14.9,t)*(1-ss(18.7,19.15,t)),lerp(.55,2.4,ss(15.2,18,t))]}}}

function grade(t){ // post settings per moment
  const p={uExp:1.5,uBloom:.055,uStreak:0,uCA:.004,uVig:.75,uFade:1,uSat:1.06,uGrain:.034,uFlash:0,uTint:[1,1,1]};
  if(t<3){p.uExp=lerp(2.2,1.75,ss(0,.6,t));p.uBloom=.045;p.uFade=1}
  else if(t<11){p.uExp=lerp(1.75,2.5,ss(3.2,4.6,t));p.uFlash=0;p.uBloom=lerp(.026,.085,ss(3.2,4.6,t));p.uCA=.004+.017*Math.exp(-(t-3)*5)+.003*ss(5,5.7,t)*(1-ss(6.4,7,t))+.004*ss(8.8,9.6,t);p.uVig=.65}
  else if(t<14){const k=ss(11,11.5,t);p.uExp=lerp(2.5,1.55,k);p.uBloom=lerp(.085,.07,k);p.uStreak=.0;p.uCA=lerp(.008,.003,k)+.02*ss(13.4,14,t);p.uVig=lerp(.65,.45,k);p.uFlash=4*Math.pow(ss(13.78,14,t),2)}
  else if(t<20.5){p.uExp=1.15;p.uBloom=.075;p.uStreak=.45*Math.exp(-(t-14)*3.2);p.uCA=.004+.02*Math.exp(-(t-14)*4)+.004*ss(18,19.2,t)*(1-ss(19.6,20.1,t));p.uVig=.45;p.uFlash=3.6*Math.exp(-(t-14)*46);p.uSat=1.08}
  else{p.uExp=1.75;p.uBloom=.045;p.uFlash=t>22?.035*Math.exp(-(t-22)*8):0;p.uCA=.003+(t>22?.012*Math.exp(-(t-22)*6):0);p.uFade=1-ss(25.38,25.48,t)}
  return p}
const LO=[.006,.009,.020],HI=[.155,.185,.275];
export class Film{
  constructor(W,H,q=1){const cv=this.cv=document.createElement('canvas');cv.width=cv.height=4;const gl=this.gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});if(!gl.getExtension('EXT_color_buffer_float')||!gl.getExtension('EXT_float_blend'))throw new Error('float targets missing');gl.getExtension('OES_texture_float_linear');
    this.W=W;this.H=H;this.q=q;this.leg=legends(gl);this.B=new Board(gl,this.leg,sign(gl));this.S=new Space(gl,this.leg);this.P=new Post(gl,W,H);
    this.scene=target(gl,W,H,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT,{depth:true});this.acc=target(gl,W,H,gl.RGBA32F,gl.RGBA,gl.FLOAT,{linear:true});
    this.add=program(gl,FSQ,`in vec2 uv;out vec4 o;uniform sampler2D uT;uniform float uK;void main(){vec3 c=texture(uT,uv).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0);o=vec4(min(c,vec3(220.))*uK,1.);}`,'add');this.buf=new Uint8Array(W*H*4);this.sm={}}
  spp(t){const b=t<3?112:t<4.8?72:t<7.2?64:t<8.7?48:t<11?48:t<14?20:t<20.5?16:128;return Math.max(4,Math.round(b*this.q))}
  frame(t0,fps=30){const gl=this.gl,N=this.spp(t0),sm=this.sm[N]??=sampler(N);const seg=t0<CUT.C?[-1,CUT.C]:t0<CUT.D?[CUT.C,CUT.D]:t0<CUT.E?[CUT.D,CUT.E]:[CUT.E,DUR];
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.acc.fbo);gl.viewport(0,0,this.W,this.H);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
    for(let i=0;i<N;i++){const s=sm(i);const t=clamp(t0+(s.t*.52)/fps,seg[0],seg[1]-1e-4);
      if(t<CUT.C){const S=boardAB(this.B,t);S.cam=S.cam;this.B.draw(this.scene,S,s);const a=ss(9.65,10.45,t);if(a>0)this.S.drawCloud(this.scene,{uAmt:a,uZ:t*1.25,uGlow:.5*(1-ss(10,10.8,t)),uBolt:bolt(t),uBoltS:t<10.49?0:t<10.8?1:2,uLo:LO,uHi:v3.lerp([.05,.05,.08],HI,ss(9.9,11,t))},s)}
      else if(t<CUT.D){this.S.drawPlanet(this.scene,planet(t),s);const g=spaceText(t);if(g.length)this.S.glyphs(this.scene,g,s);const a=1-ss(10.95,11.5,t);if(a>0)this.S.drawCloud(this.scene,{uAmt:a,uZ:t*1.25,uGlow:0,uBolt:bolt(t),uBoltS:t<10.49?0:t<10.8?1:2,uLo:LO,uHi:v3.mul(HI,1-.5*ss(11,11.5,t))},s)}
      else if(t<CUT.E)this.S.drawHole(this.scene,hole(t),s);
      else this.B.draw(this.scene,boardE(this.B,t),s);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.acc.fbo);gl.viewport(0,0,this.W,this.H);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);this.add.use({uT:{tex:this.scene.tex},uK:1/N});gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.BLEND);if(i%8===7)gl.flush()}
    this.P.run(this.acc,grade(t0),Math.round(t0*fps)%509);gl.bindFramebuffer(gl.FRAMEBUFFER,this.P.out.fbo);gl.readPixels(0,0,this.W,this.H,gl.RGBA,gl.UNSIGNED_BYTE,this.buf);const e=gl.getError();if(e)throw new Error('GL '+e);return this.buf}
}
window.film=null;window.boot=async(W,H,q)=>{await document.fonts.ready;window.film=new Film(W,H,q);return true};
window.shoot=async(t,fps,n)=>{const a=performance.now();const b=window.film.frame(t,fps);await fetch('/frame?n='+n,{method:'POST',body:b});return performance.now()-a};
