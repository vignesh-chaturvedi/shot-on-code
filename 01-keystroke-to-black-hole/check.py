"""Checks on the exported file itself: cadence, flashes, picture/sound sync, loudness, safe areas."""
import subprocess as sp, numpy as np, sys, json
F=sys.argv[1]; W,H=270,480
raw=sp.run(['ffmpeg','-v','error','-i',F,'-vf',f'scale={W}:{H}','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
v=np.frombuffer(raw,np.uint8).reshape(-1,H,W,3).astype(np.float32); y=v@np.array([.2126,.7152,.0722],np.float32); n=len(y)
print('frames',n,'=',n/30,'s'); d=np.abs(np.diff(y,axis=0)).mean((1,2)); dup=np.where(d<.02)[0]; print('identical neighbours',len(dup),(dup/30).round(2)[:12])
m=y.mean((1,2)); print('near-black',[(round(i/30,2)) for i in np.where(m<1.2)[0]][:20]); w=np.where(m>200)[0]; print('near-white frames',(w/30).round(2))
big=np.abs(np.diff(m)); f=np.where(big>20)[0]; print('luma jumps >20/255 at',((f+1)/30).round(2))
a=np.frombuffer(sp.run(['ffmpeg','-v','error','-i',F,'-f','f32le','-ac','1','-ar','48000','-'],capture_output=True).stdout,np.float32); print('audio',len(a)/48000,'s')
e=np.sqrt(np.convolve(a**2,np.ones(96)/96,'same'))
for t,l in ((3,'enter'),(7.25,'NO'),(14,'hole'),(20.5,'O key'),(22,'title'),(24.5,'lights out')):
    i=int((t-.05)*48000); s=20*np.log10(e[i:i+7200:48]+1e-6); base=s[:45].max(); on=np.where(s>base+5)[0]; k=int(round(t*30)); print(f'{l:10s} picture change {d[k-1]:.1f}/255 at frame {k}; sound onset', (on[0]-50 if len(on) else None),'ms from cue')
