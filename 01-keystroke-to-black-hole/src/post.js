import {program,target,FSQ,NOISE} from './gl.js';
const DOWN=`in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uFirst;
vec3 s(vec2 d){return texture(uT,uv+d*uPx).rgb;}
void main(){vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),k=s(vec2(1,1)),l=s(vec2(-1,-1)),m=s(vec2(1,-1));
 vec3 r=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;if(uFirst>.5){float y=max(r.r,max(r.g,r.b));r*=smoothstep(.25,1.6,y);r=min(r,vec3(60.));}o=vec4(r,1.);}`;
const UP=`in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uW;
void main(){vec3 r=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)r+=texture(uT,uv+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(r/16.*uW,1.);}`;
const STREAK=`in vec2 uv;out vec4 o;uniform sampler2D uT;uniform float uPx,uFirst;void main(){vec3 r=vec3(0);float w=0.;for(int i=-14;i<=14;i++){float k=exp(-abs(float(i))*.17);vec3 c=texture(uT,uv+vec2(float(i)*uPx,0.)).rgb;if(uFirst>.5){float y=max(c.r,max(c.g,c.b));c*=smoothstep(1.4,5.,y);}r+=c*k;w+=k;}o=vec4(r/w,1.);}`;
const COMP=NOISE+`in vec2 uv;out vec4 o;uniform sampler2D uT,uB,uS;uniform float uExp,uBloom,uStreak,uCA,uVig,uSeed,uFade,uSat,uGrain,uFlash;uniform vec2 uRes;uniform vec3 uTint;
vec3 agx(vec3 c){const mat3 I=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
 const mat3 O=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
 c=I*c;c=clamp(log2(max(c,1e-10)),-12.47393,4.026069);c=(c+12.47393)/16.5;vec3 x=c,x2=x*x,x4=x2*x2;c=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
 float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.24));c=l*0.+mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.32);c=O*c;return clamp(c,0.,1.);}
void main(){vec2 d=uv-.5;float r2=dot(d*vec2(uRes.x/uRes.y,1.),d*vec2(uRes.x/uRes.y,1.));vec2 k=d*(uCA*(.25+3.*r2));vec3 c=vec3(0),wS=vec3(0);for(int i=0;i<11;i++){float x=float(i)/5.-1.;vec3 w=max(vec3(1.-abs(x-.75)*1.6,1.-abs(x)*1.6,1.-abs(x+.75)*1.6),0.);c+=texture(uT,uv+k*x).rgb*w;wS+=w;}c/=wS;
 vec3 b=texture(uB,uv).rgb;c+=b*uBloom;c+=texture(uS,uv).rgb*uStreak*vec3(1.,.56,.38);c+=uFlash*vec3(1.,.86,.76);
 c*=uExp*uTint;c*=mix(1.,smoothstep(.62,.02,r2*1.25),uVig);
 c=agx(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);
 // fine photographic grain, weaker in highlights
 float g=h21(gl_FragCoord.xy+fract(uSeed*.6180)*917.)+h21(gl_FragCoord.xy*1.7+fract(uSeed*.7548)*533.)-1.;c+=g*uGrain*(1.-l*.7)*(.35+smoothstep(0.,.12,l));
 c*=uFade;c+=(h21(gl_FragCoord.xy+uSeed)-.5)/255.;o=vec4(clamp(c,0.,1.),1.);}`;
export class Post{
  constructor(gl,W,H){this.gl=gl;this.W=W;this.H=H;const F=[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT];
    this.mips=[];let w=W,h=H;for(let i=0;i<8;i++){w=Math.max(2,w>>1);h=Math.max(2,h>>1);this.mips.push(target(gl,w,h,...F))}
    this.st=[target(gl,W>>2,H>>2,...F),target(gl,W>>2,H>>2,...F)];this.out=target(gl,W,H,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE);
    this.d=program(gl,FSQ,DOWN,'down');this.u=program(gl,FSQ,UP,'up');this.s=program(gl,FSQ,STREAK,'streak');this.c=program(gl,FSQ,COMP,'comp')}
  pass(t,p,u){const gl=this.gl;gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);gl.viewport(0,0,t.w,t.h);p.use(u);gl.drawArrays(gl.TRIANGLES,0,3)}
  run(src,P,seed){const gl=this.gl;gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);let s=src;
    this.mips.forEach((m,i)=>{this.pass(m,this.d,{uT:{tex:s.tex},uPx:[1/s.w,1/s.h],uFirst:i?0:1});s=m});
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(let i=this.mips.length-1;i>0;i--){const a=this.mips[i],b=this.mips[i-1];this.pass(b,this.u,{uT:{tex:a.tex},uPx:[1/a.w,1/a.h],uW:.92})}gl.disable(gl.BLEND);
    this.pass(this.st[0],this.s,{uT:{tex:src.tex},uPx:3.5/this.W,uFirst:1});this.pass(this.st[1],this.s,{uT:{tex:this.st[0].tex},uPx:16/this.W,uFirst:0});this.pass(this.st[0],this.s,{uT:{tex:this.st[1].tex},uPx:46/this.W,uFirst:0});
    this.pass(this.out,this.c,{uT:{tex:src.tex},uB:{tex:this.mips[0].tex},uS:{tex:this.st[0].tex},uRes:[this.W,this.H],uSeed:seed,...P})}
}
