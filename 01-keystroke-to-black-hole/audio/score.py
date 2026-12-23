"""Score + sound design for the reel. Everything is synthesised; every hit is placed on the picture's own event times."""
import numpy as np, soundfile as sf, sys
from numba import njit
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
SR=48000; DUR=25.5; N=int(SR*DUR); rng=np.random.default_rng(56); TAU=2*np.pi
def T(d): return np.arange(int(d*SR))/SR
def st(): return np.zeros((N,2))
def nz(d): return rng.standard_normal(int(d*SR))
def f(m): return 440*2**((m-69)/12)
def bp(x,a,b,o=2): return sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x,axis=0)
def lp(x,a,o=2): return sosfilt(butter(o,a,'low',fs=SR,output='sos'),x,axis=0)
def hp(x,a,o=2): return sosfilt(butter(o,a,'high',fs=SR,output='sos'),x,axis=0)
def put(buf,x,t,g=1.,pan=0.):
    i=int(round(t*SR)); x=np.asarray(x)
    if x.ndim==1: a=(pan+1)*np.pi/4; x=np.stack([x*np.cos(a),x*np.sin(a)],1)*1.0
    if i<0: x=x[-i:]; i=0
    k=min(len(x),N-i)
    if k>0: buf[i:i+k]+=x[:k]*g
def fade(x,a=.002,b=.01):
    x=np.array(x,float); n=len(x); i=max(1,int(a*SR)); j=max(1,int(b*SR)); r=np.ones(n); r[:i]=np.linspace(0,1,i)**1.; r[-j:]*=np.linspace(1,0,j)
    return x*(r if x.ndim==1 else r[:,None])
def env(pts):
    t=np.array([p[0] for p in pts]); v=np.array([p[1] for p in pts]); return np.interp(np.arange(N)/SR,t,v)
@njit(cache=True)
def svf(x,fc,q,mode):
    y=np.empty_like(x); a=0.;b=0.
    for i in range(len(x)):
        g=np.tan(np.pi*min(fc[i],20000.)/48000.); k=1/q; a1=1/(1+g*(g+k)); a2=g*a1; a3=g*a2
        v3=x[i]-b; v1=a1*a+a2*v3; v2=b+a2*a+a3*v3; a=2*v1-a; b=2*v2-b
        y[i]=v2 if mode==0 else (v1*k if mode==1 else x[i]-k*v1-v2)
    return y
def saw(fr,d,ph=0.):
    n=int(d*SR); fr=np.broadcast_to(np.asarray(fr,float),(n,)); p=(ph+np.cumsum(fr)/SR)%1; dt=fr/SR; s=2*p-1
    a=p<dt; s[a]-=-(p[a]/dt[a]-1)**2*1.0; b=p>1-dt; s[b]-=((p[b]-1)/dt[b]+1)**2; return s
def ir(d,damp,seed,pre=.012,lo=120):
    r=np.random.default_rng(seed); n=int(d*SR); t=np.arange(n)/SR; o=np.zeros((n,2))
    for c in range(2):
        w=r.standard_normal(n)
        for a,b,k in ((lo,500,1.),(500,2000,.9),(2000,6000,damp),(6000,15000,damp**2.4)): o[:,c]+=sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),w)*10**(-3*t/(d*k))
    o=np.concatenate([np.zeros((int(pre*SR),2)),o]); return o/np.sqrt((o**2).sum()/2)
HALL=ir(4.2,.55,1,.022); ROOM=ir(.55,.7,2,.004,200); SPACE=ir(6.5,.40,3,.04)
def verb(x,h): return fftconvolve(x,h,axes=0)[:N]
def sat(x,d): return np.tanh(x*d)/np.tanh(d)

