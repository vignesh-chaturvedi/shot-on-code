"""Players for the soundtrack: tuned drums, bass, swells, plus real CC0 recordings lined up on their loudest instant."""
import numpy as np,subprocess as sp,json,os
from numba import njit
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve,resample_poly,resample
SR=48000; TAU=2*np.pi; R=np.random.default_rng(5)
def T(d): return np.arange(int(d*SR))/SR
def nz(d): return R.standard_normal(int(d*SR))
def f(m): return 440*2**((m-69)/12)
def bp(x,a,b,o=2): return sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x,axis=0)
def lp(x,a,o=2): return sosfilt(butter(o,a,'low',fs=SR,output='sos'),x,axis=0)
def hp(x,a,o=2): return sosfilt(butter(o,a,'high',fs=SR,output='sos'),x,axis=0)
def fade(x,a=.002,b=.01):
    x=np.array(x,float); n=len(x); i=max(1,min(n,int(a*SR))); j=max(1,min(n,int(b*SR))); r=np.ones(n); r[:i]=np.linspace(0,1,i); r[-j:]*=np.linspace(1,0,j); return x*(r if x.ndim==1 else r[:,None])
def sat(x,d): return np.tanh(x*d)/np.tanh(d)
@njit(cache=True)
def svf(x,fc,q,mode):
    y=np.empty_like(x); a=0.;b=0.
    for i in range(len(x)):
        g=np.tan(np.pi*min(fc[i],20000.)/48000.); k=1/q; a1=1/(1+g*(g+k)); a2=g*a1; a3=g*a2; v3=x[i]-b; v1=a1*a+a2*v3; v2=b+a2*a+a3*v3; a=2*v1-a; b=2*v2-b; y[i]=v2 if mode==0 else (v1*k if mode==1 else x[i]-k*v1-v2)
    return y
def saw(fr,d,ph=0.):
    n=int(d*SR); fr=np.broadcast_to(np.asarray(fr,float),(n,)); p=(ph+np.cumsum(fr)/SR)%1; dt=fr/SR; s=2*p-1; a=p<dt; s[a]-=-(p[a]/dt[a]-1)**2; b=p>1-dt; s[b]-=((p[b]-1)/dt[b]+1)**2; return s
def ir(d,damp,seed,pre=.01,lo=140):
    r=np.random.default_rng(seed); n=int(d*SR); t=np.arange(n)/SR; o=np.zeros((n,2))
    for c in range(2):
        w=r.standard_normal(n)
        for a,b,k in ((lo,500,1.),(500,2000,.9),(2000,6000,damp),(6000,14000,damp**2.4)): o[:,c]+=sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),w)*10**(-3*t/(d*k))
    o=np.concatenate([np.zeros((int(pre*SR),2)),o]); return o/np.sqrt((o**2).sum()/2)
ROOM=ir(.5,.6,2,.004,220); HALL=ir(3.4,.5,1,.02); BIG=ir(6.,.42,3,.035)
# ---------- drums and low end ----------
def kick(v=1.,d=.5,f1=46): t=T(d); return fade(sat(np.sin(TAU*np.cumsum(f1+150*np.exp(-t*38)+55*np.exp(-t*9))/SR)*np.exp(-t*7.)*2.1,2.2)+.30*bp(nz(d),900,5000)*np.exp(-t*220)+.28*np.sin(TAU*182*t)*np.exp(-t*34),.0003,.06)*v
def sub808(m,d,v=1.,dr=1.7): t=T(d); fr=f(m)*(1+1.6*np.exp(-t*42)); s=np.sin(TAU*np.cumsum(fr)/SR)*np.exp(-t*(1.5/d)); return fade(sat(s*dr,1.8)+.18*sat(s*4,3.),.001,.05)*v
def snare(v=1.): d=.4; t=T(d); return fade(sat(np.sin(TAU*np.cumsum(190+110*np.exp(-t*50))/SR)*np.exp(-t*20)+1.2*bp(nz(d),1000,7200)*np.exp(-t*16)+.8*bp(nz(d),300,1400)*np.exp(-t*30),1.6),.0003,.05)*.8*v
def clap():
    o=np.zeros(int(.3*SR))
    for k,t0 in enumerate((0,.009,.019,.028)): n=int(.27*SR); x=bp(R.standard_normal(n),700,4000)*np.exp(-np.arange(n)/SR*(34 if k==3 else 150)); i=int(t0*SR); o[i:i+n]+=x[:len(o)-i]
    return fade(o,.0003,.05)
