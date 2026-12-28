"""Put your own photo on the film's line.

  python align.py eye.jpg   eyeA   --shape circle  --center .45,.48 --size .15
  python align.py shell.jpg naut   --shape spiral  --center .43,.42 --size .28
  python align.py comb.jpg  honey0 --shape hexagon --center .53,.48 --size .105 --turn 27
  python align.py tree.jpg  tree   --shape branch  --center .66,.60 --size .115

--center  the middle of the shape, as fractions of the photo's width and height. For a branch: the point where the trunk first splits
--size    how big the shape is, as a fraction of the photo's width. Circle: its radius. Hexagon: middle to corner.
          Spiral: middle to its outermost turn. Branch: about the length of the first limb after the split
--turn    degrees clockwise (hexagons should end up with a flat top)
--edge    what happens past the photo's border: black (fades out, the default), mirror or blur
--cut     keep only the circle, for photos with a messy background

Use a name from src/cuts.js to replace that picture, or a new name and add it to the list there.
Writes plates/NAME.webp and out/align-NAME.jpg, which shows the photo with the line on top. Look at that one before you render."""
import argparse,json,os,sys,cv2,numpy as np
R=330.; PITCH=.25; TURN_OUT=1.62                      # the line's radius on screen, and the spiral it can take: same numbers as src/shapes.js
p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter); a=p.add_argument
a('photo'); a('name'); a('--shape',required=True,choices=['circle','spiral','branch','hexagon']); a('--center',required=True); a('--size',type=float,required=True); a('--turn',type=float,default=0); a('--edge',default='black',choices=['black','mirror','blur']); a('--cut',action='store_true')
o=p.parse_args(); im=cv2.imread(o.photo,1)
if im is None: sys.exit('cannot read '+o.photo)
H,W=im.shape[:2]; cx,cy=[float(v) for v in o.center.split(',')]; ppu=1.3 if o.shape=='hexagon' else 1.; N=int((2760 if o.shape=='hexagon' else 2320)*ppu); target=R*ppu*(TURN_OUT if o.shape=='spiral' else 1)
def halve(im,k):                                       # shrink in clean halves first, so the last step never skips pixels
    while k<.5: im=cv2.resize(im,(im.shape[1]//2,im.shape[0]//2),interpolation=cv2.INTER_AREA); k*=2
    return im
im=halve(im,target/(o.size*W)); h,w=im.shape[:2]; c=np.array([cx*w,cy*h]); size=o.size*w
def pitch(im):
    """A spiral is a straight line once you look at it as (angle, log radius). Find the slope, the start angle and the direction that fit best."""
    k=1100/w; g=cv2.GaussianBlur(cv2.cvtColor(cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC),cv2.COLOR_BGR2GRAY).astype(np.float32),(0,0),2.2); nt=1080
    lr=np.linspace(np.log(size*k*.12),np.log(size*k*1.02),420); th=np.linspace(0,2*np.pi,nt,endpoint=False); r=np.exp(lr)[:,None]; P=cv2.remap(g,(c[0]*k+r*np.cos(th)).astype(np.float32),(c[1]*k+r*np.sin(th)).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT_101)
    P-=cv2.blur(P,(181,61)); P/=np.sqrt(np.maximum(cv2.blur(P*P,(181,61)),0))+4; wt=np.linspace(.5,1,len(lr))[:,None]; best=(-1,)
    for hand in (1,-1):
        for b in np.linspace(.10,.42,90):
            i=(np.arange(nt)[None]+np.round(hand*(lr-lr[-1])/b/(2*np.pi)*nt)[:,None].astype(int))%nt; d=(np.take_along_axis(P,(i+7)%nt,1)-np.take_along_axis(P,(i-7)%nt,1))*wt; E=np.abs(d.mean(0))+.35*np.abs(d[len(lr)//2:].mean(0)); j=int(E.argmax())
            if E[j]>best[0]: best=(E[j],b,th[j],hand)
    return best[1:]
y,x=np.mgrid[0:N,0:N].astype(np.float32); x-=N/2-.5; y-=N/2-.5; d=np.hypot(x,y)+1e-3; lb=None
if o.shape=='spiral':                                  # turn it, mirror it if needed, and gently change its pitch towards the line's
    b,t0,hand=pitch(im); g=float(np.clip(PITCH/b,.80,1.28)); rr=size*(d/target)**(1/g); an=t0+hand*np.arctan2(y,x)+np.deg2rad(o.turn); mx,my=c[0]+rr*np.cos(an),c[1]+rr*np.sin(an); lb=round(float(b*g),4); print('spiral pitch %.3f, warped to %.3f, winds %s'%(b,lb,'clockwise' if hand>0 else 'counterclockwise (mirrored)'))
else:                                                  # move, turn and scale only
    q=np.deg2rad(-o.turn); s=size/target; X,Y=x,y-(.73*R*ppu if o.shape=='branch' else 0); mx,my=c[0]+s*(X*np.cos(q)-Y*np.sin(q)),c[1]+s*(X*np.sin(q)+Y*np.cos(q))
mx,my=mx.astype(np.float32),my.astype(np.float32); out=cv2.remap(im,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT_101 if o.edge=='mirror' else cv2.BORDER_REPLICATE)
inside=np.minimum(np.minimum(mx,w-1-mx),np.minimum(my,h-1-my))*target/size          # distance to the photo's border, in pixels of the plate
if o.edge=='black': out=(out*np.clip(inside/(120*ppu),0,1)[...,None]**1.2).astype(np.uint8)
if o.edge=='blur': t=np.clip(-inside/(60*ppu),0,1)[...,None]; far=cv2.resize(cv2.GaussianBlur(cv2.resize(out,(N//8,N//8),interpolation=cv2.INTER_AREA),(0,0),22),(N,N),interpolation=cv2.INTER_CUBIC); out=(out*(1-t)+far*t).astype(np.uint8)
out=cv2.addWeighted(out,1.35,cv2.GaussianBlur(out,(0,0),1.3*ppu),-.35,0); os.makedirs('out',exist_ok=True)
from PIL import Image
rgb=out[...,::-1]; al=(np.clip(target-d+.5,0,1)*255).astype(np.uint8)
Image.fromarray(np.dstack([rgb,al]) if o.cut else rgb).save('plates/%s.webp'%o.name,quality=88,method=5,**(dict(exact=True) if o.cut else {}))
save=lambda f,D:open(f,'w').write('{\n'+',\n'.join(' "%s": %s'%(k,json.dumps(v)) for k,v in D.items())+'\n}\n')
J=json.load(open('plates/index.json')); J[o.name]=dict(f=o.name+'.webp',ppu=ppu,shape=o.shape); save('plates/index.json',J)
if lb: J=json.load(open('plates/spiral.json')); J[o.name]=lb; save('plates/spiral.json',J)
J=json.load(open('plates/look.json'))
if o.name in J: del J[o.name]; save('plates/look.json',J)                             # the old photo's own grading does not fit the new one
u,v=int(1080*ppu),int(1920*ppu); X0,Y0=N//2-u//2,int(N/2-900*ppu); view=out[max(0,Y0):Y0+v,X0:X0+u].copy(); m=np.array([N/2-X0,N/2-max(0,Y0)]); T=np.linspace(0,1,400)
if o.shape=='spiral': L=[np.stack([np.cos(-T*17.28),np.sin(-T*17.28)],1)*(TURN_OUT*np.exp(-lb*T*17.28))[:,None]]
elif o.shape=='hexagon': k=np.deg2rad(60*np.arange(7)); L=[np.stack([np.cos(k),np.sin(k)],1)]
elif o.shape=='branch': L=[np.array(z) for z in ([[0,1.75],[0,.73]],[[0,.73],[-.42,.05]],[[0,.73],[.42,.05]])]
else: L=[np.stack([np.cos(T*6.2832),np.sin(T*6.2832)],1)]
for q in L: cv2.polylines(view,[np.round((q*R*ppu+m)*8).astype(np.int32)],False,(90,255,90),int(4*ppu),cv2.LINE_AA,3)
cv2.imwrite('out/align-%s.jpg'%o.name,cv2.resize(view,(540,960),interpolation=cv2.INTER_AREA)); print('wrote plates/%s.webp, now look at out/align-%s.jpg'%(o.name,o.name))
