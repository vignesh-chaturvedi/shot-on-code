"""Takes the grain out of a clip and stores the frames the reel needs.  python clean.py face|laptop part parts
Neighbouring frames are averaged wherever nothing moved, so skin, hair and text keep their detail."""
import numpy as np,cv2,sys,subprocess as sp
from timing import *
cv2.setNumThreads(2)
who,part,parts=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
LAP_0=int(SWING)-1                            # first reel frame that needs the laptop
W,H,want,rad=(1296,2304,[FACE_0+2*n for n in range(int(SWING)+5)],3) if who=='face' else (1620,2880,[PLAY+2*(n-START) for n in range(LAP_0,START+FALL+1)],2)
if parts==0: np.lib.format.open_memmap(f'work/{who}.npy',mode='w+',dtype=np.uint16,shape=(len(want),H,W,3)).flush(); sys.exit()      # part 0 of 0 only makes the empty file
out=np.lib.format.open_memmap(f'work/{who}.npy',mode='r+')
mine=[(k,j) for k,j in enumerate(want)][len(want)*part//parts:len(want)*(part+1)//parts]
a=max(0,mine[0][1]-rad); b=mine[-1][1]+rad
p=sp.Popen(['ffmpeg','-v','error','-ss','%.5f'%((a-.25)/60 if a else 0),'-i',f'work/{who}.mov','-frames:v',str(b-a+1),'-vf',f'scale={W}:{H}:flags=area+accurate_rnd+full_chroma_int,format=yuv444p16le','-f','rawvideo','-'],stdin=sp.DEVNULL,stdout=sp.PIPE)
buf={}; nx=a
def get(j):
    global nx
    while nx<=j:
        r=p.stdout.read(W*H*6)
        if len(r)<W*H*6: buf[nx]=buf[nx-1]
        else: buf[nx]=np.frombuffer(r,np.uint16).reshape(3,H,W).astype(np.float32)/256.          # 0..255 scale, tv range
        nx+=1
    return buf[j]
G=lambda x,s:cv2.GaussianBlur(x,(0,0),s); B=lambda x,r:cv2.blur(x,(2*r+1,2*r+1))
def guided(g,x,r,e): mg,mx=B(g,r),B(x,r); a_=(B(g*x,r)-mg*mx)/(B(g*g,r)-mg*mg+e); return B(a_,r)*g+B(mx-a_*mg,r)
def clean(j):
    c=get(j); get(j+rad); acc=c.copy(); w=np.ones((H,W),np.float32)
    for k in range(j-rad,j+rad+1):
        if k==j or k<0 or k not in buf: continue
        n=buf[k]; d=[G(cv2.resize(n[q]-c[q],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),1.6) for q in range(3)]
        e=np.exp(-(d[0]/1.3)**2-(d[1]/1.6)**2-(d[2]/1.6)**2); e=cv2.resize(e,(W,H),interpolation=cv2.INTER_LINEAR); acc+=n*e; w+=e
    y,u,v=acc/w
    s=np.sqrt(np.maximum(B(y*y,4)-B(y,4)**2,0)); flat=np.clip((2.6-s)/1.6,0,1); flat=G(flat,3)            # 1 on plain wall, 0 on detail
    y=y+(guided(y,y,5,6.)-y)*flat; u=guided(y,u,7,9.); v=guided(y,v,7,9.)
    Y=(y-16)/219; U=(u-128)/224; V=(v-128)/224; rgb=np.stack([Y+1.5748*V,Y-.1873*U-.4681*V,Y+1.8556*U],2); return np.clip(rgb,0,1)
for k,j in mine:
    r=clean(j); out[k]=(r*65535+.5).astype(np.uint16)
    for q in [q for q in buf if q<j-rad]: del buf[q]
out.flush(); print(who,part,'ok',mine[0],mine[-1])
