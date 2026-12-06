# Character build

`build-characters.mjs` turns CC0 source assets into the compressed models in
`public/models/characters/`:

```
node tools/characters/build-characters.mjs \
  <Universal Animation Library>/Unreal-Godot/UAL1.glb \
  <Universal Animation Library 2>/Unreal-Godot/UAL2.glb \
  <Ultimate Modular Men>/glb-dir  <Ultimate Modular Women>/glb-dir
```

All sources are by Quaternius and released under CC0 1.0 (see `ASSET_LICENSES.md`).
The script retargets 15 animations onto both rigs, smooths shading, sets matte
materials, removes unused data and compresses everything with meshopt.
