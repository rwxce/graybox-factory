import numpy as np,json,struct,io
from scipy.spatial.transform import Rotation
from PIL import Image,ImageFilter
from math import *
G=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0,1])],nodes=[dict(name='Guard',mesh=0,skin=0)],bufferViews=[],accessors=[],images=[],textures=[],materials=[],animations=[])
buf=bytearray()
def view(b):
 i=len(G['bufferViews']);G['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(b)));buf.extend(b);buf.extend(bytes(-len(buf)%4));return i
def acc(a,t='f',mat=False):
 a=np.array(a,dtype=t); d=dict(bufferView=view(a.tobytes()),componentType={'f':5126,'H':5123}[t],count=len(a),type='MAT4' if mat else 'SCALAR' if a.ndim==1 else 'VEC'+str(a.shape[1]))
 if not mat and t=='f':d.update(min=np.atleast_1d(a.min(0)).tolist(),max=np.atleast_1d(a.max(0)).tolist())
 G['accessors'].append(d);return len(G['accessors'])-1
def tex(im,fmt='JPEG'):
 b=io.BytesIO();im.save(b,fmt,quality=95);i=len(G['images']);G['images'].append(dict(bufferView=view(b.getvalue()),mimeType='image/'+fmt.lower()));G['textures'].append(dict(source=i));return dict(index=i)
def material(name,col,rough=.7,metal=0):
 d=dict(roughnessFactor=rough,metallicFactor=metal);m=dict(name=name,pbrMetallicRoughness=d,doubleSided=True)
 if isinstance(col,str):
  im=Image.open(col+'.png').convert('RGB').resize((1024,1024));d['baseColorTexture']=tex(im)
  h=np.array(im.convert('L'),float);y,x=np.gradient(h);n=np.stack([-x,-y,np.full_like(x,65)],2);n=n/np.linalg.norm(n,axis=2,keepdims=True)
  m['normalTexture']=tex(Image.fromarray((127.5+127.5*n).astype('uint8')),'PNG')
  d['metallicRoughnessTexture']=tex(Image.fromarray(np.clip(238-h*.32,0,255).astype('uint8')).convert('RGB'))
 else:d['baseColorFactor']=[(c/255)**2.2 for c in col]+[1]
 G['materials'].append(m)
for args in [('Wool','ref',.96),('Skin','face',.8),('Leather',(23,22,23),.34),('Brass',(211,157,76),.31,.72),('Twill',(33,45,65)),('Skin2',(177,122,95)),('Hair',(57,49,44)),('Steel',(147,150,155),.28,.8),('Mouth',(46,12,11)),('Rubber',(14,16,19)),('Teeth',(203,182,154))]:material(*args)
B={};P={};ib=[]
def bone(n,p,x,y,z=0):
 a=np.array([x,y,z],float);t=a-P.get(p,0);P[n]=a;B[n]=len(B);G['nodes'].append(dict(name=n,translation=t.tolist()))
 if p:G['nodes'][1+B[p]].setdefault('children',[]).append(B[n]+1)
 q=np.eye(4);q[3,:3]=-a;ib.append(q)
bone('hips',None,0,.94);bone('spine','hips',0,1.04);bone('chest','spine',0,1.27);bone('head','chest',0,1.53,.014);bone('jaw','head',0,1.61,.03)
for s,k in [(-1,'r'),(1,'l')]:
 for n,p,x,y,z in [('arm','chest',.218,1.448,0),('forearm','arm',.307,1.151,0),('hand','forearm',.378,.89,.035),('thigh','hips',.107,.93,0),('shin','thigh',.13,.507,.015),('foot','shin',.14,.095,0)]:bone(n+'_'+k,p if p in ['hips','chest'] else p+'_'+k,s*x,y,z)
bone('torch_socket','hand_r',-.377,.795,.05)
G['nodes'][-1]['rotation']=Rotation.from_euler('x',74,degrees=True).as_quat().tolist()
ib[-1][:3,:3]=Rotation.from_euler('x',74,degrees=True).as_matrix()
ib[-1][3,:3]=ib[-1][3,:3]@ib[-1][:3,:3]
G['skins']=[dict(joints=list(range(1,len(B)+1)),inverseBindMatrices=acc(ib,mat=True))]
D={}
def grid(mat,rows,fn,N=12,cap=True):
 v,uv,j,w,f=D.setdefault(mat,([],[],[],[],[]));start=len(v)
 for l,r in enumerate(rows):
  for i in range(N):
   a=2*pi*i/N;x,y,z,b,u=fn(r,sin(a),cos(a),a)
   if isinstance(b,str):b={b:1}
   v.append([x,y,z]);uv.append(u);j.append(([B[t] for t in b]+[0]*4)[:4]);w.append((list(b.values())+[0]*4)[:4])
   h=start+l*N+i;o=start+l*N+(i+1)%N
   if l and not (mat==1 and r[0]==375 and (i<2 or i>=N-2)):f.extend([h-N,o-N,h,h,o-N,o])
 if cap:
  h=start+(len(rows)-1)*N
  for i in range(1,N-1):f.extend([start,start+i+1,start+i,h,h+i,h+i+1])
def shape(m,b,rows,N=10,e=1):
 def fn(r,t,c,a):
  x,y,z,rx,rz=r;return x+rx*copysign(abs(t)**e,t),y,z+rz*copysign(abs(c)**e,c),b,[0,0]
 grid(m,rows,fn,N)
def oval(m,b,x,y,z,X,Y,Z,N=10,e=1):
 shape(m,b,[(x,y+Y*h,z,X*q,Z*q) for h,q in [(-.98,.24),(-.65,.78),(0,1),(.65,.78),(.98,.24)]],N,e)
def box(m,b,x,y,z,X,Y,Z):
 shape(m,b,[(x,y+h*Y,z,X*q,Z*q) for h,q in [(-1,.9),(-.85,1),(.85,1),(1,.9)]],8,.16)
def blend(a,b,t):
 t=max(0,min(1,t));return {a:1-t,b:t}
def cloth(rows,kind,s=1,k='',N=16):
 def fn(r,t,c,a):
  y,x,z,X,Z,u,U,v=r
  f=.014*sin(a*7+y*13)+.02*sin(a*4-y*41)
  xx=s*x+X*t*(1+f);zz=z+Z*c*(1+f);yy=y+min(X*.055,.005)*sin(3*a+y*34)
  if kind=='leg':b=blend('thigh_'+k,'shin_'+k,(.59-y)/.16) if y<.8 else blend('thigh_'+k,'hips',(y-.8)/.16)
  if kind=='arm':b=blend('arm_'+k,'forearm_'+k,(1.22-y)/.14) if y<1.38 else blend('arm_'+k,'chest',(y-1.38)/.16)
  if kind=='body':b=blend('hips','spine',(y-1)/.13) if y<1.15 else blend('spine','chest',(y-1.15)/.2)
  front=c>=0
  return xx,yy,zz,b,[((256 if front else 768)+(1 if front else -1)*(s*u+t*U))/1024,(v+(0 if front else (10 if v>760 else -5)))/1024]
 grid(0,rows,fn,N)
cloth([(y,0,z,x,d,0,u,v) for y,z,x,d,u,v in [
(.835,0,.166,.103,100,547),(.89,0,.201,.135,105,512),(.96,0,.192,.141,99,480),(1.016,0,.17,.13,92,462),(1.04,.01,.175,.143,93,432),(1.054,.015,.193,.162,99,423),(1.071,.016,.185,.16,98,412),(1.11,.018,.194,.17,100,394),(1.16,.018,.192,.163,98,365),(1.18,.014,.181,.155,94,351),(1.2,.012,.188,.161,97,340),(1.24,.006,.192,.15,98,317),(1.32,.004,.208,.15,109,274),(1.39,0,.219,.138,111,233),(1.436,0,.23,.112,114,205),(1.47,0,.206,.091,99,185),(1.496,0,.146,.075,69,171),(1.523,0,.074,.066,36,156)]], 'body',N=28)
for s,k in [(-1,'r'),(1,'l')]:
 cloth([(y,x,z,d,d*1.14,u,U,v) for y,x,z,d,u,U,v in [
 (.113,.14,0,.061,77,26,944),(.15,.14,0,.067,77,30,923),(.176,.14,.006,.063,77,29,905),(.205,.14,0,.076,76,33,885),(.246,.14,0,.071,75,35,862),(.32,.138,-.008,.076,73,36,820),(.41,.133,0,.068,70,33,766),(.475,.13,.01,.069,68,31,731),(.505,.13,.015,.078,67,35,711),(.53,.13,.013,.072,67,34,694),(.555,.13,.015,.081,67,37,679),(.62,.125,.01,.088,64,43,644),(.71,.116,0,.101,61,51,593),(.784,.109,0,.106,59,52,552),(.84,.103,0,.107,58,50,525),(.915,.098,0,.102,57,47,496),(.96,.094,0,.085,54,39,475)]],'leg',s,k)
 cloth([(y,x,z,d,d*1.14,u,U,v) for y,x,z,d,u,U,v in [
 (.893,.378,.035,.041,179,16,508),(.95,.366,.029,.045,175,16,480),(.968,.36,.025,.054,171,20,470),(.99,.356,.023,.051,169,22,459),(1.03,.343,.017,.065,162,28,439),(1.09,.324,.005,.064,151,27,404),(1.115,.317,0,.058,146,25,389),(1.136,.312,-.004,.07,145,29,378),(1.17,.302,-.003,.064,141,25,357),(1.215,.289,0,.068,135,25,332),(1.31,.26,0,.078,121,26,279),(1.393,.232,0,.079,108,24,235),(1.435,.214,0,.07,98,19,211),(1.463,.192,0,.052,86,15,194),(1.48,.174,0,.027,80,10,183)]],'arm',s,k,14)
 b='foot_'+k;x=s*.14
 shape(9,b,[(x,y,.064,d,l) for y,d,l in [(0,.059,.146),(.012,.065,.15),(.036,.065,.15),(.042,.063,.149)]],16,.63)
 shape(2,b,[(x,y,z,d,l) for y,z,d,l in [(.037,.064,.064,.148),(.071,.061,.063,.145),(.084,.053,.061,.134),(.095,.022,.059,.103),(.125,.002,.055,.077),(.175,0,.053,.065)]],16,.7)
 for i in range(4):box(9,b,x,.094+i*.007,.124-i*.013,.034,.003,.004)
 b='hand_'+k
 oval(5,b,s*.385,.85,.042,.032,.066,.048,12)
 for i in range(4):
  z=.012+i*.021
  path=[(.39,.823),(.4,.797),(.397,.771),(.375,.762),(.353,.777),(.354,.801)] if s<0 else [(.39,.824),(.397,.792),(.389,.763),(.374,.742+abs(i-2)*.009)]
  shape(5,b,[(s*x,y,z,.011*q,.011*q) for (x,y),q in zip(path[::-1],[.6]+[1]*(len(path)-1))],8)
 oval(5,b,s*.36,.833,.079,.016,.044,.019)
 oval(5,b,s*.354,.803,.078,.014,.027,.016)
 oval(4,'chest',s*.157,1.49,-.004,.059,.009,.035,10,.4)
 for h in D[4][0][-50:]:h[1]-=(abs(h[0])-.15)*.36
 oval(3,'chest',s*.126,1.506,0,.009,.004,.009,8)
shape(2,'hips',[(0,y,0,.187,.15) for y in [.985,1.035]],32)
box(7,'hips',0,1.01,.151,.033,.024,.005);box(2,'hips',0,1.01,.157,.025,.017,.003)
box(9,'hips',.185,1.03,.077,.044,.081,.032);box(2,'hips',.185,1.048,.108,.034,.032,.004)
for i in range(5):box(9,'hips',.185,1.03+i*.008,.113,.029,.002,.003)
box(9,'hips',.207,1.165,.073,.006,.065,.006)
for i in range(16):
 a=i*pi/8;oval(7,'hips',-.151+.023*sin(a),.969+.023*cos(a),.112,.005,.005,.004,6)
for i in range(3):
 x=-.164+i*.014;box(3 if i else 7,'hips',x,.918,.115,.005,.033,.003);box(7,'hips',x+.005,.892,.115,.009,.006,.003)

oval(5,'chest',0,1.54,.009,.076,.1,.074,16)
# face
def face(r,t,c,a):
 v,X,Z,d=r;y=1.768-v*.00048;x=X*t;z=.009+Z*c
 g=lambda u,w:exp(-((v-u)/w)**2)
 if c>0:
  z+=c*(d+.034*g(293,40)*exp(-(x/.017)**2)+.016*g(246,55)*exp(-(x/.011)**2)-.009*g(224,22)*exp(-((abs(x)-.033)/.022)**2)+.006*g(269,31)*exp(-((abs(x)-.047)/.024)**2))
 b=blend('head','jaw',max(0,min(1,(v-374)/8))*max(0,c)**.5)
 return x,y,z,b,[(258+min(149,X*2040)*t)/512,v/512]
grid(1,[(v,x/1000,d/1000,h/1000) for v,x,d,h in [(504,27,50,22),(490,47,64,22),(465,62,74,19),(430,71,81,12),(401,76,84,7),(387,77,85,11),(379,77,85,9),(375,77,85,9),(365,78,86,11),(337,79,87,7),(319,80,88,4),(307,81,89,3),(293,82,89,2),(277,83,90,1),(255,83,92,0),(233,82,92,0),(220,82,92,0),(206,82,93,1),(188,83,95,4),(166,84,96,2),(135,84,96,0),(85,80,90,0),(40,62,72,0),(12,32,43,0)]],face,44)
oval(6,'head',0,1.664,-.029,.089,.111,.075,20)
for s in [-1,1]:
 oval(5,'head',s*.084,1.627,.008,.016,.035,.022)
 oval(6,'head',s*.081,1.673,.014,.008,.044,.023)
oval(8,'head',0,1.578,.088,.028,.021,.009)
box(10,'head',0,1.584,.095,.017,.003,.002)
shape(4,'head',[(0,y,z,d,l) for y,z,d,l in [(1.702,0,.092,.102),(1.743,0,.1,.111),(1.764,.01,.116,.128),(1.784,.017,.113,.119),(1.8,.024,.079,.09)]],28)
shape(2,'head',[(0,y,0,.095,.105) for y in [1.704,1.734]],28)
oval(2,'head',0,1.706,.099,.09,.009,.073,20)
oval(3,'head',0,1.754,.137,.016,.019,.004)
pr=[];count=0
for m,(v,u,j,w,f) in D.items():
 v=np.array(v);u=np.array(u);f=np.reshape(f,(-1,3));n=np.zeros_like(v)
 a,b,c=v[f].transpose(1,0,2)
 for i in range(3):np.add.at(n,f[:,i],np.cross(b-a,c-a))
 n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-10)
 if m==0:
  extra=[]
  for tri in f:
   if np.ptp(u[tri,0])>.4 or (min(u[tri,0])<.5<max(u[tri,0])):
    for i,h in enumerate(tri):
     if abs(v[h,2]-np.mean(v[tri[tri<len(v)],2]))<0:pass
     if u[h,0]<.5 and v[h,2]>=-.01 and False:pass
  # mirror seam vertices
  for tri in f:
   if min(u[tri,0])<.5<max(u[tri,0]):
    for i,h in enumerate(tri):
     if u[h,0]<.5:
      tri[i]=len(v)+len(extra);extra.append(h)
  v=np.vstack([v,v[extra]]);n=np.vstack([n,n[extra]]);u=np.vstack([u,u[extra]*[-1,1]+[1,0]]);j=np.array(j)[list(range(len(j)))+extra];w=np.array(w)[list(range(len(w)))+extra]
 count+=len(f);pr.append(dict(attributes=dict(POSITION=acc(v),NORMAL=acc(n),TEXCOORD_0=acc(u),JOINTS_0=acc(j,'H'),WEIGHTS_0=acc(w)),indices=acc(f.flatten(),'H'),material=m))
