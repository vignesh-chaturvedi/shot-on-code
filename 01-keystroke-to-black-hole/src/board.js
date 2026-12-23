// Keycaps that can grow into towers. One mesh, one shader.
import {program,shadowTarget,NOISE,mul,view,persp,ortho,basis,v3,clamp,FSQ} from './gl.js';
const MAXI=9000, STR=16;
function keyMesh(seg=7){ // rounded, tapered, dished cap described by profile rings
  const H=.40, rings=[];const F=.045;
  rings.push({ins:0,insC:0,y:-.03,lift:0,r:.07,n:[1,0],k:1,d:0});
  rings.push({ins:.002,insC:0,y:.0,lift:1,r:.07,n:[.985,.17],k:1,d:0});
  rings.push({ins:.066,insC:0,y:H-F,lift:1,r:.10,n:[.985,.17],k:1,d:0});
  for(let i=1;i<=5;i++){const a=i/5*Math.PI/2;rings.push({ins:.066+F*(1-Math.cos(a)),insC:.012*(1-Math.cos(a)),y:H-F+F*Math.sin(a),lift:1,r:.10-F*.4*(1-Math.cos(a)),n:[Math.cos(a),Math.sin(a)],k:1,d:0})}
  const last=rings[rings.length-1];
  for(const k of[.97,.9,.8,.66,.5,.33,.16,0]){const q=1-k*k;rings.push({...last,k,n:[.12*k,1],d:-.042*q,top:1})}
  const N=4*(seg+1),vtx=[],idx=[];
  for(const R of rings)for(let c=0;c<4;c++)for(let j=0;j<=seg;j++){const a=(c+j/seg)*Math.PI/2,sx=(c===0||c===3)?1:-1,sz=c<2?1:-1,ca=Math.cos(a),sa=Math.sin(a);
    let nx=ca*R.n[0],nz=sa*R.n[0],ny=R.n[1];if(R.top){nx=-ca*.16*R.k;nz=-sa*.16*R.k;ny=1}const l=Math.hypot(nx,ny,nz);
    vtx.push(sx,sz,R.r*ca,R.r*sa, R.ins+R.r,R.insC+R.r*.3,R.y,R.lift, nx/l,ny/l,nz/l,R.k, R.d,R.top?1:0)}
  for(let r=0;r<rings.length-1;r++)for(let j=0;j<N;j++){const a=r*N+j,b=r*N+(j+1)%N,c=a+N,d=b+N;idx.push(a,c,b,b,c,d)}
  return{v:new Float32Array(vtx),i:new Uint16Array(idx),stride:14}}
const VS=`
layout(location=0)in vec4 aBase;layout(location=1)in vec4 aProf;layout(location=2)in vec4 aNrm;layout(location=3)in vec2 aTop;
layout(location=4)in vec4 iPos;layout(location=5)in vec4 iSize;layout(location=6)in vec4 iLeg;layout(location=7)in vec4 iCol;
uniform mat4 uVP;uniform float uMirror;uniform vec2 uShear;
out vec3 wp,nw;out vec3 lp;flat out vec4 vSize,vLeg,vCol;flat out float vH;out float vTop;
void main(){float m=iSize.z;float ty=iLeg.z;vec2 half_=iSize.xy*.5;float ins=mix(aProf.x,aProf.y,m);
 vec2 xz=(aBase.xy*(half_-min(ins,min(half_.x,half_.y)))+aBase.zw*mix(1.,.3,m)*min(1.,min(half_.x,half_.y)/.3))*aNrm.w;
 float y=aProf.z+aTop.x*(1.-m);float h=iPos.w;
 if(ty>4.5)y=max(aProf.z,0.)/.4*h;else y+=aProf.w*h;
 lp=vec3(xz.x,y,xz.y);vec3 p=iPos.xyz+lp;wp=p;nw=normalize(mix(aNrm.xyz,vec3(aNrm.x,aNrm.y>.8?aNrm.y:0.,aNrm.z),m));
 if(uMirror>.5){p.xz+=uShear*p.y;p.y=-p.y;}
 vSize=iSize;vLeg=iLeg;vCol=iCol;vH=h;vTop=aTop.y;gl_Position=uVP*vec4(p,1.);}`;
