import {program,FSQ,NOISE,basis} from './gl.js';
const HEAD=NOISE+`in vec2 uv;out vec4 o;uniform vec3 uEye,uF,uR,uU;uniform vec2 uTan,uJit,uRes;uniform float uT,uSeed;
vec3 ray(){vec2 q=uv*2.-1.+uJit;return normalize(uF+uR*q.x*uTan.x+uU*q.y*uTan.y);}
vec3 stars(vec3 d,float s,float dens,float sz){vec3 q=d*s,id=floor(q);vec3 c=vec3(0);vec3 r=h33(id);if(r.x<dens){vec3 p=fract(q)-.5-(h33(id+7.7)-.5)*.6;float g=exp(-dot(p,p)*sz);vec3 t=mix(vec3(1.,.62,.38),vec3(.62,.78,1.),r.y);c=mix(t,vec3(1),.45)*g*(.15+pow(r.z,9.)*5.);}return c;}
vec3 sky(vec3 d){vec3 c=stars(d,95.,.05,60.)+stars(d.yzx,170.,.05,34.)*.6+stars(d.zxy,42.,.03,240.)*1.6;
 float b=exp(-pow(dot(d,normalize(vec3(.35,.72,.6)))*3.2,2.));float n=fbm(d*3.4+2.,5),n2=fbm(d*8.+9.,4);
 c+=b*(vec3(.050,.034,.034)*smoothstep(.32,.75,n)+vec3(.022,.026,.045)*n2*smoothstep(.55,.3,n2+.1));return c;}
`;
const HOLE=HEAD+`uniform float uIn,uOut,uGain,uDop,uStars,uH;uniform vec4 uStar;
vec3 bb(float t){ // art-directed blackbody: ember -> coral -> white
 vec3 a=vec3(.55,.060,.012),b=vec3(1.,.27,.075),c=vec3(1.,.66,.36),d=vec3(1.,.93,.84);
 return t<.33?mix(a,b,t*3.):t<.66?mix(b,c,(t-.33)*3.):mix(c,d,min((t-.66)*3.,1.));}
vec4 disk(vec3 p,vec3 v){float r=length(p.xz);if(r<uIn*.84||r>uOut*1.12)return vec4(0);
 float ph=atan(p.z,p.x);float w=2.3*pow(r,-1.5);float a=ph+w*(uT*2.1+30.)+log(r)*1.7;vec2 cs=vec2(cos(a),sin(a));
 float big=fbm(vec3(r*.95+uT*.05,cs*1.5),4);float st=fbm(vec3(r*6.5,cs*2.6+3.),5);float fi=fbm(vec3(r*23.,cs*5.+9.),4);
 float e=smoothstep(uIn*.90,uIn*1.06,r)*smoothstep(uOut*1.10,mix(uIn,uOut,.38),r);
 float k=smoothstep(.30,.78,st*.55+fi*.30+big*.32);float lane=smoothstep(.36,.52,fbm(vec3(r*2.6,cs*1.1+17.),3));
 float d=e*mix(.10,1.,k)*mix(.35,1.,lane);
 float g=sqrt(max(1.-1.5/r,.02));vec3 vd=normalize(vec3(p.z,0.,-p.x))*sqrt(.5/max(r-1.,.4));float dop=1./(1.+dot(vd,normalize(v))*uDop);dop*=mix(1.,g,.5);
 float x=uIn/r;float t=pow(x,.80)*.90*mix(1.,dop,.6)*mix(.80,1.12,k);
 vec3 em=bb(clamp(t,0.,1.))*pow(dop,2.6)*uGain*(.05+2.9*pow(x,2.3))*mix(.25,1.7,k*k);
 float al=clamp(d*mix(1.05,.55,smoothstep(uIn*1.6,uOut,r)),0.,.97);
 if(uStar.z>.01){float dp=ph-uStar.y;dp=mod(dp+3.14159,6.28318)-3.14159;float back=mod(ph-uStar.y,6.28318);float hd=exp(-(dp*dp*r*r+(r-uStar.x)*(r-uStar.x))*9.);
  float rt=uStar.x+back*.16;float wd=.10+back*.07;float tl=exp(-pow((r-rt)/wd,2.))*exp(-back/uStar.w)*smoothstep(0.,.12,back)*(.55+.9*fi);
  vec3 sc=vec3(.86,.93,1.)*hd*13.+mix(vec3(1.,.90,.80),vec3(1.,.45,.18),clamp(back/uStar.w*.7,0.,1.))*tl*2.4;float sa=clamp(hd*2.+tl*1.2,0.,1.);
  em=em*(1.-sa)+sc*uStar.z*.62*pow(dop,1.5);al=max(al,sa);}
 return vec4(em,al);}
void main(){vec3 p=uEye,v=ray();float h2=dot(cross(p,v),cross(p,v));vec3 c=vec3(0);float T=1.;float jit=h21(gl_FragCoord.xy+uSeed*61.7);bool cap=false;
 for(int i=0;i<210;i++){float r2=dot(p,p),r=sqrt(r2);if(r<1.02){cap=true;break;}if(r>uOut*1.2+5.&&dot(p,v)>0.)break;
  float dt=clamp(.115*(r-.72),.03,3.5);float rr=length(p.xz);if(rr<uOut*1.2)dt=min(dt,max(abs(p.y)*.45,.22));if(i==0)dt*=.3+jit*.9;
  vec3 ac=-1.5*h2*p/(r2*r2*r);vec3 v1=v+ac*dt*.5;vec3 q=p+v1*dt;
  if(p.y*q.y<0.){vec3 m=mix(p,q,p.y/(p.y-q.y));vec4 k=disk(m,v1);c+=T*k.rgb*k.a;T*=1.-k.a*.93;}
  // thin glowing haze above the plane gives the disk body
  if(rr>uIn*.9&&rr<uOut&&abs(p.y)<1.6){float H=uH*(.05+.045*rr);float z=exp(-p.y*p.y/(H*H))*smoothstep(uIn*.9,uIn*1.3,rr)*smoothstep(uOut,uIn,rr);c+=T*z*dt*bb(clamp(uIn/rr*.72,0.,1.))*.42*uGain*pow(uIn/rr,1.5);T*=1.-min(z*dt*.10,.5);}
  p=q;float nr2=dot(p,p);vec3 a2=-1.5*h2*p/(nr2*nr2*sqrt(nr2));v=v1+a2*dt*.5;if(T<.012)break;}
 if(!cap)c+=T*sky(normalize(v))*uStars;
 o=vec4(c,1.);}`;
