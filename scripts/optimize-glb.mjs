// Optimise a GLB for the website: weld and join meshes per material, then compress geometry with
// Meshoptimizer (EXT_meshopt_compression). Usage: node scripts/optimize-glb.mjs in.glb out.glb
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
const [, , input, output] = process.argv;
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(input);
// Materials keep their names (three.js assigns its own by name), so only geometry and textures are deduplicated;
// UV sets are kept even though the file's materials have no textures (three.js adds them).
await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }), flatten(), weld(), join({ keepNamed: false }), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(output, doc);
const meshes = doc.getRoot().listMeshes().map(m => `${m.getName()}:${m.listPrimitives().map(p => p.getMaterial()?.getName()).join('+')}`);
console.log('meshes', meshes.length, meshes.slice(0, 12).join(' | '));
