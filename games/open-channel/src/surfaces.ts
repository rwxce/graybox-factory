import * as T from 'three'

// Vite inlines these maps so the field station still works offline from file://.
const files = import.meta.glob('./materials/*.webp',{query:'?inline',import:'default',eager:true}) as Record<string,string>
const loader = new T.TextureLoader()
const cache = new Map<string,T.Texture>()
function texture(name:string,x=1,y=1,linear=false) {
  const key=name+':'+x+':'+y
  if(cache.has(key)) return cache.get(key)!
  const map = loader.load(files['./materials/'+name+'.webp'])
  if(!linear) map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(x,y);map.anisotropy=4
  cache.set(key,map)
  return map
}
export function finish(name:string,x=1,y=1,strength=.65,color=0xffffff) {
  const map=texture(name+'_Diffuse',x,y), normalMap=texture(name+'_nor_gl',x,y,true)
  const mat=new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(strength,strength),color,roughness:.79})
  if(name!=='snow_02') mat.color.multiplyScalar(1.7)
  return mat
}
export const foliage=new T.MeshLambertMaterial({
  map:texture('twig_diff'),alphaMap:texture('twig_alpha',1,1,true),alphaTest:.32,
  side:T.DoubleSide, vertexColors:true
})
// Snow settles on the upper side of each spray. Colour is interpolated down its length.
foliage.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
    diffuseColor.rgb=mix(diffuseColor.rgb*1.6,vec3(.69,.78,.9),vColor.r*.84);
  `)
}