const PLANET=HEAD+`uniform vec3 uSun;uniform float uSunI,uCityL,uFl;
const float RA=1.022;
vec2 sph(vec3 o_,vec3 d,float r){float b=dot(o_,d),c=dot(o_,o_)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 optical(vec3 p,vec3 d,float L,int n){vec3 s=vec3(0);float dt=L/float(n);for(int i=0;i<n;i++){vec3 q=p+d*(float(i)+.5)*dt;float h=max(length(q)-1.,0.);s.x+=exp(-h/.0042)*dt;s.y+=exp(-h/.0014)*dt;s.z+=exp(-abs(h-.0075)/.0028)*dt;}return s;}
const vec3 BR=vec3(5.8,11.5,30.)*6.5;const float BM=30.;const vec3 BO=vec3(3.6,5.,.7)*1.1;
void main(){vec3 d=ray();vec2 g=sph(uEye,d,1.),a=sph(uEye,d,RA);vec3 c=vec3(0);bool hit=g.x>0.&&g.x<1e8;
 float mu=dot(d,uSun);
 if(!hit){c=sky(d)*.8;float disc=smoothstep(.99994,.999975,mu);c+=disc*vec3(1.,.93,.85)*uSunI*70.;c+=vec3(1.,.72,.5)*uSunI*(pow(max(mu,0.),1800.)*2.2+pow(max(mu,0.),180.)*.12);}
 else{vec3 p=uEye+d*g.x;vec3 n=p;float sl=dot(n,uSun);float day=smoothstep(-.06,.16,sl);
  float land=smoothstep(.49,.53,fbm(n*3.1+4.2,6));
  vec3 q=n*26.;float urb=smoothstep(.50,.78,fbm(q,4))*land;
  float tx=0.;for(int j=0;j<3;j++){float sc_=j==0?520.:j==1?980.:1700.;vec3 k=(j==1?n.zxy:n)*sc_;vec3 id=floor(k);vec3 h=h33(id+float(j)*17.);vec3 f=fract(k)-.5-(h-.5)*.7;tx+=step(.55,h.x)*exp(-dot(f,f)*20.)*(.4+3.*h.y*h.y*h.y);}
  float core=smoothstep(.62,.86,fbm(q,4))*land;float road=pow(1.-abs(2.*fbm(n*46.+3.,4)-1.),40.)*land;
  vec3 lights=(vec3(1.,.66,.34)*(urb*tx*1.5+road*tx*.9)+vec3(1.,.74,.46)*core*(.35+tx*1.6)+vec3(1.,.55,.24)*urb*.045)*(1.-day);
  vec3 cq=n*7.+vec3(uT*.012,0,0);float cl=smoothstep(.46,.74,fbm(cq+1.4*vec3(fbm(cq*1.7,3)),6));float cs=fbm(n*60.,4);cl*=.55+.6*cs;cl=clamp(cl,0.,1.);
  vec3 alb=mix(vec3(.006,.014,.030),vec3(.045,.042,.036),land);vec3 sc=mix(vec3(1.,.36,.14),vec3(1.,.95,.9),smoothstep(-.02,.30,sl));
  c=alb*sc*max(sl,0.)*3.;vec3 h=normalize(uSun-d);c+=(1.-land)*sc*pow(max(dot(n,h),0.),90.)*smoothstep(-.04,.06,sl)*2.4;
  c+=lights*uCityL*(1.-cl*.82);c=mix(c,sc*(max(sl+.05,0.)*2.8)+vec3(.0030,.0042,.0085)+lights*uCityL*.12,cl*.9);}
 // single scattering
 if(a.y>0.){float t0=max(a.x,0.),t1=hit?g.x:a.y;const int N=26;float dt=(t1-t0)/float(N);float j=h21(gl_FragCoord.xy+uSeed*37.);vec3 od=vec3(0),S=vec3(0),M=vec3(0);
  for(int i=0;i<N;i++){vec3 p=uEye+d*(t0+(float(i)+j)*dt);float h=max(length(p)-1.,0.);vec3 e=vec3(exp(-h/.0042),exp(-h/.0014),exp(-abs(h-.0075)/.0028))*dt;od+=e;
   vec2 s=sph(p,uSun,1.);float vis=(s.x>0.&&s.x<1e8)?exp(-(s.y-s.x)*9.):1.;vec2 l=sph(p,uSun,RA);vec3 ol=optical(p,uSun,l.y,6);
   vec3 tau=BR*(od.x+ol.x)+BM*1.1*(od.y+ol.y)+BO*(od.z+ol.z);vec3 at=exp(-tau)*vis;S+=at*e.x;M+=at*e.y;}
  float gg=.80;float pr=.0597*(1.+mu*mu),pm=.1194*((1.-gg*gg)*(1.+mu*mu))/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5));
  vec3 T=exp(-(BR*od.x+BM*1.1*od.y+BO*od.z));if(hit)T=mix(T,vec3(dot(T,vec3(.4,.4,.2))),.65);c=c*T+uSunI*15.*(S*BR*pr+M*BM*pm);
  c+=vec3(.10,.22,.13)*od.z*.10*(hit?.25:1.); }
 {vec2 s2=vec2(dot(uSun,uR)/uTan.x,dot(uSun,uU)/uTan.y)/max(dot(uSun,uF),.01);vec2 q=uv*2.-1.-s2;q.y*=uRes.y/uRes.x;float z=max(1.,.45/uTan.y);c+=uFl*(vec3(1.,.48,.26)*exp(-abs(q.y)*150./z)*exp(-abs(q.x)*1.1)*1.7+vec3(1.,.80,.62)*exp(-length(q)*7./z)*.55);}
 o=vec4(c,1.);}`;