# ---------- instruments ----------
def key(size=1.,bright=1.,up=True,seed=None):
    """mechanical switch: stem click, bottom-out into the case, softer return"""
    r=np.random.default_rng(seed) if seed is not None else rng; d=.26; t=T(d); o=np.zeros(len(t))
    def hit(t0,g,b):
        tt=np.clip(t-t0,0,None); on=(t>=t0); x=np.zeros(len(t))
        for fq,dc,a in ((172,38,1.0),(318,55,.7),(560,75,.5),(1240,130,.34*b),(2380,190,.30*b),(3900,260,.22*b)):
            fq=fq*r.uniform(.94,1.06)/size**.55; x+=a*np.sin(TAU*fq*tt+r.uniform(0,.6))*np.exp(-tt*dc/size**.5)
        n=r.standard_normal(len(t)); x+=1.1*b*bp(n,1800,9000)*np.exp(-tt*520)+.6*bp(n,300,1500)*np.exp(-tt*150)
        return x*on*g
    o+=hit(0,.30,1.3*bright)+hit(.011,1.,bright)
    if up: o+=hit(.098+r.uniform(0,.012),.26,1.2*bright)
    return fade(o,.0004,.03)*.5
def boom(d=2.2,f0=120,f1=33,k=9,drive=2.2):
    t=T(d); fr=f1+(f0-f1)*np.exp(-t*k); s=np.sin(TAU*np.cumsum(fr)/SR)*np.exp(-t*(2.6/d))
    return fade(sat(s,drive),.001,.2)
def crack(d=.5): t=T(d); n=nz(d); return fade(bp(n,900,9000)*np.exp(-t*34)+.8*bp(n,120,900)*np.exp(-t*17),.0004,.05)
def metal(d=3.,base=61,seed=5):
    r=np.random.default_rng(seed); t=T(d); o=np.zeros((len(t),2))
    for i in range(26):
        fq=base*(1+i*1.37+r.uniform(-.2,.4)); a=r.uniform(.3,1)/(1+i*.22); s=np.sin(TAU*fq*t+r.uniform(0,6))*np.exp(-t*(1.1+i*.22)); p=r.uniform(.2,.8); o+=a*np.stack([s*(1-p),s*p],1)
    return fade(o,.001,.3)*.4
def impact(g=1.): # layered trailer hit
    d=3.2; o=np.zeros((int(d*SR),2)); b=boom(2.8,150,31,11,2.6); o[:len(b)]+=b[:,None]*1.0; c=crack(); o[:len(c)]+=c[:,None]*.75; m=metal(3.,58,int(g*100)); o[:len(m)]+=m*.30
    t=T(1.6); n=np.stack([nz(1.6),nz(1.6)],1); o[:len(t)]+=lp(n,240)*np.exp(-t*3.2)[:,None]*1.8; return o*g
def braam(root,d=1.9,g=1.,open_=2600):
    t=T(d); o=np.zeros((len(t),2)); e=np.minimum(t/.035,1)*np.exp(-np.maximum(t-.25,0)*1.55); fc=140+open_*np.minimum(t/.07,1)*np.exp(-t*1.9)
    for semi,a in ((-12,.9),(0,1.),(.09,.8),(-.08,.8),(7,.55),(12,.5),(12.1,.4),(19,.20)):
        fr=f(root+semi)*(1+.0022*np.sin(TAU*5.2*t+semi)); s=saw(fr,d,rng.random()); p=rng.uniform(.25,.75); o+=a*np.stack([s*(1-p),s*p],1)
    o=sat(o*.55,1.9)
    for c in range(2): o[:,c]=svf(o[:,c],fc,1.15,0)
    gr=1+.35*np.sin(TAU*f(root-12)*.5*t); return fade(sat(o*e[:,None]*gr[:,None]*1.5,1.3),.004,.2)*g
def kick(): t=T(.42); fr=44+150*np.exp(-t*42); return fade(sat(np.sin(TAU*np.cumsum(fr)/SR)*np.exp(-t*8.5),2.)+.22*bp(nz(.42),2000,8000)*np.exp(-t*260),.0004,.05)
def taiko(p=1.):
    d=.9; t=T(d); fr=(62+58*np.exp(-t*26))*p; s=np.sin(TAU*np.cumsum(fr)/SR)*np.exp(-t*5.2)+.5*np.sin(TAU*np.cumsum(fr*1.62)/SR)*np.exp(-t*10); n=bp(nz(d),140,1400)*np.exp(-t*30)*.8+bp(nz(d),1500,5200)*np.exp(-t*75)*.35
    return fade(sat(s*1.1+n,1.5),.0005,.1)
