// Weld, quantize and compress the exported models: node pack.mjs in.glb out.glb
import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {dedup, prune, weld, meshopt} from '@gltf-transform/functions'
import {MeshoptEncoder, MeshoptDecoder} from 'meshoptimizer'
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder})
const doc = await io.read(process.argv[2])
await doc.transform(dedup(), prune({keepAttributes: true, keepLeaves: true}), weld(), meshopt({encoder: MeshoptEncoder, level: 'high'}))
await io.write(process.argv[3], doc)
