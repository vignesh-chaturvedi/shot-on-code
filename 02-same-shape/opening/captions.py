"""Adds the live captions and streams the finished opening to FFmpeg. Each word shows up one frame before it is heard, and the last caption leaves with the swing."""
import numpy as np,cv2,json,sys,compose as c
from timing import *
W,H=1080,1920; L=[(g,w[0]=='*',t) for g,cap in enumerate(WORDS) for w,t in cap]; D='work/words/'; SHOW=[int(np.floor((t-.035)*30+.5)) for _,_,t in L]; first=[next(i for i,x in enumerate(L) if x[0]==g) for g in range(len(WORDS))]; OUT=[SHOW[i] for i in first[1:]]+[999]
IM=[cv2.imread(D+f'w{i}.png',cv2.IMREAD_UNCHANGED)[:,:,3].astype(np.float32)/255 for i in range(len(L))]; BOX=json.load(open(D+'box.json')); WHITE=np.float32([1,1,1])
POP=[(.80,.72,10),(.965,1,2),(1.035,1,-1),(1.012,1,0),(1,1,0)]                       # size, strength and drop of a word in its first frames
def words(n):
    A=np.zeros((2,H,W),np.float32)
    for i,(g,gold,_) in enumerate(L):
        a=n-SHOW[i]
        if a<0 or n>=OUT[g]: continue
        s,o,dy=POP[min(a,4)]; x,y,w,h=BOX[i]; cx,cy=x+w/2,y+h/2; m=np.zeros((H,W),np.float32)
        for jx in (-.25,.25):
            for jy in (-.25,.25): m+=cv2.warpAffine(IM[i],np.float64([[s/2,0,cx-s*cx+jx],[0,s/2,cy-s*cy+dy+jy]]),(W,H),flags=cv2.INTER_LINEAR)
        A[int(gold)]=np.maximum(A[int(gold)],m/4*o)
    return A
slide=lambda m,x,y:cv2.warpAffine(m,np.float32([[1,0,x],[0,1,y]]),(W,H),flags=cv2.INTER_LINEAR)
def add(n,x):
    A=words(n)
    if A.max()<=0: return x
    T=np.maximum(*A); edge=np.clip(cv2.GaussianBlur(cv2.dilate(T,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))),(0,0),1.3),0,1)*.74; wide=cv2.resize(cv2.GaussianBlur(cv2.resize(T,(W//8,H//8),interpolation=cv2.INTER_AREA),(0,0),9),(W,H),interpolation=cv2.INTER_CUBIC)
    S=1-(1-edge)*(1-np.clip(slide(cv2.GaussianBlur(T,(0,0),9),0,6)*.55,0,.5))*(1-np.clip(wide*.75,0,.30)); y0=min(BOX[i][1] for i,l in enumerate(L) if l[1] and n>=SHOW[first[l[0]]] and n<OUT[l[0]])+22; u=np.clip((np.arange(H,dtype=np.float32)-y0)/100,0,1)[:,None,None]; gold=np.float32([1,.955,.780])*(1-u)+np.float32([1,.735,.235])*u; v=float(c.speed(n+.5))
    if v>1.5:                                                                          # carried off by the swing, blurred the way the picture is
        sh=float(np.clip(.5+v/250,.5,1)); K=c.steps(v*sh+6); B=np.zeros((3,H,W),np.float32)
        for i in range(K): t=n+(i+.5)/K*sh; B+=np.stack([slide(q,-c.gone_x(t),c.gone_y(t)) for q in (*A,S)])
        A,S=B[:2]/K,B[2]/K*float(np.clip(1-v/70,0,1)); x=(x*(1-S[...,None]))**2.2; x=x*(1-A[0][...,None])+WHITE*A[0][...,None]; return (x*(1-A[1][...,None])+gold**2.2*A[1][...,None])**(1/2.2)
    x=x*(1-S[...,None]); x=x*(1-A[0][...,None])+WHITE*A[0][...,None]; return x*(1-A[1][...,None])+gold*A[1][...,None]
frames=np.load('work/opening.npy',mmap_mode='r')
for n in range(len(frames)):
    x=np.asarray(frames[n]); x=x if n>SWING+3 else (np.clip(add(n,x.astype(np.float32)/65535),0,1)*65535+.5).astype(np.uint16); sys.stdout.buffer.write(x.tobytes())