def tick(p=1.,d=.05): t=T(d); return fade((np.sin(TAU*1450*p*t)*.6+np.sin(TAU*2300*p*t)*.35+np.sin(TAU*520*p*t)*.6)*np.exp(-t*105)+.4*bp(nz(d),900,5200)*np.exp(-t*300),.0003,.01)
def hat(op=False): d=.16 if op else .045; t=T(d); return fade(bp(nz(d),6200,11500,3)*np.exp(-t*(22 if op else 100)),.0003,.01)
def hit(v=1.,m=26): # the big one: drop, body, dust, air
    d=3.2; t=T(d); s=sat(np.sin(TAU*np.cumsum(f(m)*(1+3.2*np.exp(-t*13)))/SR)*np.exp(-t*1.5)*1.9,2.3); w=np.stack([nz(d),nz(d)],1); b=bp(w,70,480)*np.exp(-t*5.5)[:,None]*1.7+bp(w,350,2800)*np.exp(-t*15)[:,None]*.9+bp(w,2500,9000)*np.exp(-t*24)[:,None]*.35; return fade(s[:,None]+b,.0005,.7)*v
def braam(m,d=1.6,v=1.,op=1800):
    t=T(d); o=np.zeros((len(t),2)); e=np.minimum(t/.03,1)*np.exp(-np.maximum(t-.22,0)*1.8); fc=130+op*np.minimum(t/.06,1)*np.exp(-t*2.1)
    for s_,a in ((-12,.9),(0,1.),(.09,.8),(-.08,.8),(7,.5),(12,.45),(12.1,.35)): s=saw(f(m+s_)*(1+.002*np.sin(TAU*5.1*t+s_)),d,R.random()); p=R.uniform(.25,.75); o+=a*np.stack([s*(1-p),s*p],1)
    o=sat(o*.5,1.9)
    for c in range(2): o[:,c]=svf(o[:,c],fc,1.1,0)
    return fade(sat(o*e[:,None]*1.5,1.3),.004,.2)*v
def pad(ns,d,a=.4,r=.6,cut=1400):
    t=T(d); o=np.zeros((len(t),2))
    for m in ns:
        for k in range(5): s=saw(f(m+.10*(k-2)/2)*(1+.0012*np.sin(TAU*(.3+.13*k)*t+k)),d,R.random()); p=.5+.8*(k-2)/5; o+=np.stack([s*(1-p),s*p],1)/len(ns)**.6/3
    fc=cut*(1+.15*np.sin(TAU*.21*t)); 
    for c in range(2): o[:,c]=svf(o[:,c],fc,.8,0)
    return o*(np.minimum(t/a,1)**1.4*np.clip((d-t)/r,0,1)**1.3)[:,None]
def choir(ns,d,a=.6,r=.8):
    o=pad(ns,d,a,r,5000); w=np.zeros_like(o)
    for fq,b,g in ((430,120,1.),(820,150,.75),(2550,260,.18)): w+=g*bp(o,fq-b/1.2,fq+b/1.2,1)
    return w*1.8
def bass(m,d,cut=900,v=1.): t=T(d); s=saw(f(m),d)*.6+saw(f(m+.08),d)*.5; x=svf(s,110+cut*np.exp(-t*8)+cut*.18,1.3,0)+.75*np.sin(TAU*f(m)*t); return fade(sat(x*1.25,1.5),.003,.02)*v
def pluck(m,d=.5,v=1.,cut=2200): # soft synth pluck for the spiral
    t=T(d); s=saw(f(m),d)*.5+saw(f(m+12.05),d)*.25+saw(f(m-.07),d)*.45; return fade(svf(s,180+cut*np.exp(-t*13),1.6,0)*np.exp(-t*5.5),.002,.05)*v
def swell(d,f0,f1,pw=2.6,q=1.1): t=T(d); u=t/d; return fade(np.stack([svf(nz(d),f0*(f1/f0)**(u**1.3),q,1) for _ in (0,1)],1)*(u**pw)[:,None]*1.7,.01,.004)
def whoosh(d,f0,f1,peak=.6,q=1.1,p0=-.6,p1=.6):
    t=T(d); u=t/d; e=np.where(u<peak,u/peak,(1-u)/(1-peak))**2.2; fc=f0*(f1/f0)**np.where(u<peak,u/peak,1-(u-peak)*.8); s=svf(nz(d),fc,q,1)*1.8*e; a=(np.interp(u,[0,1],[p0,p1])+1)*np.pi/4; return fade(np.stack([s*np.cos(a),s*np.sin(a)],1),.004,.01)
# ---------- real recordings ----------
_c={}
def rec(name,pre=.02,d=.5,lo=60,hi=9000,rate=1.,at='peak',rel=.08):
    """returns (sound, seconds from its start to the instant that should land on the cut)"""
    k=(name,rate)
    if k not in _c:
        a=np.frombuffer(sp.run(['ffmpeg','-v','error','-i','audio/raw/%s.mp3'%name,'-ac','2','-ar',str(int(SR/rate)),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(float); _c[k]=a/np.abs(a).max()
    a=_c[k]; m=np.abs(a).max(1); e=np.sqrt(np.convolve(m**2,np.ones(240)/240,'same')); p=int(np.argmax(e)); 
    if at=='on': p=int(np.argmax(e>e.max()*.35))
    elif not isinstance(at,str): p=int(at*SR)
    i=max(0,p-int(pre*SR)); x=a[i:i+int((pre+d)*SR)]; x=hp(lp(x,hi),lo); return fade(x/np.abs(x).max(),min(.004,pre*.5+.0005),rel),(p-i)/SR