const CLOUD=NOISE+`in vec2 uv;out vec4 o;uniform float uAmt,uZ,uAsp,uGlow,uBolt,uBoltS;uniform vec3 uLo,uHi;uniform vec2 uJit;
void main(){vec2 q=(uv*2.-1.)*vec2(uAsp,1.)+uJit;q.y-=.12;float r=length(q);float s=0.,w=0.,l=0.;
 for(int i=0;i<7;i++){float k=fract(float(i)/7.+uZ);float z=mix(4.6,.18,k);float f=smoothstep(0.,.25,k)*smoothstep(1.,.72,k);vec3 p=vec3(q*z*1.15+float(i)*13.7,float(i)*3.1+uZ*.4);
  float d=fbm(p,5);float d2=fbm(p+vec3(.10,.22,0.),4);s+=f*smoothstep(.40,.72,d);l+=f*smoothstep(.40,.72,d)*(.55+2.2*(d-d2));w+=f;}
 s/=w*.62;l/=w*.62;float a=clamp(smoothstep(1.-uAmt,1.35-uAmt*.95,s+uAmt*.45),0.,1.)*smoothstep(0.,.08,uAmt);if(uAmt>.97)a=1.;
 vec3 c=mix(uLo,uHi,clamp(l*.75+.12+.35*q.y,0.,1.4));c+=vec3(1.,.40,.18)*uGlow*smoothstep(1.6,0.,length(q-vec2(0.,-1.2)))*(.25+l);
 if(uBolt>.003){float sd=uBoltS*17.3;float y=q.y+.1;float pa=(fbm(vec3(y*1.5+sd,sd,1.),2)-.5)*1.5+(fbm(vec3(y*7.+sd,2.,sd),5)-.5)*.42+(uBoltS-1.)*.22;float ln=abs(q.x-pa);
  float y0=.35-uBoltS*.22;float pb=pa+(y0-y)*(uBoltS>.8&&uBoltS<1.5?.75:-.8)+(fbm(vec3(y*9.+sd,5.,sd),4)-.5)*.25*smoothstep(0.,.3,y0-y);float lb=abs(q.x-pb)+(y>y0?9.:0.);
  float vis=smoothstep(.95,.35,s);float br=(exp(-ln*230.)*2.6+exp(-ln*34.)*.30)+(exp(-lb*300.)*1.3+exp(-lb*40.)*.12)*smoothstep(.75,.1,y0-y);
  c+=uBolt*(vec3(.50,.64,1.)*(.05+1.5*l*l)*exp(-length(q-vec2(pa*.6,.15))*1.25)*1.1+vec3(.80,.88,1.)*br*(.25+.75*vis)*3.2);}
 o=vec4(c*a,a);}`;