const LIGHT=NOISE+`
uniform vec3 uEye,uKeyDir,uKeyCol,uSkyDir,uSkyCol,uFogLo,uFogHi;uniform mat4 uKeyVP,uSkyVP;uniform highp sampler2DShadow uKeyS,uSkyS;
uniform vec4 uGlow[14];uniform vec3 uGlowCol[14];uniform vec4 uShock;uniform float uFog,uCity,uTime,uStreet;uniform vec4 uPool;
float pool(vec3 p){vec2 d=p.xz-uPool.xy;return mix(uPool.w,1.,exp(-dot(d,d)/(uPool.z*uPool.z)));}
const vec3 CORAL=vec3(1.,.31,.13);
float shd(highp sampler2DShadow s,mat4 m,vec3 p,vec3 n,vec3 l,float o){vec4 q=m*vec4(p+n*o,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.)))||c.z>1.)return 1.;return texture(s,vec3(c.xy,c.z-.0006));}
vec3 under(vec3 p,vec3 n){vec3 s=vec3(0);for(int i=0;i<14;i++){float I=uGlow[i].z;if(I<=0.)continue;vec2 d=p.xz-uGlow[i].xy;float r=uGlow[i].w;float f=exp(-dot(d,d)/(r*r));s+=uGlowCol[i]*I*f;}
 float d=length(p.xz-uShock.xy)-uShock.z;s+=CORAL*uShock.w*exp(-d*d*6.)*9.;s+=CORAL*uShock.w*exp(-max(d,0.)*9.)*step(d,0.)*exp(d*.9)*1.4;return s;}
float box(vec3 r,vec3 c,vec2 sz,float w){vec3 z=normalize(c);vec3 x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x);float d=dot(r,z);if(d<=.02)return 0.;vec2 q=abs(vec2(dot(r,x),dot(r,y))/d)-sz;return smoothstep(w,-w,q.x)*smoothstep(w,-w,q.y);}
vec3 envStudio(vec3 r,float ro){float w=.04+ro*.75;vec3 c=vec3(.010,.013,.020)+vec3(.02,.028,.045)*max(r.y,0.);
 c+=vec3(1.,.95,.9)*2.6*box(r,vec3(-.35,.62,-.72),vec2(.95,.16),w);
 c+=vec3(.55,.72,1.)*1.5*box(r,vec3(.95,.45,.1),vec2(.14,.9),w);
 c+=vec3(1.,.42,.2)*.7*box(r,vec3(-.9,.28,.5),vec2(.3,.3),w);return c;}
vec3 envCity(vec3 r,float ro){float h=max(r.y,0.);vec3 c=mix(vec3(.10,.055,.045),vec3(.012,.020,.045),smoothstep(0.,.55,h));
 vec2 a=vec2(atan(r.x,r.z)*14.,r.y*34.);float w=step(.62,h21(floor(a)))*step(.2,fract(a.x))*step(.35,fract(a.y));c+=vec3(1.,.55,.28)*w*.35*smoothstep(.55,.05,h)*(1.-ro);return c;}
vec3 fogged(vec3 c,vec3 p){float d=distance(p,uEye);float f=1.-exp(-uFog*d*mix(1.,.35,smoothstep(0.,6.,p.y)));vec3 fc=mix(uFogLo,uFogHi,smoothstep(.0,3.5,p.y+ (uEye.y-p.y)*.3));return mix(c,fc,f);}
`;
// The facade code is long, so it lives in its own chunk
const FACADE=`
vec3 facade(vec3 n,vec3 v,vec3 alb0,float seed,float ty,float m,out float ro,out vec3 emi,out float F0){
 bool fx=abs(n.x)>abs(n.z);float W=fx?vSize.y:vSize.x;float u=(fx?lp.z:lp.x)+W*.5;float vv=lp.y-vH;if(ty>5.5)vv=lp.y;
 bool mono=ty>2.5&&ty<3.5;
 float ch=mono?.0700:mix(.046,.062,h11(seed*13.));float cols=mono?48.:floor(W/mix(.040,.066,h11(seed*7.))+.5);float cw=W/cols;
 if(mono)vv=lp.y;
 vec2 g=vec2(u/cw,vv/ch),id=floor(g),f=fract(g);float side=(fx?1.:0.)+(dot(n,vec3(1))>0.?2.:0.);
 float style=h11(seed*31.);float fr=mono?.14:(style<.4?.10:.17),fy=mono?.16:(style>.72?.34:.20);
 float glass=step(fr,f.x)*step(f.x,1.-fr)*step(fy,f.y)*step(f.y,.90);
 float R=h21(id+seed*137.+side*19.),R2=h21(id*1.7+seed*71.+side*5.);
 // whole floors and clusters light together
 float fl=h21(vec2(id.y,seed*51.+side));float frac=mix(.16,.52,h11(seed*3.3))+(fl>.86?.45:0.)-(fl<.2?.16:0.);
 float on=step(R,frac);float br=mix(.25,1.6,R2*R2);vec3 tint=mix(vec3(1.,.50,.20),vec3(1.,.74,.46),h21(id.yy+seed));if(R2>.86)tint=vec3(.62,.80,1.);
 if(style>.9)tint=mix(tint,vec3(.5,.75,1.),.7);
 if(mono){float s=0.;if(!fx&&n.z>0.){vec4 t=texelFetch(uSign,ivec2(int(id.x),clamp(int(id.y),0,127)),0);s=step(.5,t.r)*step(t.g,uSignLit.x);}
   on=max(s,step(R,.10)*(1.-uSignLit.y*.6*step(id.y,64.)));br=mix(br*.35,3.1+R2*.9,s);tint=mix(tint,vec3(1.,.80,.60),s);if(s>.5){fr=.07;glass=step(fr,f.x)*step(f.x,1.-fr)*step(.09,f.y)*step(f.y,.93);}}
 // interior: one little room behind every pane
 vec3 rd=-v;vec3 l=fx?vec3(rd.z,rd.y,-rd.x*sign(n.x)):vec3(rd.x,rd.y,-rd.z*sign(n.z));l.z=max(l.z,.02);
 vec2 sz=vec2(cw,ch);vec2 p0=f*sz;float dep=cw*1.5;vec3 tt;tt.z=dep/l.z;tt.x=(l.x>0.?(sz.x-p0.x):-p0.x)/(abs(l.x)<1e-4?1e-4:l.x);tt.y=(l.y>0.?(sz.y-p0.y):-p0.y)/(abs(l.y)<1e-4?1e-4:l.y);
 float t=min(tt.z,min(tt.x,tt.y));vec3 hit=vec3(p0+l.xy*t,l.z*t);float room;
 if(t==tt.y)room=l.y>0.?1.6*smoothstep(.55,.2,abs(hit.x/cw-.5)):.32;else if(t==tt.z)room=.75+.25*hit.y/ch-.5*step(.6,h21(floor(vec2(hit.x/cw*4.,3.))+id))*step(hit.y/ch,.5);else room=.5;
 float blind=step(.72,R2)*step(.35+.5*R,f.y);room=mix(room,.65,blind);
 float uw=uWin;emi=tint*on*br*room*glass*uw*step(.06,side<9.?1.:0.);
 F0=mix(.04,.09,glass);ro=mix(.55,.07,glass);
 vec3 wall=mix(vec3(.030,.032,.040),vec3(.085,.075,.070),h11(seed*17.));if(mono)wall=vec3(.020,.021,.026);
 return mix(wall,vec3(.006,.008,.012),glass);}
`;
const FS2=LIGHT+`
in vec3 wp,nw;in vec3 lp;flat in vec4 vSize,vLeg,vCol;flat in float vH;in float vTop;
uniform highp sampler2DArray uLeg;uniform sampler2D uSign;uniform vec2 uSignLit;uniform float uMirror,uWin;
out vec4 o;
float ggx(float nh,float a){float a2=a*a;float d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}
`+FACADE+`
void main(){float m=vSize.z,ty=vLeg.z,seed=vSize.w;
 if(ty>4.5&&ty<5.5){o=vec4(fogged(vCol.rgb*vCol.a,wp),1.);return;}
 vec3 n=normalize(nw);vec3 eye=uEye;if(uMirror>.5)eye.y=-eye.y;vec3 v=normalize(eye-wp);
 if(vTop>.5&&m<.5){n=normalize(mix(vec3(-lp.x*.62/max(1.,vSize.x),1.,-lp.z*.40),n,m*2.));}
 float pl=pool(wp);
 vec3 alb=mix(vec3(.017,.018,.021),vec3(.027,.027,.030),h11(seed*91.));float ro=.40,F0=.045;vec3 em=vec3(0);
 if(ty>.5&&ty<1.5){alb=vec3(.76,.150,.058);ro=.38;}
 if(ty>1.5&&ty<2.5){alb=vec3(.60,.56,.50);ro=.45;}
 if(m<.5){vec3 q=wp*210.;vec3 g=vec3(vn(q)-.5,vn(q+31.)-.5,vn(q+57.)-.5);n=normalize(n+g*mix(.045,.10,vTop)*(1.-m*2.));}
 vec2 uvl=lp.xz/vLeg.w+.5;vec2 gx=dFdx(lp.xz)/vLeg.w,gy=dFdy(lp.xz)/vLeg.w;
 if(vTop>.5&&m<.5&&vLeg.x>=0.){vec2 e=min(uvl,1.-uvl);if(min(e.x,e.y)>.004){
   float a=textureGrad(uLeg,vec3(uvl,max(vLeg.x,0.)),gx,gy).r;float aw=clamp(length(vec2(length(gx),length(gy)))*150.,.03,.5);a=smoothstep(.5-aw,.5+aw,a);vec3 ink=ty>1.5?vec3(.03):(ty>.5?vec3(.95,.88,.80):vec3(.16,.16,.17));
   float fade=1.-m*2.;alb=mix(alb,ink,a*fade);em+=vCol.rgb*a*vLeg.y*fade;}}
 float win=0.;
 if(m>.02&&n.y<.6){float r2,f2;vec3 e2;vec3 a2=facade(n,v,alb,seed,ty,m,r2,e2,f2);float k=smoothstep(.02,.5,m);alb=mix(alb,a2,k);ro=mix(ro,r2,k);F0=mix(F0,f2,k);em+=e2*k;win=k;}
 else if(m>.02){float k=smoothstep(.02,.5,m);float gr=vn(vec3(lp.xz*46.,seed*9.));float par=step(vSize.x*.5-.022,max(abs(lp.x),abs(lp.z)*vSize.x/vSize.y));alb=mix(alb,vec3(.012,.013,.017)*(.6+.9*gr)+par*.02,k);ro=mix(ro,.75,k);}
 vec3 c=em;float a=ro*ro;
 // area key light, one sample per exposure
 {vec3 l=uKeyDir;float nl=max(dot(n,l),0.);if(nl>0.){float s=shd(uKeyS,uKeyVP,wp,n,l,.012);vec3 h=normalize(l+v);float fr=F0+(1.-F0)*pow(1.-max(dot(h,v),0.),5.);
   float D=min(ggx(max(dot(n,h),0.),max(a,.06)),40.);c+=uKeyCol*pl*nl*s*(alb/3.14159+D*fr*.25/max(.12,max(dot(n,v),.0)*.6+.4));}}
 {vec3 l=uSkyDir;float nl=max(dot(n,l),0.);if(nl>0.){float s=shd(uSkyS,uSkyVP,wp,n,l,.02);c+=uSkyCol*pl*2.*nl*s*alb;}}
 float nv=max(dot(n,v),0.);float fr=F0+(max(1.-ro,F0)-F0)*pow(1.-nv,5.);vec3 r=reflect(-v,n);
 float occ=mix(smoothstep(-.05,.35,wp.y)*mix(1.,smoothstep(-.2,.35,r.y),.75),smoothstep(-.4,.3,r.y)*.8+.2,uCity);
 c+=pl*fr*occ*mix(envStudio(r,ro),envCity(r,ro),uCity)*(1.-.35*ro);
 // coral light trapped under the caps, then street level glow
 float low=exp(-max(wp.y,0.)*mix(5.5,2.2,m));vec3 g=under(wp,n);float up=mix(.25+.75*(1.-max(n.y,0.)),1.,0.);c+=g*(alb*1.6+.012)*low*up;
 c+=uStreet*m*vec3(1.,.36,.15)*(alb*1.4+.006)*exp(-max(wp.y,0.)*3.2)*(1.-max(n.y,0.));
 o=vec4(fogged(c,wp),1.);}`;
