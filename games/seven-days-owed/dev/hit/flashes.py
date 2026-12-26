# WCAG 2.3.1 from the pictures: no more than three flashes in a second, unless each covers under a quarter of a central view.
# 'Still': the same with the camera's own movement taken out, for a textured floor that slides by a few pixels is not a flash.
# A flash is counted in every ninth of the screen: a quarter of its pixels rise by a tenth of full luminance or more within 3 frames.
import json,sys,numpy as np
for d in sys.argv[1:]:
    L=json.load(open(d+'/log.json')); R=L['rows']; W,H=L['size']; hz=L['hz']; px=np.memmap(d+'/frames.raw',np.uint8,'r').reshape(-1,H,W,3)
    lut=np.array([(v/255/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4) for v in range(256)],np.float32)
    lum=np.stack([lut[f]@np.array([.2126,.7152,.0722],np.float32) for f in px]); up=np.zeros((len(px),9)); still=np.zeros((len(px),9))
    ninths=lambda m:[m[y*H//3:(y+1)*H//3,x*W//3:(x+1)*W//3].mean() for y in range(3) for x in range(3)]
    for i in range(3,len(px)):
        was=lum[i-3]; up[i]=ninths((lum[i]-was>=.1)&(was<.8)); dx,dy=[int(R[i]['at'][a]-R[i-3]['at'][a]) for a in(0,1)]
        if max(abs(dx),abs(dy))<40: was=np.roll(was,(-dy,-dx),(0,1)); m=(lum[i]-was>=.1)&(was<.8); m[:max(0,-dy)]=0; m[H-max(0,dy):]=0; m[:,:max(0,-dx)]=0; m[:,W-max(0,dx):]=0; still[i]=ninths(m)
    most=lambda up:max(int((big[1:,k]&~big[:-1,k])[a:a+hz].sum()) for big in [up>.25] for k in range(9) for a in range(0,len(px),5))
    hits=sorted({i for i,r in enumerate(R) for e in r['events'] if e['type'] in('hit','heavy','crit')} | {i for i,r in enumerate(R) for e in r['events'] if e['type']=='hurt'})
    print(d.split('/')[-1],'| blows that would turn a body white, most in one second:',max(sum(1 for j in hits if a<=j<a+hz) for a in range(len(R))),'| white flashes given, most in one second:',max(r['flashed'][0] for r in R) if L['hit']=='new' else 'no limit','| refused',R[-1]['flashed'][1],'| largest bright rise in a ninth of the screen: %.0f %%'%(100*up.max()),'| over a quarter, most in one second:',most(up),'| still:',most(still))
