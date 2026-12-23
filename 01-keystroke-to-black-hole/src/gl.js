// Tiny WebGL2 + math layer. No 3D engine.
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const ease={
  out:(x,p=3)=>1-Math.pow(1-clamp(x),p), in:(x,p=3)=>Math.pow(clamp(x),p),
  io:(x,p=3)=>{x=clamp(x);return x<.5?.5*Math.pow(2*x,p):1-.5*Math.pow(2-2*x,p)},
  back:(x,s=1.7)=>{x=clamp(x)-1;return x*x*((s+1)*x+s)+1},
};
export const hash=(n)=>{let x=Math.imul((n|0)^0x9E3779B9,0x85EBCA6B);x^=x>>>13;x=Math.imul(x,0xC2B2AE35);x^=x>>>16;return (x>>>0)/4294967296};
export const hash2=(a,b,c=0)=>hash(Math.imul(a+1024,73856093)^Math.imul(b+2048,19349663)^Math.imul(c+17,83492791));
// monotone-ish cubic track through [t,value|array] keys
export function track(keys){
  const n=keys.length,dim=Array.isArray(keys[0][1])?keys[0][1].length:0;
  const T=keys.map(k=>k[0]);const V=keys.map(k=>dim?k[1]:[k[1]]);const D=dim||1;
  const M=V.map(()=>new Array(D).fill(0));
  for(let d=0;d<D;d++){const s=[];for(let i=0;i<n-1;i++)s.push((V[i+1][d]-V[i][d])/(T[i+1]-T[i]));
    for(let i=1;i<n-1;i++){if(s[i-1]*s[i]<=0)M[i][d]=0;else{const w1=2*(T[i+1]-T[i])+(T[i]-T[i-1]),w2=(T[i+1]-T[i])+2*(T[i]-T[i-1]);M[i][d]=(w1+w2)/(w1/s[i-1]+w2/s[i])}}
  }
  return t=>{let i=0;if(t<=T[0])return dim?V[0].slice():V[0][0];if(t>=T[n-1])return dim?V[n-1].slice():V[n-1][0];
    while(t>T[i+1])i++;const h=T[i+1]-T[i],u=(t-T[i])/h,u2=u*u,u3=u2*u;const o=[];
    for(let d=0;d<D;d++)o.push((2*u3-3*u2+1)*V[i][d]+(u3-2*u2+u)*h*M[i][d]+(-2*u3+3*u2)*V[i+1][d]+(u3-u2)*h*M[i+1][d]);
    return dim?o:o[0]};
}
export const v3={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(...a),norm:a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]},lerp:(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t))};
export function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o}
export function basis(eye,target,roll=0,up=[0,1,0]){let f=v3.norm(v3.sub(target,eye));if(Math.abs(v3.dot(f,up))>.9995)up=[0,0,-1];
  let r=v3.norm(v3.cross(f,up)),u=v3.cross(r,f);const c=Math.cos(roll),s=Math.sin(roll);
  return{f,r:v3.add(v3.mul(r,c),v3.mul(u,s)),u:v3.add(v3.mul(u,c),v3.mul(r,-s))}}
export function view(eye,b){const{f,r,u}=b;return new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-v3.dot(r,eye),-v3.dot(u,eye),v3.dot(f,eye),1])}
export function persp(tx,ty,n,f,sx=0,sy=0){return new Float32Array([1/tx,0,0,0,0,1/ty,0,0,sx,sy,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])}
export function ortho(s,n,f){return new Float32Array([1/s,0,0,0,0,1/s,0,0,0,0,2/(n-f),0,0,0,(f+n)/(n-f),1])}
export function program(gl,vs,fs,name=''){const mk=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler2DArray;\n'+s);gl.compileShader(o);
    if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(name+' '+gl.getShaderInfoLog(o));return o};
  const p=gl.createProgram();gl.attachShader(p,mk(gl.VERTEX_SHADER,vs));gl.attachShader(p,mk(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(name+' '+gl.getProgramInfoLog(p));
  const L={},types={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);const nm=a.name.replace('[0]','');L[nm]=gl.getUniformLocation(p,a.name);types[nm]=a.type}
  return{p,use(u){gl.useProgram(p);let unit=0;for(const k in u){const l=L[k];if(l===undefined)continue;const v=u[k];
    if(v&&v.tex){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(v.target||gl.TEXTURE_2D,v.tex);gl.uniform1i(l,unit++);continue}
    switch(types[k]){case gl.FLOAT:Array.isArray(v)||v.length?gl.uniform1fv(l,v):gl.uniform1f(l,v);break;case gl.INT:gl.uniform1i(l,v);break;
      case gl.FLOAT_VEC2:gl.uniform2fv(l,v);break;case gl.FLOAT_VEC3:gl.uniform3fv(l,v);break;case gl.FLOAT_VEC4:gl.uniform4fv(l,v);break;case gl.FLOAT_MAT4:gl.uniformMatrix4fv(l,false,v);break}}}}}
export function target(gl,w,h,ifmt,fmt,type,{depth=false,linear=true}={}){const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,type,null);
  const f=linear?gl.LINEAR:gl.NEAREST;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  if(depth){const rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT32F,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb)}
  return{tex,fbo,w,h}}
export function shadowTarget(gl,s){const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT32F,s,s,0,gl.DEPTH_COMPONENT,gl.FLOAT,null);
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);return{tex,fbo,w:s,h:s}}
export const FSQ=`out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,1.,1.);}`;
export const NOISE=`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat3 RM=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*vn(p);p=RM*p*2.03+7.1;a*=.5;}return s;}
`;
// 2D low-discrepancy set (Hammersley) with per-dimension shuffles
export function sampler(N){const rnd=(s=>()=>{s=Math.imul(s^s>>>15,1|s);s^=s+Math.imul(s^s>>>7,61|s);return((s^s>>>14)>>>0)/4294967296})(N*7919+3);
  const perm=()=>{const a=[...Array(N).keys()];for(let i=N-1;i>0;i--){const j=rnd()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
  const ri=i=>{let r=0,f=.5;while(i){r+=f*(i&1);i>>=1;f/=2}return r};
  const set=()=>{const p=perm();return[...Array(N).keys()].map(i=>[(p[i]+.5)/N,(ri(p[i])+.5/N)%1])};
  const aa=set(),lens=set(),sky=set(),key=set(),rf=set();
  return i=>({t:(i+.5)/N,aa:aa[i],lens:lens[i],sky:sky[i],key:key[i],rf:rf[i]})}
