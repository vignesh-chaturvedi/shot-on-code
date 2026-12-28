"""Draws the opening, one finished frame at a time: talking, the swing, the laptop, the fall into the screen.
python compose.py 0-122   (or any list, such as 70-80,118)"""
import numpy as np,cv2,sys,os
from multiprocessing import Pool
from timing import *
cv2.setNumThreads(1); W,H=1080,1920; END=START+FALL; LAP_0=int(SWING)-1; G=2.2; RING=np.array([540.,900.])
face,laptop=np.load('work/face.npy',mmap_mode='r'),np.load('work/laptop.npy',mmap_mode='r'); film2x=np.memmap('work/film2x.raw',np.uint8,'r').reshape(-1,3840,2160,3); TRACK=np.load('work/track.npy')
L16=((np.arange(65536)/65535.)**G).astype(np.float32); L8=((np.arange(256)/255.)**G).astype(np.float32)             # everything is mixed as light, not as pixel values
s5=lambda a,b,x:(lambda u:u*u*u*(u*(6*u-15)+10))(np.clip((x-a)/(b-a),0,1)); lerp=lambda a,b,t:a+(b-a)*t; S=lambda s:np.diag([s,s,1.]); move=lambda x,y:np.array([[1,0,x],[0,1,y],[0,0,1.]])
warp=lambda im,M,edge=cv2.BORDER_CONSTANT:cv2.warpPerspective(im,M,(W,H),flags=cv2.INTER_LINEAR,borderMode=edge)
spread=lambda i:((i*.7548777+.5)%1-.5,(i*.5698403+.5)%1-.5)          # an even spread of sub-pixel steps, so averaging also smooths edges
steps=lambda px,lo=8,hi=160:int(np.clip(px/3.,lo,hi))                # enough sub-frames that a streak never breaks into copies
def about(s,deg,cx,cy,tx,ty): a=np.radians(deg); c,k=s*np.cos(a),s*np.sin(a); return np.array([[c,-k,cx-c*cx+k*cy+tx],[k,c,cy-k*cx-c*cy+ty],[0,0,1.]])
def grade(x,g):
    if not g: return x
    x=x*np.float32(g['gain']); y=x@np.float32([.2126,.7152,.0722]); x=np.maximum(y[...,None]+(x-y[...,None])*g['saturation'],0); v=x**(1/G); v=v+g['contrast']*(v-.42)*v*(1-np.minimum(v,1))*4; return (np.clip((v-g['black'])/(1-g['black']),0,1)**G).astype(np.float32)
# ---------- the swing: speed rises, peaks, and dies away more slowly, like a hand does ----------
_t=np.linspace(SWING-15,SWING+20,7001); _v=2*620/(np.exp(-(_t-SWING)/.95)+np.exp((_t-SWING)/1.75)); _d=_t[1]-_t[0]; _x=np.cumsum(_v)*_d; _y=np.cumsum(_v*lerp(.50,-.10,s5(SWING-3.2,SWING+1.5,_t)))*_d; FAR=(_x[-1],_y[-1])
gone_x,gone_y,speed=[(lambda t,q=q:np.interp(t,_t,q)) for q in (_x,_y,_v)]
lean=lambda t:1.035+.045*s5(8,SWING,t)+.05*np.clip((t-(SWING-5))/5,0,1)**2                                           # a slow push in while you talk
def reach(im,side,ext,soft):                                           # carries a picture on past its edge: mirrored close by, long streaks further out
    w=im.shape[1]; X=np.arange(-ext if side<0 else 0,w if side<0 else w+ext,dtype=np.float32); q=np.where(X<0,soft*(1-np.exp(X/soft)),np.where(X>w-1,w-1-soft*(1-np.exp(-(X-w+1)/soft)),X)); i=np.clip(q,0,w-1.001); a=np.floor(i).astype(int); f=(i-a)[None,:,None].astype(np.float32); return im[:,a]*(1-f)+im[:,a+1]*f