const GVS=`uniform mat4 uVP;uniform vec4 uRect;out vec3 wp;void main(){vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);wp=vec3(mix(uRect.x,uRect.z,q.x),0.,mix(uRect.y,uRect.w,q.y));gl_Position=uVP*vec4(wp,1.);}`;
const GFS=LIGHT+`in vec3 wp;out vec4 o;
void main(){vec3 n=vec3(0,1,0),v=normalize(uEye-wp);float nv=max(v.y,.001);
 float pud=smoothstep(.40,.62,fbm(vec3(wp.xz*1.7,3.),4));float asp=vn(vec3(wp.xz*260.,1.));
 vec3 alb=mix(vec3(.018,.018,.02),vec3(.030,.030,.033)*(.6+.8*asp),uCity);
 vec3 c=vec3(0);{float nl=max(uKeyDir.y,0.);c+=uKeyCol*nl*shd(uKeyS,uKeyVP,wp,n,uKeyDir,.012)*alb/3.14;}{float nl=max(uSkyDir.y,0.);c+=uSkyCol*2.*nl*shd(uSkyS,uSkyVP,wp,n,uSkyDir,.02)*alb;}
 vec3 g=under(wp,n);c+=g*mix(.20,.05,uCity);
 // lane paint on the streets that run toward the monolith
 float lx=abs(fract(wp.x+.5)-.5);c+=uCity*vec3(.10,.09,.08)*smoothstep(.006,.003,lx)*step(.45,fract(wp.z*5.))*.6;
 c+=uStreet*vec3(1.,.36,.15)*.0065*(1.+.8*asp);
 float F=.03+.97*pow(1.-nv,5.);F=mix(F*.55+.05,clamp(F*1.5+.24,0.,.95),pud);F=mix(.0,F,uCity);
 float d=distance(wp,uEye);float fg=1.-exp(-uFog*d);vec3 fc=mix(uFogLo,uFogHi,smoothstep(0.,3.5,uEye.y*.3));
 o=vec4(mix(c*(1.-F),fc,fg),F*(1.-fg));}`;
