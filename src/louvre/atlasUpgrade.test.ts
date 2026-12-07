import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { collectionAtlas, setAtlasQuality, upgradeCollectionAtlases } from './textures';

// The HD upgrade swaps a 4K image into a texture that was first uploaded at 2K.
// WebGL cannot write a larger image into existing storage, so the texture must be
// disposed (three.js then re-creates it at the new size). Without that, High
// quality silently keeps the 2K atlas on the GPU.
describe('collection atlas HD upgrade', () => {
  it('starts on the 2K file and re-creates the texture when the 4K image arrives', () => {
    const loads: string[] = [];
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(function (url: string) { loads.push(url); return new THREE.Texture(); });
    let deliver: ((img: HTMLImageElement) => void) | undefined;
    vi.spyOn(THREE.ImageLoader.prototype, 'load').mockImplementation(function (url: string, onLoad?: (img: HTMLImageElement) => void) { loads.push(url); deliver = onLoad; return document.createElement('img'); });

    setAtlasQuality(true);
    const tex = collectionAtlas(0);
    expect(loads[0]).toMatch(/atlas-0-2k\.jpg$/);
    const dispose = vi.spyOn(tex, 'dispose');
    const version = tex.version;

    upgradeCollectionAtlases();
    expect(loads[1]).toMatch(/atlas-0\.jpg$/);
    const img = document.createElement('img');
    deliver!(img);

    expect(tex.image).toBe(img);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(tex.version).toBeGreaterThan(version);
    expect(tex.userData.hd).toBe(true);

    // Already upgraded: no second download.
    upgradeCollectionAtlases();
    expect(loads).toHaveLength(2);
    vi.restoreAllMocks();
  });
});
