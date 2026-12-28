"""Learns how the phone saw each tone of the film, so the clean film can start out looking exactly the same.  Writes work/tones.npy"""
import numpy as np,cv2,compose as c
from timing import *
g=lambda x:np.clip(x,0,1)**(1/2.2); X=[];Y=[]; W,H=1080,1920
for f in (-4,-3,-2,-1):                                 # the film is still paused here, so both show the same picture
    M=c.S(.5)@c.seen(PLAY+2*f); real=c.warp(cv2.resize(c.L8[c.film2x[0]],(W,H),interpolation=cv2.INTER_AREA),M); phone=cv2.resize(c.L16[c.laptop[START+f-c.LAP_0]],(W,H),interpolation=cv2.INTER_AREA)
    m=np.zeros((H,W),np.float32); m[150:1640,40:1040]=1; ok=(c.warp(m,M)>.99)[::4,::4]; s=lambda z:g(cv2.GaussianBlur(z,(0,0),3)[::4,::4][ok]); X.append(s(real)); Y.append(s(phone))
X,Y=np.concatenate(X),np.concatenate(Y); v=np.arange(256)/255.; T=np.zeros((256,3)); k=np.hanning(19)[1:-1]
for i in range(3):                                      # line up the two sets of tones, darkest with darkest and so on
    q=np.linspace(.01,.998,80); x,u=np.unique(np.round(np.quantile(X[:,i],q),4),return_index=True); y=np.quantile(Y[:,i],q)[u]; x,y=np.r_[0,x,max(x[-1]+.15,.9),1.],np.r_[y[0]*.96,y,max(y[-1],.97),1.]; o=np.argsort(x,kind='stable')
    t=np.interp(v,x[o],np.maximum.accumulate(y[o])); T[:,i]=np.maximum.accumulate(np.convolve(np.pad(t,8,'edge'),k/k.sum(),'same')[8:-8])
np.save('work/tones.npy',(T**2.2).astype(np.float32)); print('film tone -> phone tone:',[(i,(T[i]*255).round().astype(int).tolist()) for i in (0,40,80,120,200,255)])
