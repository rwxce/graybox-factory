// Downloads the CC0 models and textures from Poly Haven (https://polyhaven.com/license) and packs them small:
// models to .glb with WebP textures (gltfpack), textures to 1k WebP. Re-run to rebuild src/assets/models and src/assets/tex.
//   node tools/fetch-art.mjs          needs network, npx and cwebp
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { scratch } from '../../../skills/make-game/template/dev/scratch.mjs'

const MODELS = { bust: 'marble_bust_01', gothic: 'gothic_statue', horse: 'horse_statue_01', frame: 'fancy_picture_frame_01', torch: 'vintage_flashlight' }
const TEXTURES = { floor: 'marble_tiles', wall: 'plastered_wall_02', ceiling: 'grey_plaster' }
const tmp = scratch('night-hex-polyhaven')
const get = async (url, file) => { if (existsSync(file)) return; mkdirSync(dirname(file), { recursive: true }); const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); writeFileSync(file, Buffer.from(await r.arrayBuffer())) }
const files = async (id) => (await fetch(`https://api.polyhaven.com/files/${id}`)).json()

mkdirSync('src/assets/models', { recursive: true }); mkdirSync('src/assets/tex', { recursive: true })
for (const [name, id] of Object.entries(MODELS)) {
  const g = (await files(id)).gltf['1k'].gltf, dir = join(tmp, id)
  await get(g.url, join(dir, id + '.gltf'))
  for (const [path, inc] of Object.entries(g.include)) await get(inc.url, join(dir, path))
  // the npm gltfpack cannot write WebP, so the textures become 512 px WebP first and the .gltf points at them
  const gltf = JSON.parse(readFileSync(join(dir, id + '.gltf'), 'utf8'))
  for (const img of gltf.images ?? []) {
    if (img.uri.endsWith('.webp')) continue
    const out = img.uri.replace(/\.(jpg|png)$/, '.webp')
    execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', '512', '0', join(dir, img.uri), '-o', join(dir, out)])
    img.uri = out; img.mimeType = 'image/webp'
  }
  gltf.extensionsUsed = [...new Set([...(gltf.extensionsUsed ?? []), 'EXT_texture_webp'])]
  for (const t of gltf.textures ?? []) t.extensions = { ...t.extensions, EXT_texture_webp: { source: t.source } }
  writeFileSync(join(dir, id + '.webp.gltf'), JSON.stringify(gltf))
  execFileSync('npx', ['-y', 'gltfpack@0.25.0', '-i', join(dir, id + '.webp.gltf'), '-o', `src/assets/models/${name}.glb`, '-cc', '-si', name === 'frame' ? '1' : '0.35'], { stdio: 'inherit' })
}
for (const [name, id] of Object.entries(TEXTURES)) {
  const t = await files(id)
  for (const [map, key] of [['col', 'Diffuse'], ['nor', 'nor_gl'], ['rough', 'Rough']]) {
    const f = t[key]?.['1k']?.jpg ?? t[key]?.['1k']?.png
    if (!f) continue
    const src = join(tmp, `${id}_${map}.${f.url.split('.').pop()}`)
    await get(f.url, src)
    execFileSync('cwebp', ['-quiet', '-q', '78', src, '-o', `src/assets/tex/${name}_${map}.webp`])
  }
}
console.log('done: src/assets')