def snare(): d=.4; t=T(d); return fade(bp(nz(d),700,8800)*np.exp(-t*20)*.9+np.sin(TAU*np.cumsum(185+90*np.exp(-t*50))/SR)*np.exp(-t*24)*.8+bp(nz(d),2500,12000)*np.exp(-np.abs(t-.012)*120)*.5,.0004,.05)
def hat(op=False): d=.22 if op else .05; t=T(d); return fade(hp(nz(d),7200,4)*np.exp(-t*(16 if op else 95)),.0003,.01)
def whoosh(d,f0,f1,peak=.6,q=1.6,p0=0,p1=0,air=.3):
    t=T(d); u=t/d; c=np.where(u<peak,u/peak,(1-u)/(1-peak)); e=np.clip(c,0,1)**2.2; fc=f0*(f1/f0)**np.where(u<peak,u/peak,1-(u-peak)*.8); n=nz(d); s=svf(n,fc,q,1)*1.6+air*hp(n,5000)*e
    s=s*e; a=(np.interp(u,[0,1],[p0,p1])+1)*np.pi/4; return fade(np.stack([s*np.cos(a),s*np.sin(a)],1),.004,.01)
def riser(d,f0=200,f1=9000,q=1.2,pw=2.4,tone=None):
    t=T(d); u=t/d; o=[]
    for c in range(2): o.append(svf(nz(d),f0*(f1/f0)**(u**1.3),q,1)*1.5)
    o=np.stack(o,1)
    if tone:
        for semi in (0,7,12): s=saw(f(tone+semi)*2**(u**2*1.0),d,rng.random()); o+=.18*svf(s,300+5200*u**2,1.,0)[:,None]
    return fade(o*(u**pw)[:,None],.01,.004)
def voice(notes,d,a=.4,r=.6,cut=1400,det=.10,width=.8,mv=.15):
    t=T(d); o=np.zeros((len(t),2))
    for m in notes:
        for k in range(5):
            s=saw(f(m+det*(k-2)/2)*(1+.0012*np.sin(TAU*(.3+.13*k)*t+k)),d,rng.random()); p=.5+width*(k-2)/5; o+=np.stack([s*(1-p),s*p],1)/len(notes)**.6/3
    fc=cut*(1+mv*np.sin(TAU*.21*t)); 
    for c in range(2): o[:,c]=svf(o[:,c],fc,.8,0)
    e=np.minimum(t/a,1)**1.4*np.clip((d-t)/r,0,1)**1.3; return o*e[:,None]
def choir(notes,d,a=.8,r=1.):
    o=voice(notes,d,a,r,5200,.16,.9); w=np.zeros_like(o)
    for fq,b,g in ((430,120,1.),(820,150,.75),(2550,260,.22),(3300,320,.12)): w+=g*bp(o,fq-b/1.2,fq+b/1.2,1)
    return w*1.7
def organ(m,d,a=.006,r=.05,br=.5):
    t=T(d); s=np.zeros(len(t)); fr=f(m)
    for h,g in ((.5,.5),(1,1.),(1.5,.28),(2,.6),(3,.32*br),(4,.30*br),(6,.13*br),(8,.10*br)): s+=g*np.sin(TAU*fr*h*t+.0035*fr*h*np.sin(TAU*5.6*t)/5.6)
    return s*np.minimum(t/a,1)*np.clip((d-t)/r,0,1)*.28
def bell(m,d=2.6): t=T(d); fr=f(m); return fade(sum(g*np.sin(TAU*fr*h*t)*np.exp(-t*k) for h,g,k in((1,1.,1.7),(2.76,.42,3.2),(5.4,.22,6.),(8.93,.1,11.),(.5,.25,1.4))),.002,.3)*.35

# ---------- buses ----------
dry=st();room=st();hall=st();space=st();music=st();sub=st()
def both(x,t,g=1.,pan=0.,h=0.,r=0.): put(dry,x,t,g,pan); h and put(hall,x,t,g*h,pan); r and put(room,x,t,g*r,pan)

