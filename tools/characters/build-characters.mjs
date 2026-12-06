#!/usr/bin/env node
// Build the game's character assets from CC0 sources (Quaternius).
//
//   node tools/characters/build-characters.mjs <UAL1.glb> <UAL2.glb> <modular_men dir> <modular_women dir>
//
// 1. Retargets animations from Quaternius' Universal Animation Library (CC0, UE-style
//    skeleton) onto the Ultimate Modular Men/Women rig (CC0). Every target bone gets the
//    same world-space rotation change as its source bone, after aligning bone directions
//    between the two reference poses, so the source A/T reference pose maps onto the
//    target bind pose.
// 2. Writes compressed character GLBs and one animation GLB per rig to
//    public/models/characters/.
//
// Sources and licences: see ASSET_LICENSES.md.
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, meshopt, resample } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';

const [ual1Path, ual2Path, menDir, womenDir] = process.argv.slice(2);
if (!womenDir) { console.error('usage: build-characters.mjs UAL1.glb UAL2.glb menDir womenDir'); process.exit(1); }
const OUT = path.resolve('public/models/characters');
fs.mkdirSync(OUT, { recursive: true });
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

const FPS = 30;
const ARM_IN = +(process.env.ARM_IN ?? 0.16);
const ARM_IN_CLIPS = new Set(['idle', 'idle_look', 'idle_talk', 'walk', 'walk_formal', 'jog', 'sprint', 'turn_l', 'turn_r']);
// target bone -> source bone
const MAP = {
  Hips: 'pelvis', Abdomen: 'spine_01', Torso: 'spine_02', Chest: 'spine_03', Neck: 'neck_01', Head: 'Head',
  'Shoulder.L': 'clavicle_l', 'UpperArm.L': 'upperarm_l', 'LowerArm.L': 'lowerarm_l', 'Hand.L': 'hand_l',
  'Shoulder.R': 'clavicle_r', 'UpperArm.R': 'upperarm_r', 'LowerArm.R': 'lowerarm_r', 'Hand.R': 'hand_r',
  'UpperLeg.L': 'thigh_l', 'LowerLeg.L': 'calf_l', 'Foot.L': 'foot_l',
  'UpperLeg.R': 'thigh_r', 'LowerLeg.R': 'calf_r', 'Foot.R': 'foot_r',
};
// Direction used to align a bone between reference poses: [target child, source child].
const AIM = {
  Hips: ['Abdomen', 'spine_01'], Abdomen: ['Torso', 'spine_02'], Torso: ['Chest', 'spine_03'], Chest: ['Neck', 'neck_01'], Neck: ['Head', 'Head'],
  'Shoulder.L': ['UpperArm.L', 'upperarm_l'], 'UpperArm.L': ['LowerArm.L', 'lowerarm_l'], 'LowerArm.L': ['Hand.L', 'hand_l'],
  'Shoulder.R': ['UpperArm.R', 'upperarm_r'], 'UpperArm.R': ['LowerArm.R', 'lowerarm_r'], 'LowerArm.R': ['Hand.R', 'hand_r'],
  'UpperLeg.L': ['LowerLeg.L', 'calf_l'], 'LowerLeg.L': ['Foot.L', 'foot_l'],
  'UpperLeg.R': ['LowerLeg.R', 'calf_r'], 'LowerLeg.R': ['Foot.R', 'foot_r'],
};
// [output name, source file key, source clip, loop]
const CLIPS = [
  ['idle', 'ual1', 'Idle_Loop', true],
  ['idle_look', 'ual1', 'Idle_LookAround_Loop', true],
  ['idle_talk', 'ual1', 'Idle_Talking_Loop', true],
  ['idle_radio', 'ual2', 'Idle_TalkingPhone_Loop', true],
  ['idle_arms', 'ual2', 'Idle_FoldArms_Loop', true],
  ['walk', 'ual1', 'Walk_Loop', true],
  ['walk_formal', 'ual1', 'Walk_Formal_Loop', true],
  ['jog', 'ual1', 'Jog_Fwd_Loop', true],
  ['sprint', 'ual1', 'Sprint_Loop', true],
  ['jump_start', 'ual1', 'Jump_Start', false],
  ['jump_loop', 'ual1', 'Jump_Loop', true],
  ['jump_land', 'ual1', 'Jump_Land', false],
  ['interact', 'ual1', 'Interact', false],
  ['turn_l', 'ual1', 'Turn90_L', false],
  ['turn_r', 'ual1', 'Turn90_R', false],
];

