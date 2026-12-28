"""Same Shape: 150 bpm, D minor. Every cut has its own real sound, sitting inside one track."""
import sys,os,json,subprocess; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')); sys.path.insert(0,'audio')
from kit import *
import pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d
B=.4; END=56*B; N=int(round(END*SR)); PAD=5*SR
CUTS=json.loads(subprocess.run(['node','--input-type=module','-e',"import {CUTS} from '%s/src/cuts.js';console.log(JSON.stringify(CUTS))"%os.getcwd()],capture_output=True,text=True,check=True).stdout)
def bus(): return np.zeros((N+PAD,2))
def put(b,x,beat,g=1.,pan=0.,off=0.):
    x=np.asarray(x)
    if x.ndim==1: a=(np.clip(pan,-1,1)+1)*np.pi/4; x=np.stack([x*np.cos(a),x*np.sin(a)],1)*1.3
    i=int(round((beat*B-off)*SR))
    if i<0: x=x[-i:]; i=0
    k=min(len(x),len(b)-i)
    if k>0: b[i:i+k]+=x[:k]*g
fx,wet,drm,low,mus,big=[bus() for _ in range(6)]
def r(name,beat,g=1.,pan=0.,w=.25,**k): x,o=rec(name,**k); put(fx,x,beat,g,pan,o); put(wet,x,beat,g*w,-pan,o)
# ---------- one sound per picture ----------
def foley(s,b,c,i):
    p=.55*(-1)**i
    if s=='open': r('match_1',b,.0); 
    elif s=='boom': put(big,hit(1.,26),b,.85)
    elif s=='void': put(fx,whoosh(.42,900,140,.12,1.2,p,-p),b,.55); put(fx,sub808(26,.35),b,.35)
    elif s=='stone': r('stone_3',b,.62,p,.35,d=.45,hi=6000); put(fx,tick(.5),b,.5)
    elif s=='tick': r('tick_3',b,.95,p,.35,d=.35,hi=8000); put(fx,tick(.62),b,.35,p)
    elif s=='coin': r('coin_3',b,.42,p,.30,d=.42,hi=7000,at='on'); put(fx,tick(.8),b,.4)
    elif s=='scratch': r('scratch_2',b,.70,p,.12,d=.36,hi=7500); put(fx,tick(.45),b,.4)
    elif s=='splash': r('drop_2',b,.70,p,.30,d=.4,hi=8000)
    elif s=='drop': r('drop_3',b,.85,p,.35,d=.25)
    elif s=='drop2': r('drop_1',b,.60,p,.35,d=.3)
    elif s=='shutter': r('shutter_0',b,.60,p,.12,d=.22,hi=7500); put(fx,tick(.55),b,.4)
    elif s=='page': r('page_3',b,.60,p,.2,pre=.05,d=.22,lo=180,hi=7500)
    elif s=='paper': r('paper_1',b,.60,p,.2,pre=.04,d=.25,lo=150,hi=7500)
    elif s=='whoosh': put(fx,whoosh(.30,300,1500,.35,1.1,-p,p),b,.75,0,.09)
    elif s=='tock': put(fx,tick(.5,.09),b,.95,p); r('dice_0',b,.5,p,.25,d=.25)
    elif s=='wood': r('dice_3',b,.80,p,.25,d=.25)
    elif s=='glass': r('glass_0',b,.30,p,.30,d=.35,hi=5500); put(fx,tick(.7),b,.4)
    elif s=='gear': r('chain_1',b,.42,p,.2,d=.25,hi=6000); put(fx,tick(.42),b,.6)
    elif s=='chain': r('chain_0',b,.42,p,.2,d=.25,hi=6000); put(fx,tick(.48),b,.5)
    elif s=='steps': put(fx,tick(.40,.09),b,.9,p); r('dice_1',b,.62,p,.35,d=.3)
    elif s=='wind': r('wind_0',b,.75,p,.2,pre=.05,d=.40,lo=90,hi=5000)
    elif s=='heart': r('heart_0',b,.95,0,.2,d=.5,lo=30)
    elif s=='zap': r('bees_3',b,.55,p,.25,d=.30,lo=120,hi=6500); put(fx,tick(.5),b,.45)
    elif s=='zap2': r('match_0',b,.55,p,.25,d=.30,lo=200,hi=6000); put(fx,tick(.58),b,.45)
    elif s=='ice': r('ice_1',b+.75,.85,0,.45,d=.8,lo=120,hi=6500); put(big,hit(.8,26),b+.75,.42); put(fx,whoosh(.30,300,1300,.9,1.4,-.3,.3),b,.40)
    elif s=='thunder': r('thunder_1',b,1.15,0,.5,pre=.012,d=3.2,lo=35,hi=7000,rel=1.6); r('thunder2_1',b,.55,0,.3,d=1.6,rel=.6); put(big,hit(1.15,26),b,.95)
    elif s=='thunder2': r('thunder_1',b,.80,.2,.5,pre=.012,d=2.6,lo=35,hi=5000,rel=1.4,rate=.86); put(big,hit(1.,26),b,.80)
    elif s=='hit': put(big,hit(1.,26),b,.85); put(mus,braam(38,1.3,1.,1500),b,.26)
    elif s=='hitT': put(big,hit(1.,26),b,.80); r('tick_3',b,.9,0,.5,d=.4); put(mus,braam(34,1.3,1.,1500),b,.26)
    elif s=='hitW': put(big,hit(1.,26),b,.80); r('wind_0',b,.8,0,.2,pre=.05,d=1.,lo=80,hi=4500,rel=.5)
    elif s=='dive': put(fx,whoosh(.55,180,1700,.62,1.0,-p,p),b,.80,0,.10); put(fx,tick(.5+.03*c.get('i',0)),b,.6)
    elif s=='gun': q=c.get('i',0); put(fx,tick(.42+.022*q,.05),b,1.0,p); put(drm,snare(.8),b,.12+.018*q)
    elif s=='curl': put(fx,whoosh(.46,240,1100,.7,2.2,-.5,.4),b,.75); put(mus,pluck(50,.5),b,.4)
    elif s=='unwind': put(fx,whoosh(.42,1000,200,.4,2.2,.5,-.3),b,.80); put(fx,fade(np.sin(TAU*np.cumsum(np.interp(T(.4),[0,.28,.4],[90,196,196]))/SR)*np.exp(-T(.4)*4),.01,.1),b,.30)
    elif s=='stop': pass
    elif s=='heart2': r('heart_0',b,1.2,0,.25,d=.6,lo=28); r('heart_0',b+1.,1.2,0,.25,d=.6,lo=28)