def swing(n):
    fa=grade(L16[face[n]],GRADE.get('face')) if n<len(face) else None; lp=grade(L16[laptop[n-LAP_0]],GRADE.get('laptop')) if n>=LAP_0 else None; v=speed(n+.5); sh=float(np.clip(.5+v/250,.5,1)); K=steps(v*sh+6); acc=np.zeros((H,W,3),np.float32); el=0
    if lp is not None:
        blur=7.5*np.exp(-max(0,n-SWING)/2.)                             # the back camera finds focus as it lands
        if blur>.37: lp=cv2.GaussianBlur(lp,(0,0),blur)
        el=1700; lp=reach(lp,-1,el,90.)
    if fa is not None and n>=SWING-6: fa=reach(fa,1,1300,60.)
    for i in range(K):
        t=n+(i+.5)/K*sh; x,y=gone_x(t),gone_y(t); jx,jy=spread(i); late=s5(SWING,SWING+9,t); a=np.clip((np.arange(W,dtype=np.float32)+.5-(1080+FAR[0])/2+x)/520+.5,0,1); a=(a*a*(3-2*a))[None,:,None]
        F=about(lean(t),-5*np.clip((t-(SWING-4))/4,0,1)**2,540,900,-x+jx,y+jy)@S(W/1296); P=about(1.10-.10*late,4*(1-late),540,960,FAR[0]-x+jx,y-FAR[1]+jy)@S(W/1620)@move(-el,0)
        if lp is None or a.max()<=0: acc+=warp(fa,F,cv2.BORDER_REFLECT)
        elif fa is None or a.min()>=1: acc+=warp(lp,P,cv2.BORDER_REFLECT)
        else: acc+=warp(fa,F,cv2.BORDER_REFLECT)*(1-a)+warp(lp,P,cv2.BORDER_REFLECT)*a
    return acc/K
# ---------- where the film sits on the laptop, split into place, turn and size, and tilt, so each can be eased on its own ----------
def split(M): A=M@move(*RING); A=A/A[2,2]; p=A[:2,2]; h=A[2,:2]; return p,A[:2,:2]-np.outer(p,h),h
def join(p,J,h): A=np.eye(3); A[:2,:2]=J+np.outer(p,h); A[:2,2]=p; A[2,:2]=h; return A@move(*-RING)
def seen(i):                                                             # what the phone saw, averaged very lightly over its neighbours
    L=[(np.exp(-(j-i)**2/1.62)*(1 if j>=PLAY-11 else .25),split(TRACK[int(j>=PLAY-11),j])) for j in range(max(0,i-3),min(i+4,TRACK.shape[1])) if not np.isnan(TRACK[int(j>=PLAY-11),j]).any()]; w=np.array([l[0] for l in L]); w/=w.sum(); return join(*[np.tensordot(w,[l[1][k] for l in L],1) for k in range(3)])
def fall(n,t):                                                           # film -> reel at time t, starting from what the phone saw in frame n
    p,J,h=split(S(.5)@seen(PLAY+2*(n-START))); U,s,V=np.linalg.svd(J); R_,P=U@V,V.T@np.diag(s)@V; turn=np.arctan2(R_[1,0],R_[0,0]); f=t-START; size=np.sqrt(np.linalg.det(P)); w,Q=np.linalg.eigh(P/size)
    zoom=np.exp(2.3*np.exp((f-FALL)/3.)-2.3*np.exp(-24/3.)); m=s5(1.,FALL-3.5,f); P=Q@np.diag(w**(1-m))@Q.T*size*zoom; a=turn*(1-m); return join(lerp(p,RING,m),np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])@P,h*(1-m))
TONES=np.load('work/tones.npy') if os.path.exists('work/tones.npy') else np.repeat(L8[:,None],3,1)
def clean_film(k,own,big):                                               # own=0: looks the way the phone saw it. own=1: the film's true colors
    t=(TONES*(1-own)+L8[:,None]*own).astype(np.float32); x=np.asarray(film2x[k]); x=np.stack([t[x[...,c],c] for c in range(3)],2); return x if big else cv2.resize(x,(W,H),interpolation=cv2.INTER_AREA)
