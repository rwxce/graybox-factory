// Packs the Astra guard for the game: textures to WebP, then gltfpack (meshopt) with the skin and animations.
//   node tools/pack-guard.mjs <guard.glb from Astra>   (needs cwebp and npx)
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { scratch } from '../../../skills/make-game/template/dev/scratch.mjs'
const glb = readFileSync(process.argv[2]), dir = scratch('guard')
const jsonLen = glb.readUInt32LE(12), gltf = JSON.parse(glb.subarray(20, 20 + jsonLen).toString())
const bin = glb.subarray(20 + jsonLen + 8)
// the mesh data goes to its own file; each image is cut out and re-encoded as WebP
writeFileSync(join(dir, 'guard.bin'), bin); gltf.buffers = [{ uri: 'guard.bin', byteLength: bin.length }]
gltf.images.forEach((img, i) => {
  const v = gltf.bufferViews[img.bufferView], ext = img.mimeType === 'image/png' ? 'png' : 'jpg'
  writeFileSync(join(dir, `img${i}.${ext}`), bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength))
  execFileSync('cwebp', ['-quiet', '-q', '82', join(dir, `img${i}.${ext}`), '-o', join(dir, `img${i}.webp`)])
  delete img.bufferView; img.uri = `img${i}.webp`; img.mimeType = 'image/webp'
})
gltf.extensionsUsed = [...new Set([...(gltf.extensionsUsed ?? []), 'EXT_texture_webp'])]
for (const t of gltf.textures ?? []) t.extensions = { ...t.extensions, EXT_texture_webp: { source: t.source } }
writeFileSync(join(dir, 'guard.gltf'), JSON.stringify(gltf))
execFileSync('npx', ['-y', 'gltfpack@0.25.0', '-i', join(dir, 'guard.gltf'), '-o', 'src/assets/models/guard.glb', '-cc', '-kn'], { stdio: 'inherit' })
console.log('wrote src/assets/models/guard.glb')