for i,c in enumerate(CUTS):
    if c.get('snd'): foley(c['snd'],c['a'],c,i)
# ---------- the opening: a held breath, a ring being drawn, then the drop ----------
put(low,fade(np.sin(TAU*f(26)*T(.6)),.05,.01),0,.20); put(fx,swell(.58,260,2600,2.2),1.5,.55,0,.58)
put(fx,fade(np.sin(TAU*np.cumsum(np.interp(T(.5),[0,.5],[220,330]))/SR)*np.linspace(.2,1,int(.5*SR))**2,.02,.02),.1,.07); put(wet,pluck(62,.6),0,.25)
# ---------- drums ----------
for b in np.arange(1.5,8,.5): put(drm,hat(),b+.25,.055)
for b in (1.5,2.5,3.5,4.5,5,5.5,6,6.5,7,7.5): put(drm,kick(),b,.62)
for b in (3,4,5.5,6.5,7.5): put(drm,clap(),b,.22)
for b,m in ((1.5,26),(2.5,26),(3.5,29),(4.5,24),(5.5,26),(6.5,29),(7.25,31)): put(low,sub808(m,.42),b,.55)
put(mus,swell(1.2,180,3200,2.6),8,.60,0,1.2)
# spiral: a pattern that keeps climbing
arp=[50,57,62,65,69,65,62,57]
for i in range(32):
    b=13+i*.25; m=arp[i%8]+[0,0,-2,3][int(i//8)]+(12 if i>=24 else 0); put(mus,pluck(m,.42,1.,1500+45*i),b,.34+.006*i,.5*np.sin(i*1.1)); put(wet,pluck(m,.42,1.,1200),b,.12,-.5*np.sin(i*1.1))
for b in np.arange(13,21,1.): put(drm,kick(),b,.78)
for b in np.arange(14,21,2.): put(drm,snare(),b,.40); put(drm,clap(),b,.26)
for b in np.arange(13,21,.5): put(drm,hat(),b+.25,.07); put(low,bass([26,26,38,26][int(b*2)%4]+[0,0,-2,3][int((b-13)//2)],.18,500+60*(b-13)),b,.50)
for b in np.arange(19,21,.25): put(drm,snare(.7),b,.10+.06*(b-19))
put(mus,swell(1.5,200,4200,2.4),21,.62,0,1.5)
# falling: half time, wide and low
for b,m in ((21,[38,50,57,65]),(22,[34,46,58,65]),(23,[41,53,60,65]),(24,[36,48,55,64])): put(mus,pad(m,.62,.03,.2,1300),b,.42); put(wet,choir([x+12 for x in m[1:]],.7,.05,.3),b,.30); put(low,sub808(m[0]-12,.45),b,.60); put(drm,kick(),b,.6)
put(fx,whoosh(1.5,700,110,.35,1.0,.6,-.6),21.2,.60)
# branch: thunder, then heavy half-time drums
for b in (26,28,28.75,30,31.5,32.5): put(drm,kick(1.1),b,.95)
for b in (27,29,31,32): put(drm,snare(1.1),b,.72); put(drm,clap(),b,.36); put(wet,snare(),b,.16)
for b,m in ((26,26),(28,26),(28.75,29),(30,24),(31.5,24),(32.5,31)): put(low,sub808(m,.55,1.,2.4),b,.80)
for b in np.arange(27,33,.25): put(drm,hat(b%1==.5),b,.055 if b%.5 else .08)
for b,c in ((27,[50,57,62,65]),(29,[50,57,62,65]),(30,[48,55,60,64]),(32,[48,55,60,67])): put(mus,pad(c,.55,.004,.2,2600)*np.exp(-T(.55)*3)[:,None],b,.75); put(mus,pad(c,.3,.004,.1,2600)*np.exp(-T(.3)*5)[:,None],b+.75,.45)
put(mus,swell(.8,200,3000,2.4),33,.50,0,.8)
# the tree on the Moon
put(mus,choir([50,57,62,65,69],1.35,.15,.4),33,.55); put(mus,pad([38,45,50,57],1.35,.1,.3,1100),33,.45); put(low,sub808(26,1.1),33,.7)
# snowflake: almost nothing
for b,m in ((36,57),(36.25,62),(36.5,65),(36.75,69),(37.25,65),(37.75,62)): put(mus,pluck(m,.8,1.,1100),b,.30); put(wet,pluck(m,.8,1.,1100),b,.40)
put(mus,swell(.75,180,3400,2.4),38,.62,0,.75)
# through the hexagons: four on the floor, always rising
hx=[50,53,55,57,60,62,65,69]
for i in range(8):
    b=38+i; put(drm,kick(1.05),b,.92); put(drm,clap(),b+.5,.22); put(low,bass(26+[0,3,5,7,10,12,15,19][i]*(1 if i<5 else 0)+(0 if i<5 else -12+[12,15,19][i-5]),.17,900),b+.5,.55); put(low,sub808(26,.3),b,.45)
    for k in range(4): put(mus,pluck(hx[i]+[0,7,12,7][k],.3,1.,1600+260*i),b+k*.25,.36,.4*(-1)**k); put(drm,hat(),b+k*.25,.05)
put(mus,swell(2.6,160,4200,2.6),46,.60,0,2.6)
put(mus,braam(38,1.,1.,2200),46,.36); put(mus,pad([38,50,57,62,66],.85,.02,.25,2200),46,.55); put(low,sub808(26,.7),46,.7)
# rush
for i in range(8): put(drm,kick(),48+i*.5,.70)
for b in np.arange(48,52,.5): put(low,bass(26+int((b-48)*1.5),.16,900+300*(b-48)),b,.55)
t=T(2.); u=t/2.; rs=np.zeros((len(t),2))
for o in range(5):
    ph=(o/5+u*1.1)%1; a=np.sin(np.pi*ph)**2; fr=f(38+34*ph)
    for q,p in ((0,.3),(.08,.7)): s=svf(saw(fr*2**(q/12),2.),500+2100*u,.8,0)*a; rs+=np.stack([s*(1-p),s*p],1)
put(mus,fade(rs*(u**1.3)[:,None],.05,.004),48,.42); put(mus,swell(1.95,200,5200,2.2),53,.70,0,1.95)
# ---------- mix ----------
kt=np.zeros(N+PAD)
for b in [1.5,2.5,3.5,4.5,5,5.5,6,6.5,7,7.5,8,9,10,11,21,22,23,24,26,28,28.75,30,31.5,32.5,33,46]+list(np.arange(13,21,1.))+list(np.arange(38,46,1.))+list(np.arange(48,52,.5)):
    i=int(b*B*SR); e=np.exp(-np.arange(int(.3*SR))/SR*12); kt[i:i+len(e)]=np.maximum(kt[i:i+len(e)],e)
low*=(1-.35*kt)[:,None]; mus*=(1-.55*kt)[:,None]
def stop(x,b,tail=0.): i=int(b*B*SR); j=int(.012*SR); y=x.copy(); y[i-j:i]*=np.linspace(1,tail,j)[:,None]; return y,i
C=lambda x,h:fftconvolve(x,h,axes=0)[:N+PAD]
rv=hp(C(wet,ROOM)*.5+C(wet,HALL)*.34+C(big,HALL)*.13+C(mus,HALL)*.09,150)
mix=fx*1.20+drm*.92+low*.50+mus*1.75+big*.64+rv
# true silence before the drop, before the thunder, and after the last flash
for a,b in ((12.93,13.),(25.9,26.),(53.,54.)):
    i,j=int(a*B*SR),int(b*B*SR); k=int(.010*SR); mix[i-k:i]*=np.linspace(1,.0,k)[:,None]; mix[i:j-int(.001*SR)]*=.0 if b<54 else .02
mix[:PAD]+=mix[N:N+PAD]; mix=mix[:N]
lo=lp(mix,120,4); mix=hp(mix-lo+lo.mean(1,keepdims=True),28); mix+=.16*hp(sat(lp(hp(mix,45),190)*1.7,3.),160); mix-=.20*hp(mix,7500,1)
e=np.sqrt(sosfilt(butter(1,9,'low',fs=SR,output='sos'),(mix**2).mean(1))+1e-9); mix*=(np.minimum(1,(.20/np.maximum(e,1e-6))**.35))[:,None]
M=pyln.Meter(SR); mix*=10**((-12.4-M.integrated_loudness(mix))/20); up=np.abs(resample_poly(mix,4,1,axis=0)).max(1)[:N*4].reshape(-1,4).max(1); g=minimum_filter1d(np.minimum(1,.86/np.maximum(up,1e-9)),289); h=np.hanning(146)[1:-1]; g=np.convolve(np.pad(g,(72,72),'edge'),h/h.sum(),'same')[72:-72]; mix*=g[:,None]
print('LUFS %.1f peak %.2f dBTP limiter %.1f dB'%(M.integrated_loudness(mix),20*np.log10(np.abs(resample_poly(mix,4,1,axis=0)).max()),-20*np.log10(g.min()))); import soundfile as sf; mix=fade(mix,.003,.003); sf.write(sys.argv[1],mix,SR,subtype='PCM_24')
m=mix.mean(1)
for a,b,nm in ((0,1.5,'open'),(1.5,8,'circles'),(8,12,'moon 1'),(13,21,'spirals'),(21,25,'fall'),(26,33,'branches'),(33,36,'moon 2'),(36,38,'snowflake'),(38,46,'hexagons'),(46,48,'moon 3'),(48,53,'rush'),(53,54,'dark'),(54,56,'eye')):
    s=m[int(a*B*SR):int(b*B*SR)]; S=np.abs(np.fft.rfft(s))**2; F=np.fft.rfftfreq(len(s),1/SR); bd=[10*np.log10(S[(F>=x)&(F<y)].sum()/S.sum()+1e-9) for x,y in ((25,90),(90,300),(300,1200),(1200,5000),(5000,16000))]; print('%-10s rms %.1f  bands %s'%(nm,20*np.log10(np.sqrt((s**2).mean())+1e-9),' '.join('%4.0f'%x for x in bd)))