// ── Skeleton helpers ────────────────────────────────────────────────────────
function skeletonOf(doc) {
  const nodes = new Map(); const parent = new Map(); const roots = [];
  for (const scene of doc.getRoot().listScenes()) for (const n of scene.listChildren()) roots.push(n);
  const visit = (n, p) => { nodes.set(n.getName(), n); parent.set(n, p); n.listChildren().forEach(c => visit(c, n)); };
  roots.forEach(r => visit(r, null));
  return { nodes, parent, roots };
}
const lerpArr = (a, b, t, n) => Array.from({ length: n }, (_, i) => a[i] + (b[i] - a[i]) * t);
function sampler(channel) {
  const s = channel.getSampler(); const input = s.getInput().getArray(); const out = s.getOutput().getArray();
  const n = channel.getTargetPath() === 'rotation' ? 4 : 3;
  return t => {
    if (t <= input[0]) return Array.from(out.slice(0, n));
    if (t >= input[input.length - 1]) return Array.from(out.slice((input.length - 1) * n, input.length * n));
    let i = 1; while (input[i] < t) i += 1;
    const u = (t - input[i - 1]) / (input[i] - input[i - 1]);
    const a = out.slice((i - 1) * n, i * n); const b = out.slice(i * n, (i + 1) * n);
    if (n === 4) { const q = new THREE.Quaternion(...a).slerp(new THREE.Quaternion(...b), u); return [q.x, q.y, q.z, q.w]; }
    return lerpArr(a, b, u, 3);
  };
}
function clipTracks(doc, name) {
  const anim = doc.getRoot().listAnimations().find(a => a.getName() === name);
  if (!anim) throw new Error(`clip ${name} not found`);
  const tracks = new Map(); let duration = 0;
  for (const ch of anim.listChannels()) {
    const node = ch.getTargetNode(); if (!node) continue;
    const key = `${node.getName()}|${ch.getTargetPath()}`;
    tracks.set(key, sampler(ch));
    const input = ch.getSampler().getInput().getArray(); duration = Math.max(duration, input[input.length - 1]);
  }
  return { tracks, duration };
}
/** World matrices for every node, using clip values where present. */
function worldPose(skel, tracks, t) {
  const world = new Map();
  const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const p = new THREE.Vector3(); const s = new THREE.Vector3();
  const visit = (n, parentWorld) => {
    const name = n.getName();
    const tr = tracks?.get(`${name}|translation`)?.(t) ?? n.getTranslation();
    const ro = tracks?.get(`${name}|rotation`)?.(t) ?? n.getRotation();
    const sc = tracks?.get(`${name}|scale`)?.(t) ?? n.getScale();
    m.compose(p.fromArray(tr), q.fromArray(ro), s.fromArray(sc));
    const w = parentWorld ? parentWorld.clone().multiply(m) : m.clone();
    world.set(name, w);
    n.listChildren().forEach(c => visit(c, w));
  };
  skel.roots.forEach(r => visit(r, null));
  return world;
}
const rotOf = m => { const q = new THREE.Quaternion(); m.decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q; };
const posOf = m => new THREE.Vector3().setFromMatrixPosition(m);

// ── Load sources ────────────────────────────────────────────────────────────
const SRC = {};
for (const [key, file] of [['ual1', ual1Path], ['ual2', ual2Path]]) {
  const doc = await io.read(file);
  const skel = skeletonOf(doc);
  const ref = worldPose(skel, clipTracks(doc, 'A_TPose').tracks, 0);
  // Face the source the same way as the target (+Z): measure foot → toe.
  const toe = posOf(ref.get('ball_l')).sub(posOf(ref.get('foot_l')));
  const yawFix = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), toe.z < 0 ? Math.PI : 0);
  SRC[key] = { doc, skel, ref, yawFix };
  console.log(`source ${key}: ${doc.getRoot().listAnimations().length} clips, facing ${toe.z < 0 ? '-Z (rotated 180°)' : '+Z'}`);
}

// Finger chains differ between the men (2..4) and women (1..3) rigs.
function fingerMaps(tskel) {
  const map = {}; const aim = {};
  const base = tskel.nodes.has('Index1.L') ? 1 : 2;
  for (const side of ['L', 'R']) {
    const s = side.toLowerCase();
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) {
      const src = f.toLowerCase();
      const chain = [0, 1, 2].map(i => [`${f}${base + i}.${side}`, `${src}_0${i + 1}_${s}`]).filter(([t]) => tskel.nodes.has(t));
      chain.forEach(([t, so], i) => { map[t] = so; if (chain[i + 1]) aim[t] = chain[i + 1]; });
    }
    const hand = `Hand.${side}`; const mid = `Middle${base}.${side}`;
    if (tskel.nodes.has(mid)) aim[hand] = [mid, `middle_01_${s}`];
  }
  return { map, aim };
}

