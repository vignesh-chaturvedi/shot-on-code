"""Finds the film on the laptop's screen in every frame of the phone clip.  Writes work/track.npy"""
import numpy as np,cv2,subprocess as sp
from concurrent.futures import ThreadPoolExecutor
from timing import *
cv2.setNumThreads(1); W,H=1080,1920
def read(f,*a): return np.frombuffer(sp.run(['ffmpeg','-v','error','-i',f,*a,'-vf','scale=1080:1920:flags=area','-pix_fmt','bgr24','-f','rawvideo','-'],stdin=sp.DEVNULL,capture_output=True,check=True).stdout,np.uint8).reshape(-1,H,W,3)
phone,film=read('work/laptop.mov'),read('../out/reel.mp4','-frames:v','70'); now=lambda i:max(0,(i-PLAY)//2); N=PLAY+2*FALL
jump=lambda v,s:[i for i in range(1,len(v)) if np.abs(v[i][s].astype(int)-v[i-1][s]).mean()>20]; mid=np.s_[400:1100:4,350:900:4]
print('film cuts at its frames',jump(film,mid)[:6],' seen by the phone at',jump(phone,mid)[:12]); print('PLAY should be: phone frame of a cut, minus twice its film frame')
# 1. match small details between the real film frame and what the phone saw
sift=cv2.SIFT_create(9000,contrastThreshold=.012); grey=lambda x:cv2.createCLAHE(3.,(8,8)).apply(cv2.cvtColor(x,cv2.COLOR_BGR2GRAY)); keep=np.zeros((H,W),np.uint8); keep[60:1640]=255          # not the player's buttons
def match(i):
    k0,d0=ref[now(i)]; k1,d1=sift.detectAndCompute(grey(phone[i]),None); g=[a for a,b in cv2.BFMatcher().knnMatch(d0,d1,k=2) if a.distance<.78*b.distance]
    if len(g)<12: return None
    M,ok=cv2.findHomography(np.float32([k0[a.queryIdx].pt for a in g]),np.float32([k1[a.trainIdx].pt for a in g])*2+.5,cv2.USAC_MAGSAC,3.5,maxIters=8000,confidence=.9999); return M/M[2,2] if M is not None and ok.sum()>=15 else None
# 2. then slide the whole picture into place, to a fraction of a pixel
q=.5; Q=np.diag([q,q,1.]); D=np.diag([.5,.5,1.]); hp=lambda x:x-cv2.GaussianBlur(x,(0,0),14); small=lambda x:hp(cv2.GaussianBlur(cv2.resize(cv2.cvtColor(x,cv2.COLOR_BGR2GRAY),None,fx=q,fy=q,interpolation=cv2.INTER_AREA).astype(np.float32),(0,0),1.))
def refine(i):
    if A[i] is None: return None
    T=small(film[now(i)]); m=np.zeros(T.shape,np.uint8); m[int(170*q):int(1560*q)]=255; M=Q@D@A[i]@np.linalg.inv(Q)
    try: _,M=cv2.findTransformECC(T,small(phone[i]),(M/M[2,2]).astype(np.float32),cv2.MOTION_HOMOGRAPHY,(3,60,1e-6),m,3)
    except cv2.error: return None
    M=np.linalg.inv(Q@D)@M.astype(float)@Q; return M/M[2,2]
with ThreadPoolExecutor(8) as ex:
    need=sorted({now(i) for i in range(N)}); ref=dict(zip(need,ex.map(lambda n:sift.detectAndCompute(grey(film[n]),keep),need))); A=list(ex.map(match,range(N))); B=[None]*(PLAY-11)+list(ex.map(refine,range(PLAY-11,N)))
out=np.full((2,N,3,3),np.nan)
for k,L in enumerate((A,B)):
    for i,M in enumerate(L):
        if M is not None: out[k,i]=M
np.save('work/track.npy',out); print('tracked %d of %d frames, %d of them refined'%(sum(a is not None for a in A),N,sum(b is not None for b in B)))