def hot(x,k=1.): w=np.clip((x.min(2)-.30)/.5,0,1); return x*(1+k*(w*w*(3-2*w))[...,None]*np.float32([4.2,3.3,2.2]))      # give white light its real strength back before it is blurred
def shoulder(x,a=.80): return np.where(x>a,a+(1-a)*(1-np.exp(-(np.maximum(x,a)-a)/(1-a))),x)
def lens(x,k):                                                           # the phone's own softness and glow
    if k<=.01: return x
    b=hot(x)-x; return cv2.GaussianBlur(x,(0,0),.4+k)+k*(.30*cv2.GaussianBlur(b,(0,0),9)+.22*cv2.GaussianBlur(b,(0,0),26))
def dive(n):
    lp=grade(L16[laptop[n-LAP_0]],GRADE.get('laptop')); f=n-START; acc=np.zeros((H,W,3),np.float32)
    if f<-6:
        for i in range(8): acc+=warp(lp,move(*spread(i))@S(W/1620),cv2.BORDER_REFLECT)
        return acc/8
    back=np.linalg.inv(seen(PLAY+2*f)); a,b=fall(n,n),fall(n,n+.5); q=np.array([[0,W,W,0],[0,0,H,H],[1,1,1,1.]]); r=b@np.linalg.inv(a)@q; far=np.abs((r/r[2]-q)[:2]).max(); K=steps(far*1.4,12,190); fast=float(np.clip(far/45,0,1))
    on,low,own=float(s5(-6,-.5,f)),float(s5(4.,9.,f)),float(s5(5.,FALL-5.5,f)); big=f>=9 and np.sqrt(np.linalg.det(b[:2,:2]/b[2,2]))>.85; fm=clean_film(max(0,f),own,big); fm=hot(fm if big else lens(fm,1-own),fast); sc=S(.5) if big else S(1)
    y=np.clip((np.arange(fm.shape[0],dtype=np.float32)*(.5 if big else 1)-1600)/90,0,1); m=np.repeat((on*(1-y)+min(on,low)*y)[:,None],fm.shape[1],1).astype(np.float32); m[:2]=m[-2:]=0; m[:,:2]=m[:,-2:]=0        # the player's buttons stay until they fade by themselves
    wt=.12+np.sin(np.pi*(np.arange(K)+.5)/K)**2; wt/=wt.mean()           # a shutter that opens and closes softly, so light streaks have soft edges
    for i in range(K):
        T=move(*spread(i))@fall(n,n+(i+.5)/K*(.5+.2*fast)); al=warp(m,T@sc) if on>0 else None; bg=warp(lp,T@back@S(2160/1620),cv2.BORDER_REPLICATE) if al is None or al.min()<1 else None
        fg=warp(fm,T@sc,cv2.BORDER_REPLICATE) if al is not None else None; acc+=float(wt[i])*(bg if fg is None else fg if bg is None else bg*(1-al[...,None])+fg*al[...,None])
    acc/=K; w=np.clip((acc.min(2)-.25)/.5,0,1)[...,None]*acc; w=cv2.resize(w,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA); glow=cv2.resize(cv2.GaussianBlur(w,(0,0),5)*.30+cv2.GaussianBlur(w,(0,0),16)*.22,(W,H),interpolation=cv2.INTER_CUBIC); return shoulder(acc+fast*np.maximum(glow,0)*np.float32([1,.72,.42]))
def draw(n): x=np.clip(swing(n) if n<=SWING+9 else dive(n),0,1)**(1/G); np.lib.format.open_memmap('work/opening.npy',mode='r+')[n]=(x*65535+.5).astype(np.uint16)
if __name__=='__main__':
    if not os.path.exists('work/opening.npy'): np.lib.format.open_memmap('work/opening.npy',mode='w+',dtype=np.uint16,shape=(END,H,W,3)).flush()
    L=[n for s in sys.argv[1].split(',') for n in (range(int(s.split('-')[0]),int(s.split('-')[1])+1) if '-' in s else [int(s)])]; L.sort(key=lambda n:n*7%11)
    with Pool(5) as p: [None for _ in p.imap_unordered(draw,L)]
    print('drew',len(L),'frames')