# A. keyboard 0.0 - 3.0 ------------------------------------------------------
both(whoosh(.95,260,2600,.34,1.2,-.7,.5,.25),-.12,.55,h=.25); put(sub,boom(1.5,82,36,7,1.6),0,.50)
for i in range(15): both(key(1.,1.1,False,i),.0+i*.0345+rng.uniform(0,.006),.24+.05*(i%3==0),-.7+1.3*i/14,h=.06,r=.35)
TY=[(.50,-.12),(.625,.12),(1.0,-.45),(1.125,-.27),(1.25,-.1),(1.375,.1),(1.5,.27),(1.625,.45)]
for i,(t,p) in enumerate(TY): both(key(1.15,1.,True,40+i),t,1.25,p,h=.13,r=.55); put(sub,boom(.30,95,58,24,1.2),t,.20)
drone=voice([26,38,45],3.05,.6,.12,300,.12,.7); put(music,drone,0,.55); put(music,voice([62,69],2.0,1.3,.08,900,.06,.9),.95,.10)
for t in (2.0,2.25,2.5): both(taiko(.9),t,.30+.12*(t-2),0,h=.5)
both(riser(1.05,300,8000,1.3,2.6,38),1.84,.62,h=.12); both(whoosh(.60,300,3000,.70,1.3,-.2,.5),2.32,.60,h=.10)
# breath before the press
E0=3.0
both(key(3.4,.8,True,99),E0,1.9,.08,h=.4,r=.5); both(impact(1.0),E0,1.0,h=.42); put(music,braam(26,2.1,.95,2400),E0,.62); put(hall,braam(26,1.4,.8),E0,.25); put(sub,boom(2.6,140,30,6,2.4),E0,.85)
# B. keys climb into towers ---------------------------------------------------
for i in range(190):
    u=rng.random()**.8; t=3.08+u*2.1; both(key(rng.uniform(1.6,4.2),.55,False,200+i),t,.20*(1-u*.55),rng.uniform(-.95,.95),h=.35,r=.2)
t=T(2.4); gr=np.stack([nz(2.4),nz(2.4)],1); gr=lp(gr,150)*2.6+bp(gr,150,420)*.6; gr*=(np.minimum(t/.25,1)*np.exp(-np.maximum(t-1.,0)*2.1)*(1+.5*np.sin(TAU*13*t)))[:,None]; both(gr,3.05,.52,h=.2)
both(riser(1.5,120,3400,1.1,1.6,26),3.5,.42,h=.2)
for k,(t,p) in enumerate(((3.5,.95),(3.75,1.1),(4.0,.9),(4.25,1.1),(4.5,1.),(4.625,1.1),(4.75,1.2),(4.875,1.3))): both(taiko(p),t,.52+.03*k,(-1)**k*.35,h=.35)
both(whoosh(1.0,2400,240,.45,1.1,0,0,.35),4.35,.62,h=.2)
STARPASS=[(15.85,-.8,1.),(17.55,.8,1.3),(18.0,-.6,1.6),(18.4,.6,2.),(18.75,-.6,2.4)]
kicks=[]
def groove(t0,t1,fill=False):
    t=t0
    while t<t1-1e-6:
        b=round((t-t0)*2*4)%4; q=int(round((t-t0)/.125))
        if q%4==0: put(dry,kick(),t,1.05); kicks.append(t)
        if q%8==4: both(snare(),t,.66,0,h=.34,r=.2)
        both(hat(q%4==2),t,(.26 if q%4==2 else .15+.04*(q%2)),.25*(-1)**q)
        if q%16 in (3,6,11,14): both(taiko(1.18),t,.36,.4*(-1)**q,h=.3)
        t+=.125
def ostinato(t0,t1,root,pat=(0,0,12,0,0,10,0,12,0,0,12,0,7,0,10,12),cut=(420,1500)):
    i=0;t=t0
    while t<t1-1e-6:
        u=(t-t0)/max(t1-t0,1e-6); d=.125; tt=T(d); m=root+pat[i%16]; s=saw(f(m),d,0)+.7*saw(f(m)*1.006,d,.4)+.8*np.sin(TAU*f(m-12)*tt); fc=(cut[0]+(cut[1]-cut[0])*u)*(1+2.2*np.exp(-tt*26)); s=sat(svf(s,fc,1.7,0)*.7,1.6)*np.clip((d-tt)/.03,0,1)*np.minimum(tt/.003,1); put(music,s,t,.70*(1. if i%4==0 else .78),.12*(-1)**i); t+=.125;i+=1