const TV=`uniform vec4 uRect;out vec2 q;void main(){vec2 p=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);q=vec2(p.x,1.-p.y);gl_Position=vec4(uRect.xy+uRect.zw*(p*2.-1.),0.,1.);}`;
const TF=`in vec2 q;out vec4 o;uniform highp sampler2DArray uLeg;uniform float uLayer,uA,uSweep;uniform vec3 uCol;uniform vec4 uRect;
void main(){float a=texture(uLeg,vec3(q,uLayer)).r;float w=max(fwidth(a),.02);a=smoothstep(.5-w,.5+w,a);float g=smoothstep(uSweep+.22,uSweep-.10,1.-q.y);o=vec4(uCol*a*g,a*max(g,.0))*uA;}`;
export class Space{
  constructor(gl,leg){this.gl=gl;this.leg=leg;this.hole=program(gl,FSQ,HOLE,'hole');this.planet=program(gl,FSQ,PLANET,'planet');this.cloud=program(gl,FSQ,CLOUD,'cloud');this.text=program(gl,TV,TF,'text')}
  cam(dst,c,s){const ty=Math.tan(c.fov*Math.PI/360),b=basis(c.eye,c.target,c.roll||0,c.up);return{uEye:c.eye,uF:b.f,uR:b.r,uU:b.u,uTan:[ty*dst.w/dst.h,ty],uJit:[(s.aa[0]-.5)*2.2/dst.w,(s.aa[1]-.5)*2.2/dst.h],uRes:[dst.w,dst.h],uSeed:s.t}}
  full(dst,p,u){const gl=this.gl;gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fbo);gl.viewport(0,0,dst.w,dst.h);gl.disable(gl.DEPTH_TEST);p.use(u);gl.drawArrays(gl.TRIANGLES,0,3)}
  drawHole(dst,S,s){this.gl.disable(this.gl.BLEND);this.full(dst,this.hole,{...this.cam(dst,S.cam,s),...S.u})}
  drawPlanet(dst,S,s){this.gl.disable(this.gl.BLEND);this.full(dst,this.planet,{...this.cam(dst,S.cam,s),...S.u})}
  drawCloud(dst,u,s){const gl=this.gl;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);this.full(dst,this.cloud,{...u,uAsp:dst.w/dst.h,uJit:[(s.aa[0]-.5)*2/dst.w,(s.aa[1]-.5)*2/dst.h]});gl.disable(gl.BLEND)}
  glyphs(dst,list,s){const gl=this.gl;gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fbo);gl.viewport(0,0,dst.w,dst.h);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);const j=[(s.aa[0]-.5)*2/dst.w,(s.aa[1]-.5)*2/dst.h];
    for(const g of list){this.text.use({uRect:[g.x+j[0],g.y+j[1],g.s,g.s*dst.w/dst.h],uLeg:{tex:this.leg,target:gl.TEXTURE_2D_ARRAY},uLayer:g.layer,uA:g.a,uSweep:g.sweep??1.3,uCol:g.col});gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}gl.disable(gl.BLEND)}
}
