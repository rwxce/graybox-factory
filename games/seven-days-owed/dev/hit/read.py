# Reads what film.mjs wrote and measures it from the pictures: how long the world stood still, how far the camera moved,
# whether the one who is hit can be seen, how many bright flashes a second.   python3 dev/hit/read.py <folder> [...]
import json,sys,numpy as np
for d in sys.argv[1:]:
    L=json.load(open(d+'/log.json')); R=L['rows']; ms=1000/L['hz']; W,H=L['size']
    px=np.memmap(d+'/frames.raw',np.uint8,'r').reshape(-1,H,W,3)
    print(f"== {d}  frames {len(R)}")
    ev=[(i,e) for i,r in enumerate(R) for e in r['events'] if e['type'] in('hit','heavy','crit','kill')]
    for i,e in ev:
        # frozen: following frames in which the world's clock did not move
        n=0
        while i+1+n<len(R) and R[i+1+n]['w']==R[i+n]['w']: n+=1
        off=[abs(R[j]['at'][k]-R[j]['cam'][k]) for j in range(i,min(i+14,len(R))) for k in(0,1)]
        dead=any(e2['type']=='kill' for r in R[i:i+12] for e2 in r['events'])
        print(f"f{i:4d} {i*ms/1000:5.2f}s {e['type']:5s} {e.get('kind',''):11s} n={e.get('n','')!s:4} still {n*ms:5.0f} ms  camera max {max(off)} px")
    stop=sum(R[i]['w']==R[i-1]['w'] for i in range(1,len(R)))
    print('world time',round(R[-1]['w']-R[0]['w'],2),'still frames',stop, 'last kill at', max([i for i,e in ev if e['type']=='kill'],default=-1)*ms/1000)
