"""Checks on the exported file: does every cut have a sound, does it loop, are there black or frozen frames.  python check.py out/reel.mp4"""
import subprocess as sp,numpy as np,sys
p=sys.argv[1]; run=lambda *a:sp.run(['ffmpeg','-v','error','-i',p,*a,'-'],capture_output=True,check=True).stdout
v=np.frombuffer(run('-vf','scale=54:96:flags=area','-f','rawvideo','-pix_fmt','rgb24'),np.uint8).reshape(-1,96,54,3).astype(np.float32); a=np.frombuffer(run('-ac','2','-ar','48000','-f','f32le'),np.float32).reshape(-1,2)
d=np.abs(np.diff(v,axis=0)).mean((1,2,3)); m=v.mean((1,2,3)); print('frames',len(v),' picture %.2f s, sound %.2f s'%(len(v)/30,len(a)/48000))
cuts=[(i+1)/30 for i in range(1,len(d)-1) if d[i]>14 and d[i]>=d[i-1] and d[i]>1.6*np.median(d[max(0,i-6):i+7])]
x=a.mean(1); h=240; L=10*np.log10((x[:len(x)//h*h].reshape(-1,h)**2).mean(1)+1e-9); on=np.zeros(len(L)); on[4:]=L[4:]-np.minimum.reduce([L[k:len(L)-4+k] for k in range(4)]); hits=np.array([i for i in range(4,len(on)-4) if on[i]>5 and on[i]==on[i-4:i+5].max()])*h/48000
off=np.array([min(hits-c,key=abs)*1000 for c in cuts]); print('cuts found',len(cuts),' with a hit within 25 ms',int((np.abs(off)<25).sum()),' median offset %.0f ms'%np.median(off))
print('loop: last to first frame changes by %.2f, a normal frame by %.2f'%(np.abs(v[-1]-v[0]).mean(),np.median(d))); print('black frames at',[round(i/30,2) for i in np.nonzero(m<1.2)[0]]); print('frozen frames',int((d<.02).sum()))