// ── Retarget onto one target rig ────────────────────────────────────────────
function retarget(targetDoc, label) {
  const tskel = skeletonOf(targetDoc);
  const fm = fingerMaps(tskel);
  const MAP_ = { ...MAP, ...fm.map }; const AIM_ = { ...AIM, ...fm.aim };
  const tRest = worldPose(tskel, null, 0);
  const toeT = posOf(tRest.get('Foot.L')); // sanity only
  const out = [];
  for (const [outName, srcKey, srcClip, loop] of CLIPS) {
    const S = SRC[srcKey];
    const { tracks, duration } = clipTracks(S.doc, srcClip);
    const fixM = new THREE.Matrix4().makeRotationFromQuaternion(S.yawFix);
    const sRefWorld = n => fixM.clone().multiply(S.ref.get(n));
    // Per-bone reference rotations and direction alignment.
    const align = {}; const Rs = {}; const Rt = {};
    for (const [tb, sb] of Object.entries(MAP_)) {
      Rt[tb] = rotOf(tRest.get(tb));
      Rs[tb] = rotOf(sRefWorld(sb));
      align[tb] = new THREE.Quaternion();
      if (AIM_[tb]) {
        const [tc, sc] = AIM_[tb];
        const dt = posOf(tRest.get(tc)).sub(posOf(tRest.get(tb))).normalize();
        const ds = posOf(sRefWorld(sc)).sub(posOf(sRefWorld(sb))).normalize();
        align[tb].setFromUnitVectors(ds, dt);
      }
    }
    const hipRefS = posOf(sRefWorld('pelvis')); const hipRefT = posOf(tRest.get('Hips'));
    const ratio = hipRefT.y / hipRefS.y;
    const frames = Math.max(2, Math.round(duration * FPS) + 1);
    const times = new Float32Array(frames);
    const rot = Object.fromEntries(Object.keys(MAP_).map(b => [b, new Float32Array(frames * 4)]));
    const hipT = new Float32Array(frames * 3);
    for (let f = 0; f < frames; f += 1) {
      const t = Math.min(duration, f / FPS); times[f] = t;
      const sw = worldPose(S.skel, tracks, t);
      // Target world rotations for mapped bones.
      const tw = new Map();
      for (const [tb, sb] of Object.entries(MAP_)) {
        const qs = rotOf(fixM.clone().multiply(sw.get(sb)));
        const rsAligned = align[tb].clone().multiply(Rs[tb]);
        let q = qs.multiply(rsAligned.invert()).multiply(Rt[tb]);
        // The source mannequin is broader than these characters: bring each arm chain ~9° closer to the body.
        const side = /\.L$/.test(tb) ? 1 : /\.R$/.test(tb) ? -1 : 0;
        if (side && ARM_IN_CLIPS.has(outName) && !/^(Shoulder|UpperLeg|LowerLeg|Foot)/.test(tb)) q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -side * ARM_IN).multiply(q);
        tw.set(tb, q);
      }
      // Walk the target hierarchy, converting world → local.
      const worldQ = new Map(); const worldM = new Map();
      const visit = (n, pM, pQ) => {
        const name = n.getName();
        let localQ;
        if (tw.has(name) && pQ) {
          localQ = pQ.clone().invert().multiply(tw.get(name));
          // Relax the fingers halfway towards the rest pose: the source hands close into fists.
          if (fm.map[name]) localQ = new THREE.Quaternion().fromArray(n.getRotation()).slerp(localQ, /^Thumb/.test(name) ? 0.35 : 0.22);
        }
        else localQ = new THREE.Quaternion().fromArray(n.getRotation());
        let localP = new THREE.Vector3().fromArray(n.getTranslation());
        if (name === 'Hips' && pM) {
          const sp = posOf(fixM.clone().multiply(sw.get('pelvis')));
          const d = sp.sub(hipRefS).multiplyScalar(ratio);
          const targetWorld = hipRefT.clone().add(d);
          localP = targetWorld.applyMatrix4(pM.clone().invert());
          hipT.set([localP.x, localP.y, localP.z], f * 3);
        }
        const lm = new THREE.Matrix4().compose(localP, localQ, new THREE.Vector3().fromArray(n.getScale()));
        const wm = pM ? pM.clone().multiply(lm) : lm;
        const wq = pQ ? pQ.clone().multiply(localQ) : localQ.clone();
        worldM.set(name, wm); worldQ.set(name, wq);
        if (rot[name]) rot[name].set([localQ.x, localQ.y, localQ.z, localQ.w], f * 4);
        n.listChildren().forEach(c => visit(c, wm, wq));
      };
      tskel.roots.forEach(r => visit(r, null, null));
    }
    out.push({ name: outName, loop, times, rot, hipT, duration });
  }
  console.log(`retargeted ${out.length} clips onto ${label} (hip ratio ${(posOf(tRest.get('Hips')).y).toFixed(3)})`, toeT ? '' : '');
  return out;
}