const SKY=NOISE+`in vec2 uv;out vec4 o;uniform vec3 uF,uR,uU;uniform vec2 uTan;uniform vec3 uFogLo,uFogHi;uniform float uCity,uTime;
void main(){vec2 q=uv*2.-1.;vec3 d=normalize(uF+uR*q.x*uTan.x+uU*q.y*uTan.y);float h=d.y;
 vec3 c=mix(uFogLo*1.1,uFogHi,smoothstep(-.05,.35,h));vec3 p=d/max(h+.12,.05);float cl=fbm(vec3(p.xz*1.3,uTime*.05),5);
 c=mix(c,c*.35+vec3(.0045,.0075,.017),smoothstep(.0,.5,h));c+=smoothstep(.45,.75,cl)*vec3(.030,.032,.048)*smoothstep(.05,.4,h);
 vec3 s=d*220.;vec3 id=floor(s);float r=h31(id);c+=step(.9965,r)*smoothstep(.45,.0,length(fract(s)-.5))*.5*smoothstep(.2,.6,h)*(1.-smoothstep(.45,.7,cl));
 o=vec4(mix(vec3(.004,.005,.008),c,uCity),1.);}`;
export class Board{
  constructor(gl,legTex,signTex){this.gl=gl;this.leg=legTex;this.sign=signTex;const M=this.mesh=keyMesh();this.cnt=M.i.length;
    this.pMain=program(gl,VS,FS2,'board');this.pDepth=program(gl,VS,`out vec4 o;void main(){o=vec4(1);}`,'depth');this.pGround=program(gl,GVS,GFS,'ground');this.pSky=program(gl,FSQ,SKY,'sky');
    this.sk=shadowTarget(gl,2048);this.ss=shadowTarget(gl,2048);
    this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,M.v,gl.STATIC_DRAW);
    [[0,4,0],[1,4,16],[2,4,32],[3,2,48]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,56,o)});
    const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,M.i,gl.STATIC_DRAW);
    this.ibuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.ibuf);this.data=new Float32Array(MAXI*STR);gl.bufferData(gl.ARRAY_BUFFER,this.data.byteLength,gl.DYNAMIC_DRAW);
    for(let k=0;k<4;k++){gl.enableVertexAttribArray(4+k);gl.vertexAttribPointer(4+k,4,gl.FLOAT,false,64,k*16);gl.vertexAttribDivisor(4+k,1)}gl.bindVertexArray(null);this.n=0}
  begin(){this.n=0}
  add(x,y,z,h,sx,sz,m,seed,leg,lit,type,ls,r=0,g=0,b=0,w=1){if(this.n>=MAXI)return;this.data.set([x,y,z,h,sx,sz,m,seed,leg,lit,type,ls,r,g,b,w],this.n++*STR)}
  draw(dst,S,smp){const gl=this.gl,W=dst.w,H=dst.h;gl.bindBuffer(gl.ARRAY_BUFFER,this.ibuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.data,0,this.n*STR);
    const cam=S.cam,ty=Math.tan(cam.fov*Math.PI/360),tx=ty*W/H;
    // lens sample on a round aperture, focus plane stays put
    const la=smp.lens[0]*Math.PI*2,lr=Math.sqrt(smp.lens[1])*cam.ap;const lx=Math.cos(la)*lr,ly=Math.sin(la)*lr;
    const b=basis(cam.eye,cam.target,cam.roll||0,cam.up);const eye=v3.add(cam.eye,v3.add(v3.mul(b.r,lx),v3.mul(b.u,ly)));
    const jx=(smp.aa[0]-.5)*2.2/W,jy=(smp.aa[1]-.5)*2.2/H;
    const P=persp(tx,ty,cam.near||.02,160,-lx/(cam.focus*tx)+jx,-ly/(cam.focus*ty)+jy);const VP=mul(P,view(eye,b));
    const c=S.center||cam.target,ext=S.extent||8;
    const kd=v3.norm(v3.add(S.keyDir,[(smp.key[0]-.5)*S.keySize,(smp.key[1]-.5)*S.keySize*.5,(smp.key[0]*7.3%1-.5)*S.keySize]));
    const lv=d=>{const e=v3.add(c,v3.mul(d,40));return mul(ortho(ext,1,90),view(e,basis(e,c)))};const KVP=lv(kd);
    const a=smp.sky[0]*Math.PI*2,z=.04+.96*smp.sky[1],rr=Math.sqrt(1-z*z);const sd=[rr*Math.cos(a),z,rr*Math.sin(a)];const SVP=lv(sd);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.bindVertexArray(this.vao);
    const inst=()=>gl.drawElementsInstanced(gl.TRIANGLES,this.cnt,gl.UNSIGNED_SHORT,0,this.n);
    for(const[t,vp]of[[this.sk,KVP],[this.ss,SVP]]){gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);gl.viewport(0,0,t.w,t.h);gl.clear(gl.DEPTH_BUFFER_BIT);this.pDepth.use({uVP:vp,uMirror:0,uShear:[0,0]});inst()}
    gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fbo);gl.viewport(0,0,W,H);gl.clear(gl.DEPTH_BUFFER_BIT);
    const U={uVP:VP,uEye:eye,uKeyDir:kd,uKeyCol:S.keyCol,uSkyDir:sd,uSkyCol:S.skyCol,uKeyVP:KVP,uSkyVP:SVP,uKeyS:{tex:this.sk.tex},uSkyS:{tex:this.ss.tex},uGlow:S.glow,uGlowCol:S.glowCol,uShock:S.shock,uFog:S.fog,uFogLo:S.fogLo,uFogHi:S.fogHi,uCity:S.city,uTime:S.t,uStreet:S.street,uWin:S.win,uPool:S.pool};
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);this.pSky.use({uF:b.f,uR:b.r,uU:b.u,uTan:[tx,ty],uFogLo:S.fogLo,uFogHi:S.fogHi,uCity:S.city,uTime:S.t});gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    const mU={...U,uLeg:{tex:this.leg,target:gl.TEXTURE_2D_ARRAY},uSign:{tex:this.sign},uSignLit:S.sign};
    if(S.city>.02){gl.bindVertexArray(this.vao);const q=smp.rf;this.pMain.use({...mU,uMirror:1,uShear:[(q[0]-.5)*.07,(q[1]-.5)*.42]});inst()}
    const R=S.rect||[-40,-60,40,40];gl.bindVertexArray(null);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.SRC_ALPHA);this.pGround.use({...U,uRect:R});gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);this.pMain.use({...mU,uMirror:0,uShear:[0,0]});inst();gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST)}
}