groove(5.0,6.875); ostinato(5.0,7.0,38,cut=(520,2300)); put(music,voice([50,57,62,65],2.0,.05,.1,1500,.14,.9),5.0,.26)
both(impact(.7),5.0,.50,h=.3)
for t,p in ((5.42,-1),(5.74,1),(6.06,-1),(6.48,1),(6.79,-1)): both(whoosh(.34,500,3600,.5,1.5,p*.9,-p*.9,.5),t-.17,.62,h=.18)
sw=whoosh(1.5,320,1700,.55,2.2,0,0,.2); tt=T(1.5); a=(np.sin(TAU*tt/1.15)+1)*np.pi/4; m=sw.sum(1)*.7; both(np.stack([m*np.cos(a),m*np.sin(a)],1),5.1,.50,h=.2)
for i,t in enumerate((6.75,6.8125,6.875,6.9375)): both(snare(),t,.24+.07*i,0,h=.3)
# plaza: windows slam on
def relay(seed): r=np.random.default_rng(seed); d=.16; t=T(d); return fade(sum(np.sin(TAU*q*t)*np.exp(-t*k) for q,k in((120,40),(690*r.uniform(.9,1.1),90),(1870,150)))*.6+bp(r.standard_normal(len(t)),1500,7000)*np.exp(-t*190)*1.2+.12*np.sign(np.sin(TAU*100*t))*np.exp(-t*22),.0004,.02)
both(impact(.9),7.25,.95,h=.55); put(music,braam(34,1.7,.9,2200),7.25,.50); put(sub,boom(1.7,110,32,8,2.),7.25,.55); both(relay(1),7.235,.8,-.3,h=.5); both(relay(2),7.335,.8,.3,h=.5)
both(impact(.6),7.5,.55,h=.5)
for i in range(7): both(relay(10+i),7.465+i*.054,.62,-.6+.2*i,h=.4)
tt=T(1.6); buzz=sum(np.sin(TAU*100*h*tt)/h for h in (1,2,3,5,7))*(1+.4*np.sign(np.sin(TAU*17*tt))*np.exp(-tt*4)); both(fade(buzz*np.minimum(tt/.05,1),.02,.4),7.3,.030)
put(music,voice([46,53,58,62,65],1.9,.03,.15,1900,.14,.9),7.25,.30); groove(8.0,9.0); ostinato(8.0,9.0,34,cut=(700,1500))
# climb
ostinato(9.0,10.5,36,cut=(900,4200)); put(music,voice([48,55,60,64,67],1.75,.05,.5,2400,.15,.95),9.0,.30)
for i in range(4): put(dry,kick(),9+i*.5*(1),.72); kicks.append(9+i*.5)
n=0;t=9.0
while t<10.45: both(snare(),t,.12+.26*((t-9)/1.5)**1.5,.2*(-1)**n,h=.3); t+=.25 if t<9.5 else .125 if t<10 else .0625; n+=1
both(riser(1.75,240,11000,1.1,1.9,48),8.75,.78,h=.25); both(whoosh(1.5,300,4200,.8,1.1,-.2,.2,.7),9.0,.8,h=.3)
# cloud: wind only
tt=T(2.0); w=np.stack([svf(nz(2.),900+500*np.sin(TAU*.9*tt+c),.9,1) for c in (0,2)],1)*(np.interp(tt,[0,.3,.9,2.],[0,1.,.55,0.]))[:,None]; both(w,10.3,.55,h=.5)
# C. orbit -------------------------------------------------------------------
put(space,boom(2.5,70,34,4,1.2),11.0,.45); put(sub,boom(2.8,60,36.7,3,1.2),11.0,.30)
put(music,voice([31,43],3.1,.8,.5,240,.08,.4),11.0,.55); put(space,voice([55,62,65,69,74],2.9,1.05,.7,1700,.14,.95),11.05,.34); put(space,choir([62,69,74,77],2.3,.9,.6),11.7,.42)
put(space,bell(86,3.),12.0,.40,0); put(sub,boom(1.6,64,38,5,1.2),12.0,.42)
for i,m in enumerate((74,77,81,86)): put(space,bell(m,2.),12.0+i*.0625,.26,-.5+.33*i); put(dry,bell(m,.9),12.0+i*.0625,.10,-.5+.33*i)
for i,m in enumerate((74,79,81,89)): put(space,bell(m,2.),12.5+i*.0625,.26,-.5+.33*i); put(dry,bell(m,.9),12.5+i*.0625,.10,-.5+.33*i)
x=metal(2.2,52,8)[::-1]; put(hall,x,13.98-2.2,.55); both(riser(1.1,150,10000,1.2,2.8,38),12.88,.85,h=.15); both(whoosh(.62,240,5200,.93,1.2,0,0,.6),13.38,.95)
# D. black hole ----------------------------------------------------------------
both(impact(1.0),14.0,1.08,h=.6); put(music,braam(26,2.6,1.,3000),14.0,.85); put(hall,braam(26,1.8,.9,1800),14.0,.40); put(sub,boom(3.2,130,29,4,2.6),14.0,.95)
prog=[(14.,16.,[38,45,50,53,57],26),(16.,18.,[34,46,53,58,62],34),(18.,19.,[41,48,53,57,65],29),(19.,20.32,[36,48,55,64,67],24)]
arp=[0,2,4,3,5,4,2,3]
for a0,a1,ch,rt in prog:
    d=a1-a0; g=.15+.10*(a0-14)/5; put(music,voice(ch,d+.12,.12,.14,900+420*(a0-14),.15,.95),a0,.24+.05*(a0-14)/4); put(hall,choir([c+12 for c in ch[1:]],d+.2,.25,.3),a0,.34+.10*(a0-14)/4); put(sub,fade(sat(np.sin(TAU*f(rt if rt>=26 else rt+12)*T(d)),1.4),.02,.06),a0,.34)
    notes=sorted([c+12 for c in ch]+[ch[0]+24+0, ch[2]+24]); i=0; t=a0
    while t<a1-1e-6:
        m=notes[arp[i%8]%len(notes)]; o=organ(m,.24,br=.35+.6*(t-14)/6); put(music,o,t,g*1.5,.35*np.sin(i*.8)); put(space,o,t,g*.55,-.35*np.sin(i*.8)); t+=.125; i+=1
