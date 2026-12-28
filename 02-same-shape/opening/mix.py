"""The sound: voice, swing, the film through a small laptop speaker, then everything opens up as we fall in.  python mix.py out.wav"""
import sys,os; HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.abspath(sys.argv[1]); from timing import *; FALL_=FALL; os.chdir(os.path.join(HERE,'..')); sys.path.insert(0,'audio')
from kit import *
import soundfile as sf,pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d
M=pyln.Meter(SR); T0=START/30; END=T0+22.4; N=int(round(END*SR)); DROP=T0+FALL_/30; SWING/=30; said=TALK_END; last=WORDS[-1][0][1]
bus=lambda:np.zeros((N+4*SR,2)); st=lambda x,p=0.:(lambda a:np.stack([x*np.cos(a),x*np.sin(a)],1)*1.414)((np.clip(p,-1,1)+1)*np.pi/4) if np.ndim(x)==1 else x
def put(b,x,at,g=1.,pan=0.):
    x=st(np.asarray(x),pan); i=int(round(at*SR)); x=x[max(0,-i):]; i=max(i,0); k=min(len(x),len(b)-i); b[i:i+k]+=x[:k]*g
def slide(x,a,b): return st(x.mean(1) if x.ndim==2 else x,np.linspace(a,b,len(x)))
def peakeq(x,f0,db,q):
    A=10**(db/40); w=TAU*f0/SR; al=np.sin(w)/(2*q); c=np.cos(w); return sosfilt(np.array([[1+al*A,-2*c,1-al*A,1+al/A,-2*c,1-al/A]])/(1+al/A),x,axis=0)
ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
# ---------- voice: open it up (the hand sat over the mic), even it out ----------
v,_=sf.read(HERE+'/work/voice.wav'); v=v if v.ndim==1 else v.mean(1); a=int(round((FACE_FROM+FACE_0/60)*SR)); v=v[a:a+int((said+.111)*SR)].copy(); t=np.arange(len(v))/SR
v*=ss(0,.02,t)*(1-ss(said,said+.03,t))
x=hp(v,85); x=peakeq(x,400,-4.,.9); x=peakeq(x,2700,4.5,.8); x=peakeq(x,5600,6.5,.7); x+=.10*hp(sat(hp(x,2400)*3.,2.),5200)
e=np.sqrt(sosfilt(butter(1,14,'low',fs=SR,output='sos'),x**2)+1e-9); x*=np.minimum(1,(.09/np.maximum(e,1e-5))**.45); x*=10**((-13.4-M.integrated_loudness(st(x)[int(.1*SR):int(said*SR)]))/20)
vo=bus(); put(vo,x,0); tail=bus(); put(tail,x*ss(last+.09,last+.15,t),0); tail=hp(fftconvolve(tail,HALL,axes=0)[:len(tail)],320)*.20
# ---------- the swing ----------
fx=bus(); w,o=rec('whoosh_3',pre=.18,d=.55,lo=80,hi=8500,rel=.2); put(fx,slide(w,.75,-.75),SWING-o,.70); put(fx,slide(whoosh(.56,120,820,.52,.9),.6,-.6),SWING-.56*.52,.55)
lb=sub808(28,.60,1.,1.3); lb=fade(lb*np.exp(-np.arange(len(lb))/SR*7.5),.002,.12); put(fx,lb,SWING+.09,.22); put(fx,slide(whoosh(.62,170,620,.5,1.1),.5,-.3),SWING+.513-.31,.30)
d,_=sf.read(HERE+'/work/desk.wav'); k0=LAPTOP_FROM+PLAY/60; r=hp(d[int((k0-1.317)*SR):int((k0-.067)*SR)],60); r*=np.minimum(1,np.minimum(np.arange(len(r))/SR/.15,(len(r)-np.arange(len(r)))/SR/.2))[:,None]; put(fx,r,SWING+.02,1.6)   # the room as it was
put(fx,fade(hp(d[int(KEY[0]*SR):int(KEY[1]*SR)],140),.004,.02),T0+KEY[0]-k0,1.9)   # the real key press
# ---------- the film: a small speaker first, then everything ----------
f_,_=sf.read('out/score.wav'); f_=f_[:int(22.4*SR)].copy(); tf=np.arange(len(f_))/SR; n1=int(1.2*SR); m=f_[:n1].mean(1); small=lp(hp(sat(m*2.2,1.6),340,2),4800,2); small=st(peakeq(small,950,3.,1.2))*.95; k=ss(.16,.50,tf[:n1])[:,None]; f_[:n1]=small*(1-k)+f_[:n1]*k
# ---------- falling in ----------
rise=bus(); put(rise,swell(.56,190,2600,2.3),DROP-.04-.56,.50); L_=.56; q=T(L_)/L_; tone=sum(svf(saw(np.interp(q,[0,1],[73.4*r_,146.8*r_]),L_,.13*r_),220+1500*q**2,.9,0) for r_ in (1,1.004,1.5))*q**2.2; put(rise,fade(tone,.02,.004),DROP-.04-L_,.20)
h=hit(1.,26)[:int(.5*SR)][::-1]*np.linspace(0,1,int(.5*SR))[:,None]**1.5; put(rise,fade(lp(h,900),.02,.004),DROP-.04-.5,.20); put(rise,whoosh(.17,1100,190,.42,1.1,0,0),DROP-.04-.17,.55)
big=bus(); hb=hit(1.,24); hb=fade(hb*np.exp(-np.arange(len(hb))/SR*3.2)[:,None],.0005,.3); put(big,hb,DROP,.26); put(big,braam(38,1.2,1.,1300),DROP,.11); big+=hp(fftconvolve(big,BIG,axes=0)[:len(big)],140)*.10
rise*=.68; s=vo+tail+fx+rise; body=bus(); put(body,f_,T0,1.); s+=body; tt=np.arange(len(s))/SR
hush=1-ss(DROP-.046,DROP-.036,tt)*(tt<DROP-.0008); s*=hush[:,None]; s+=big; s=s[:N]; s[-int(.12*SR):]*=np.linspace(1,0,int(.12*SR))[:,None]**1.3
lo=lp(s,110,4); s=s-lo+lo.mean(1,keepdims=True)
up=np.abs(resample_poly(s,4,1,axis=0)).max(1)[:N*4].reshape(-1,4).max(1); g=minimum_filter1d(np.minimum(1,.895/np.maximum(up,1e-9)),289); hn=np.hanning(146)[1:-1]; g=np.convolve(np.pad(g,(72,72),'edge'),hn/hn.sum(),'same')[72:-72]; s*=g[:,None]; sf.write(OUT,s,SR,subtype='PCM_24')
print('sound: %.1f LUFS, voice %.1f, film %.1f, loudest point %.1f dB'%(M.integrated_loudness(s),M.integrated_loudness(s[int(.1*SR):int(said*SR)]),M.integrated_loudness(s[int((DROP)*SR):int((DROP+5)*SR)]),20*np.log10(np.abs(resample_poly(s,4,1,axis=0)).max())))