/** An animation-only GLB: the target skeleton plus clips. */
async function writeAnimations(targetDoc, clips, file) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('anims');
  const tskel = skeletonOf(targetDoc);
  const made = new Map();
  const copy = (n, parent) => {
    const c = doc.createNode(n.getName()).setTranslation(n.getTranslation()).setRotation(n.getRotation()).setScale(n.getScale());
    made.set(n.getName(), c);
    if (parent) parent.addChild(c); else scene.addChild(c);
    n.listChildren().filter(ch => !ch.getMesh()).forEach(ch => copy(ch, c));
  };
  tskel.roots.forEach(r => { if (!r.getMesh()) copy(r, null); });
  for (const clip of clips) {
    const anim = doc.createAnimation(clip.name);
    const input = doc.createAccessor().setType('SCALAR').setArray(clip.times).setBuffer(buffer);
    for (const [bone, arr] of Object.entries(clip.rot)) {
      const node = made.get(bone); if (!node) continue;
      const output = doc.createAccessor().setType('VEC4').setArray(arr).setBuffer(buffer);
      const s = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
      anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath('rotation').setSampler(s));
    }
    const hips = made.get('Hips');
    const hOut = doc.createAccessor().setType('VEC3').setArray(clip.hipT).setBuffer(buffer);
    const hs = doc.createAnimationSampler().setInput(input).setOutput(hOut).setInterpolation('LINEAR');
    anim.addSampler(hs).addChannel(doc.createAnimationChannel().setTargetNode(hips).setTargetPath('translation').setSampler(hs));
  }
  await doc.transform(resample({ tolerance: 1e-4 }), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(file, doc);
  return fs.statSync(file).size;
}

async function writeCharacter(src, file) {
  const doc = await io.read(src);
  for (const a of doc.getRoot().listAnimations()) a.dispose();
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    // Flat colours only: drop UVs; keep normals and skinning.
    for (const sem of ['TEXCOORD_0', 'TEXCOORD_1', 'COLOR_0']) if (prim.getAttribute(sem)) prim.setAttribute(sem, null);
    // The source is faceted. Normals are rebuilt smooth at load time (characters.ts), so none are shipped.
    prim.setAttribute('NORMAL', null);
  }
  // Fabric, skin and hair are matte; none of it is metal.
  for (const mat of doc.getRoot().listMaterials()) {
    const n = mat.getName().toLowerCase();
    mat.setMetallicFactor(0).setRoughnessFactor(n.includes('eye') ? 0.35 : n.includes('skin') ? 0.62 : n.includes('hair') || n.includes('brow') || n.includes('moustache') ? 0.7 : n.includes('black') || n.includes('gold') ? 0.55 : 0.82);
  }
  await doc.transform(prune(), dedup(), weld(), quantize({ quantizePosition: 14, quantizeNormal: 10 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(file, doc);
  return fs.statSync(file).size;
}

// ── Build ───────────────────────────────────────────────────────────────────
const SETS = {
  m: { dir: menDir, models: ['Suit', 'Casual', 'Casual2', 'Beach', 'Punk', 'Adventurer'] },
  f: { dir: womenDir, models: ['Suit', 'Casual', 'Formal', 'Adventurer', 'Punk'] },
};
const manifest = { generated: new Date().toISOString(), rigs: {}, characters: [] };
for (const [rig, set] of Object.entries(SETS)) {
  const reference = await io.read(path.join(set.dir, `${set.models[0]}.glb`));
  const clips = retarget(reference, rig === 'm' ? 'men rig' : 'women rig');
  const animFile = path.join(OUT, `anims-${rig}.glb`);
  const size = await writeAnimations(reference, clips, animFile);
  manifest.rigs[rig] = { file: path.basename(animFile), bytes: size, clips: clips.map(c => ({ name: c.name, duration: +c.duration.toFixed(3), loop: c.loop })) };
  for (const model of set.models) {
    const src = path.join(set.dir, `${model}.glb`);
    if (!fs.existsSync(src)) { console.warn('missing', src); continue; }
    const name = `${rig}-${model.toLowerCase()}`;
    const bytes = await writeCharacter(src, path.join(OUT, `${name}.glb`));
    manifest.characters.push({ name, rig, source: `Quaternius Ultimate Modular ${rig === 'm' ? 'Men' : 'Women'} Pack / ${model}.glb`, bytes });
    console.log(`  ${name}.glb ${(bytes / 1024).toFixed(0)} KB`);
  }
  console.log(`  anims-${rig}.glb ${(size / 1024).toFixed(0)} KB`);
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('done →', OUT);