for t in (16.0,18.0,19.0): both(impact(.8),t,.55+.08*(t-16),h=.45)
put(music,braam(34,1.9,.9,2600),16.0,.52); put(music,braam(29,1.0,.9,3000),18.0,.55); put(music,braam(24+12,1.2,.95,3600),19.0,.55)
k=0;t=16.0
while t<20.2:
    q=int(round((t-16)/.125))
    if q%4==0: put(dry,kick(),t,.50+.05*(t-16)); kicks.append(t)
    if q%8 in (3,6): both(taiko(1.),t,.36,.5*(-1)**q,h=.35)
    if t>=18 and q%2==0: both(taiko(1.35),t,.24,.3*(-1)**(q//2),h=.3)
    if t>=17: put(dry,hat(),t,.07+.02*(t-17),.3*(-1)**q)
    t+=.125
for t0,p0,k0 in STARPASS: both(whoosh(.62,240*k0,1500*k0,.5,1.7,p0,-p0,.35),t0-.31,.62,h=.25)
# endless rise + orbiting mass
d=3.4; tt=T(d); sh=np.zeros(len(tt))
for k in range(7): p=(k/7+tt/d*.72)%1; sh+=np.sin(TAU*np.cumsum(55*2**(p*6))/SR)*np.sin(np.pi*p)**2
put(music,sh*np.interp(tt,[0,2.6,3.35,3.4],[0,1,1,0]),16.95,.13); 
tt=T(6.2); m=svf(nz(6.2),220+180*np.sin(TAU*tt*.45)+90*tt,1.4,1); sp=np.cumsum(.25+.30*tt)/SR; a=(np.sin(TAU*sp)*.9+1)*np.pi/4; both(np.stack([m*np.cos(a),m*np.sin(a)],1)*np.interp(tt,[0,.6,5.4,6.2],[0,.6,1.3,0])[:,None],14.05,.46,h=.25)
both(riser(1.6,200,12000,1.2,2.2,50),18.74,.80,h=.1); both(whoosh(.8,5200,160,.35,1.2,0,0,.6),19.72,.7)
# E. ring becomes a key -----------------------------------------------------------
KILL=20.36
both(key(1.5,.9,True,77),20.5,1.05,0,r=.55); hall_e=[]
late=st(); lateh=st()
put(late,bell(86,2.2),20.5,.10); put(lateh,bell(86,2.6),20.5,.30)
for i,(t,p) in enumerate(((21.0,-.15),(21.125,.12),(21.25,.35),(21.5,-.25),(21.75,0.))): put(late,key(1.2,1.,True,60+i),t,1.0,p); put(room,key(1.2,1.,True,60+i),t,.55,p); put(lateh,key(1.2,1.,True,60+i),t,.14,p); put(sub,boom(.3,95,58,24,1.2),t,.20)
put(late,voice([38,45],1.05,.9,.05,420,.1,.6),20.95,.34); put(late,riser(.95,260,7500,1.2,2.6,50),21.03,.42)
F0=22.0
put(late,key(2.2,.9,True,71),F0,1.5,.2); put(late,impact(1.0),F0,1.05); put(lateh,impact(1.0),F0,.50); put(sub,boom(3.,120,36.7,6,2.2),F0,.85)
put(late,voice([38,50,57,62,66,69,76],2.55,.02,.10,2600,.15,.95),F0,.42); put(lateh,choir([62,66,69,74,78],2.5,.15,.3),F0,.50); put(late,braam(38,2.0,.7,2200),F0,.34)
for i,m in enumerate((74,78,81,88,86)): put(late,bell(m,2.4),F0+i*.125,.13,-.5+.25*i); put(lateh,bell(m,2.6),F0+i*.125,.20,.5-.25*i)
# thunder inside the cloud, on its own bus so the muffled wind does not eat it
thr=st(); thrh=st()
for (t0,g0,p0) in ((10.375,1.,.2),(10.5,.5,-.3),(10.8125,.8,.4)):
    tt=T(1.3); n=nz(1.3); c=bp(n,500,6500)*np.exp(-tt*30)*(1+.8*np.sign(np.sin(TAU*31*tt)))+lp(nz(1.3),190)*np.exp(-tt*3.4)*2.6*np.minimum(tt/.02,1); put(thr,fade(c,.0005,.2),t0,.34*g0,p0); put(thrh,fade(c,.0005,.2),t0,.30*g0,-p0)
# lights out
OFF=24.5
off=st(); offh=st(); put(off,key(2.8,.8,True,90),OFF,1.65); put(room,key(2.8,.8,True,90),OFF,.7); put(offh,key(2.8,.8,True,90),OFF,.18); tt=T(.42); put(off,fade(np.sin(TAU*np.cumsum(210*np.exp(-tt*6)+38)/SR)*np.exp(-tt*7),.003,.05),OFF+.01,.34)
put(off,key(.8,1.1,False,91),25.25,.42); put(offh,key(.8,1.1,False,91),25.25,.12)

# ---------- mix ----------
t=np.arange(N)/SR
duck=np.ones(N)
for k in kicks:
    i=int(k*SR); m=min(int(.26*SR),N-i); u=np.arange(m)/SR; duck[i:i+m]=np.minimum(duck[i:i+m],1-.52*np.exp(-u*13))
for k,a in ((3.,.7),(7.25,.6),(14.,.55),(22.,.35)):
    i=int(k*SR); m=int(.7*SR); u=np.arange(m)/SR; duck[i:i+m]=np.minimum(duck[i:i+m],1-a*np.exp(-u*6))
music*=duck[:,None]
gate=np.interp(t,[0,2.885,2.90,2.995,3.0,6.985,7.0,7.225,7.232,20.30,KILL,20.44,20.45,26],[1,1,.0,.0,1,1,.12,.12,1,1,0,0,0,0])       # hard breaths before the big hits
gdry=np.interp(t,[0,2.885,2.90,2.995,2.998,20.30,KILL,20.497,20.4985,26],[1,1,0,0,1,1,0,0,1,1])
tail=np.interp(t,[0,2.88,2.93,2.995,2.998,20.30,20.42,20.46,20.5,26],[1,1,.12,.05,1,1,.05,.0,0,0])
# cloud passage closes the top end, orbit is nearly silent of transients
def closing(x):
    a=x.copy(); fc=np.interp(t,[0,9.9,10.7,11.0,11.4],[19000,19000,900,500,19000])
    for c in range(2): a[:,c]=svf(x[:,c],fc,.75,0)
    w=np.interp(t,[9.85,9.95,11.3,11.4],[0,1,1,0])[:,None]; return x*(1-w)+a*w
bed=closing(music*gate[:,None]+dry*gdry[:,None])
wet=verb(hall,HALL)*.62+verb(space,SPACE)*.95; wet=closing(wet)*tail[:,None]
offg=np.interp(t,[0,OFF-.004,OFF+.03,26],[1,1,0,0])[:,None]
lt=(late+verb(lateh,HALL)*.60)*offg
mix=bed+wet+(thr+verb(thrh,HALL)*.6)*tail[:,None]+verb(room,ROOM)*.55*np.interp(t,[0,20.30,KILL,20.497,20.4985,26],[1,1,0,0,1,1])[:,None]+lt+off+verb(offh,ROOM)*.4
subm=lp(sub,170)*np.interp(t,[0,2.885,2.90,2.997,2.999,20.3,20.36,20.497,20.4985,24.496,24.52,26],[1,1,0,0,1,1,0,0,1,1,0,0])[:,None]
br=np.interp(t,[0,13.925,13.935,13.994,13.998,21.945,21.955,21.994,21.998,26],[1,1,.06,.06,1,1,.06,.06,1,1])[:,None]
mix=(hp(mix,30)+hp(subm,26)*.66)*br
lo=lp(mix,120,4); mix=mix-lo+lo.mean(1,keepdims=True)      # mono lows for phones and clubs
mix+= .24*hp(sat(lp(hp(mix,60),220)*1.6,3.),180)           # upper harmonics so the bass survives a phone speaker
@njit(cache=True)
def comp(x,th,ratio,at,rl):
    g=np.empty(len(x)); e=0.
    for i in range(len(x)):
        l=max(abs(x[i,0]),abs(x[i,1])); c=at if l>e else rl; e+= (l-e)*c; g[i]=1. if e<=th else (e/th)**(1/ratio-1)
    return g
from scipy.ndimage import minimum_filter1d
def limit(x,ceil,look=.004,rel=.07):
    up=np.abs(resample_poly(x,4,1,axis=0)).max(1); pk=up[:len(x)*4].reshape(-1,4).max(1); need=np.minimum(1,ceil/np.maximum(pk,1e-9))
    w=int(look*SR); m=minimum_filter1d(need,2*w+1); r=release(m,1-np.exp(-1/(rel*SR))); h=np.hanning(w+2)[1:-1]; h/=h.sum()
    return x*np.convolve(np.pad(r,(w,w),'edge'),h,'same')[w:-w][:,None]
@njit(cache=True)
def release(m,k):
    o=np.empty_like(m); g=1.
    for i in range(len(m)):
        g=m[i] if m[i]<g else g+(m[i]-g)*k
        o[i]=g
    return o
import pyloudnorm as pyln
meter=pyln.Meter(SR); mix*=10**((-15.5-meter.integrated_loudness(mix))/20)
g=comp(mix,.42,2.2,1/(.012*SR),1/(.16*SR)); mix*=g[:,None]
mix=mix*.75+.25*sat(mix,1.4)
for _ in range(4):
    L=meter.integrated_loudness(mix); m2=limit(mix*10**((-13.8-L)/20),.84); 
    mix=m2
    if abs(meter.integrated_loudness(mix)+13.8)<.15: break
mix[-int(.02*SR):]*=np.linspace(1,0,int(.02*SR))[:,None]
tp=np.abs(resample_poly(mix,4,1,axis=0)).max(); print('LUFS %.2f  true peak %.2f dBTP'%(meter.integrated_loudness(mix),20*np.log10(tp)))
sf.write(sys.argv[1] if len(sys.argv)>1 else 'out/score.wav',mix,SR,subtype='PCM_24')