print(count);G['meshes']=[dict(primitives=pr)]
for name,T in [('idle',3.6),('walk',1.2),('run',.72),('search',4),('flee',.64),('scream',1.2)]:
 anim=dict(name=name,samplers=[],channels=[]);G['animations'].append(anim);times=np.linspace(0,T,49);inp=acc(times);tracks={}
 for t in times:
  p=t/T*2*pi;q=sin(p);run=name in ['run','flee'];walk=name=='walk';moving=run or walk;panic=name=='flee';jump=name=='scream';look=name=='search'
  J=np.interp(t,[0,.1,.22,.38,.55,.72,1.2],[0,.02,.8,1,1,.74,.18]) if jump else 0
  def rot(n,x=0,y=0,z=0):tracks.setdefault(n,[]).append(Rotation.from_euler('YXZ',[y,x,z],degrees=True).as_quat())
  dy=(-.044+.042*cos(2*p) if run else -.031+.031*cos(2*p)) if moving else .003*q
  if jump:dy=np.interp(t,[0,.12,.33,.57,.82,1.2],[0,-.061,.132,-.08,-.025,0])
  tracks.setdefault('pos',[]).append([.017*q,.94+dy,-.19*J*min(1,(T-t)/.32) if jump else 0])
  rot('hips',0,6*q if moving else 0)
  rot('spine',19 if run else 4-14*J+q, -13*q if moving else 18*q if look else 0,1.3*q)
  rot('chest',1.4*q,38 if panic else 12*q if look else -6*q if moving else 0)
  rot('head',-11 if run else 4+3*cos(p)-18*J,68 if panic else 42*sin(p+.18) if look else 5*q, -9*J)
  rot('jaw',31*J+(10 if panic else 0))
  for s,k in [(-1,'r'),(1,'l')]:
   a=s*q;back=max(0,s*cos(p));bend=(19+69*back**2 if run else 5+36*back**2 if walk else 3+max(0,-dy)*470+J*15)
   rot('thigh_'+k,-(46 if run else 24)*a-bend*.52 if moving else -bend*.5+s*J*10)
   rot('shin_'+k,bend)
   rot('foot_'+k,-bend*.5+(26 if run else 14)*a if moving else -bend*.5)
   rot('arm_'+k,(12*a-22 if panic else 46*a+15 if run else 18*a if walk else 3*q)-J*48,0,s*(6+J*86+(122+15*a if panic else 0)))
   rot('forearm_'+k,-(27 if panic else 82 if run else 74 if s<0 else 13)-J*(0 if s<0 else 52),-s*9,0)
   rot('hand_'+k,0,s*7,-s*6)
 for n,data in tracks.items():
  pos=n=='pos';anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=B['hips' if pos else n]+1,path='translation' if pos else 'rotation')));anim['samplers'].append(dict(input=inp,output=acc(data)))
G['buffers']=[dict(byteLength=len(buf))];js=json.dumps(G,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
open('guard.glb','wb').write(struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(buf),len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
