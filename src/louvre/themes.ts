import type * as THREE from 'three';
import { TEX } from './textures';
import type { ThemeKey } from './data';

export type CeilingKind = 'sky' | 'flat' | 'skylight' | 'vault' | 'stoneVault' | 'coffered' | 'fresco' | 'frescoVault' | 'glass' | 'canopy' | 'pyramid' | 'beams';
export type ExhibitKind =
  | 'paintings' | 'bigPaintings' | 'smallPaintings' | 'goldPaintings' | 'sculpture' | 'courtSculpture' | 'busts'
  | 'vitrines' | 'vases' | 'egyptian' | 'reliefs' | 'tribal' | 'islamic' | 'ruins' | 'treasury' | 'decorative'
  | 'napoleon' | 'jewels' | 'hall' | 'seats' | 'none' | 'mixed' | 'plaza';

export interface ThemeSpec {
  wall: () => THREE.Texture;
  wallTile: number;
  wallTint?: string;
  dado?: string;
  floor: () => THREE.Texture;
  floorTile: number;
  floorRough?: number;
  ceiling: CeilingKind;
  ceilingTex?: () => THREE.Texture;
  ceilingColor?: string;
  trim: 'gold' | 'stone' | 'dark' | 'none';
  exhibits: ExhibitKind;
  light: string;
  benches?: boolean;
  /** Painting genres that suit the room. */
  genres?: string[];
}

const plaster = (c: string) => () => TEX.plaster(c);
const parquet = () => TEX.parquet('warm');
const honey = () => TEX.parquet('honey');

export const THEMES: Record<ThemeKey, ThemeSpec> = {
  courtyard: { wall: () => TEX.facade(), wallTile: 24, floor: () => TEX.paving(), floorTile: 5, floorRough: 0.7, ceiling: 'sky', trim: 'none', exhibits: 'plaza', light: '#ffe2b0' },
  hall: { wall: () => TEX.ashlar('#ddd3c0', false), wallTile: 6, floor: () => TEX.stoneFlag('#d8cfbd'), floorTile: 6, floorRough: 0.35, ceiling: 'pyramid', ceilingColor: '#e5ddcc', trim: 'none', exhibits: 'hall', light: '#fff4e0' },
  passage: { wall: () => TEX.ashlar('#d8cdb8', false), wallTile: 5, floor: () => TEX.stoneFlag('#d3c9b5'), floorTile: 5, floorRough: 0.4, ceiling: 'flat', ceilingColor: '#e8e1d2', trim: 'none', exhibits: 'none', light: '#fff1dc' },
  auditorium: { wall: plaster('#34363d'), wallTile: 4, floor: honey, floorTile: 2.4, ceiling: 'beams', ceilingColor: '#22252b', trim: 'dark', exhibits: 'seats', light: '#ffe2bb' },
  temporary: { wall: plaster('#2c3038'), wallTile: 4, floor: () => TEX.concrete('#8c8a85'), floorTile: 5, ceiling: 'beams', ceilingColor: '#1d2026', trim: 'dark', exhibits: 'mixed', light: '#fff0da', genres: ['portrait', 'landscape', 'stilllife'] },
  frenchSculpture: { wall: () => TEX.ashlar('#dbd1bf', false), wallTile: 5, floor: () => TEX.stoneFlag('#cfc4ad'), floorTile: 5, floorRough: 0.5, ceiling: 'stoneVault', ceilingColor: '#e6ddcb', trim: 'stone', exhibits: 'sculpture', light: '#fff2df' },
  court: { wall: () => TEX.ashlar('#e2d9c6', false), wallTile: 6, floor: () => TEX.marbleLight('#e5dfd2'), floorTile: 6, floorRough: 0.3, ceiling: 'glass', trim: 'stone', exhibits: 'courtSculpture', light: '#f4f8ff' },
  medieval: { wall: () => TEX.ashlar('#8e7f69', true), wallTile: 4, floor: () => TEX.stoneFlag('#5f574b'), floorTile: 4, floorRough: 0.9, ceiling: 'flat', ceilingColor: '#2a2724', trim: 'none', exhibits: 'ruins', light: '#ffd8a8' },
  europeSculpture: { wall: plaster('#d8d2c6'), wallTile: 4, floor: () => TEX.terrazzo(), floorTile: 4, floorRough: 0.45, ceiling: 'stoneVault', ceilingColor: '#e8e2d6', trim: 'stone', exhibits: 'sculpture', light: '#fff3e2' },
  greekArchaic: { wall: plaster('#e4ddd0'), wallTile: 4, floor: () => TEX.marbleLight('#ddd5c6'), floorTile: 4, floorRough: 0.35, ceiling: 'flat', ceilingColor: '#efe9dd', trim: 'stone', exhibits: 'vitrines', light: '#fff6ea' },
  islamic: { wall: plaster('#2b2723'), wallTile: 4, floor: () => TEX.stoneFlag('#4a443c'), floorTile: 4, floorRough: 0.6, ceiling: 'canopy', ceilingColor: '#151412', trim: 'dark', exhibits: 'islamic', light: '#ffd9a0' },
  mesopotamia: { wall: plaster('#cdbfa6'), wallTile: 4, floor: () => TEX.stoneFlag('#b9ab90'), floorTile: 5, ceiling: 'flat', ceilingColor: '#e2d8c4', trim: 'stone', exhibits: 'reliefs', light: '#ffefd6' },
  khorsabad: { wall: () => TEX.ashlar('#c8b796', false), wallTile: 5, floor: () => TEX.stoneFlag('#b3a383'), floorTile: 5, ceiling: 'glass', trim: 'stone', exhibits: 'reliefs', light: '#f5f6f8' },
  iran: { wall: plaster('#bfae92'), wallTile: 4, dado: '#1f4e70', floor: () => TEX.stoneFlag('#a99a80'), floorTile: 5, ceiling: 'flat', ceilingColor: '#ded3bf', trim: 'stone', exhibits: 'vitrines', light: '#ffeed4' },
  egyptian: { wall: () => TEX.sandstone(), wallTile: 4, floor: () => TEX.stoneFlag('#bda57f'), floorTile: 4, ceiling: 'flat', ceilingColor: '#d8c7a6', trim: 'stone', exhibits: 'egyptian', light: '#ffe7c2' },
  sphinxCrypt: { wall: () => TEX.ashlar('#a49377', true), wallTile: 4, floor: () => TEX.stoneFlag('#8f826b'), floorTile: 4, floorRough: 0.8, ceiling: 'stoneVault', ceilingColor: '#9c8d74', trim: 'none', exhibits: 'none', light: '#ffd9a8' },
  greekClassical: { wall: plaster('#e8e2d6'), wallTile: 4, floor: () => TEX.marbleCheck(), floorTile: 2, floorRough: 0.25, ceiling: 'coffered', ceilingTex: () => TEX.coffered('#ddd5c4', '#efe8da'), trim: 'stone', exhibits: 'sculpture', light: '#fff6e8' },
  caryatids: { wall: () => TEX.ashlar('#ddd2bd', false), wallTile: 5, floor: () => TEX.marbleCheck(), floorTile: 2, floorRough: 0.25, ceiling: 'stoneVault', ceilingColor: '#e8dfcc', trim: 'stone', exhibits: 'sculpture', light: '#fff3e0' },
  roman: { wall: plaster('#c9b9a0'), wallTile: 4, dado: '#7a3a2a', floor: () => TEX.mosaic(), floorTile: 4, floorRough: 0.55, ceiling: 'stoneVault', ceilingColor: '#e3d6c0', trim: 'stone', exhibits: 'busts', light: '#ffefd8' },
  africaOceania: { wall: plaster('#2f3034'), wallTile: 4, floor: () => TEX.concrete('#5b5752'), floorTile: 5, ceiling: 'flat', ceilingColor: '#1b1c20', trim: 'dark', exhibits: 'tribal', light: '#ffe0b8' },
  italianSculpture: { wall: plaster('#e0d8ca'), wallTile: 4, floor: () => TEX.marbleCheck(), floorTile: 2, floorRough: 0.25, ceiling: 'stoneVault', ceilingColor: '#ece5d8', trim: 'stone', exhibits: 'sculpture', light: '#fff4e4' },
  paintingsGrand: { wall: () => TEX.damask('#6e1f1f', '#8a3530'), wallTile: 2.4, floor: parquet, floorTile: 2.4, floorRough: 0.4, ceiling: 'skylight', ceilingColor: '#e7dcc4', trim: 'gold', exhibits: 'bigPaintings', light: '#fff1dc', benches: true, genres: ['history', 'seascape'] },
  grandeGalerie: { wall: plaster('#b9b0a2'), wallTile: 4, dado: '#7d7466', floor: parquet, floorTile: 2.4, floorRough: 0.35, ceiling: 'vault', ceilingColor: '#ece6da', trim: 'gold', exhibits: 'paintings', light: '#fff5e6', benches: true, genres: ['portrait', 'history', 'gold', 'landscape'] },
  statesRoom: { wall: plaster('#3b4a5a'), wallTile: 4, floor: parquet, floorTile: 2.4, floorRough: 0.35, ceiling: 'skylight', ceilingColor: '#d9d4c8', trim: 'gold', exhibits: 'paintings', light: '#fff4e6', benches: true, genres: ['history', 'portrait'] },
  apollo: { wall: () => TEX.boiserie('#3a2a1e', '#d4af37'), wallTile: 4, floor: parquet, floorTile: 2.4, floorRough: 0.3, ceiling: 'frescoVault', ceilingTex: () => TEX.fresco(), trim: 'gold', exhibits: 'jewels', light: '#ffe6b8', genres: ['portrait'] },
  salonCarre: { wall: () => TEX.damask('#5a2422', '#6e302c'), wallTile: 2.4, floor: parquet, floorTile: 2.4, ceiling: 'coffered', ceilingTex: () => TEX.coffered('#3a2e22', '#c9a14a'), trim: 'gold', exhibits: 'goldPaintings', light: '#fff1d8', benches: true, genres: ['gold'] },
  victoryStair: { wall: () => TEX.ashlar('#d6ccb8', false), wallTile: 5, floor: () => TEX.marbleLight('#ddd5c4'), floorTile: 4, floorRough: 0.3, ceiling: 'coffered', ceilingTex: () => TEX.coffered('#2b3b5a', '#c9a14a'), trim: 'stone', exhibits: 'none', light: '#fff4e2' },
  spanish: { wall: plaster('#4a3328'), wallTile: 4, floor: parquet, floorTile: 2.4, ceiling: 'skylight', ceilingColor: '#e1d6c2', trim: 'gold', exhibits: 'paintings', light: '#fff0da', genres: ['portrait', 'stilllife', 'history'] },
  british: { wall: plaster('#2d4a3e'), wallTile: 4, floor: parquet, floorTile: 2.4, ceiling: 'skylight', ceilingColor: '#e1d9c8', trim: 'gold', exhibits: 'paintings', light: '#fff2df', genres: ['portrait', 'landscape', 'pastoral'] },
  italianPaintings: { wall: () => TEX.damask('#6e2420', '#7f322c'), wallTile: 2.4, floor: parquet, floorTile: 2.4, ceiling: 'skylight', ceilingColor: '#e3d8c3', trim: 'gold', exhibits: 'paintings', light: '#fff0da', genres: ['history', 'portrait', 'landscape'] },
  medievalTreasury: { wall: plaster('#1d2a3a'), wallTile: 4, floor: parquet, floorTile: 2.4, ceiling: 'flat', ceilingColor: '#121a24', trim: 'gold', exhibits: 'treasury', light: '#ffe2b0' },
  renaissanceArts: { wall: () => TEX.tapestry(), wallTile: 3.5, dado: '#3b2a1c', floor: parquet, floorTile: 2.4, ceiling: 'coffered', ceilingTex: () => TEX.coffered('#4a3020', '#9a7a3a'), trim: 'dark', exhibits: 'decorative', light: '#ffeacc' },
  napoleonIII: { wall: () => TEX.damask('#8a1420', '#a8303a'), wallTile: 2, dado: '#c9a14a', floor: honey, floorTile: 2.4, floorRough: 0.25, ceiling: 'fresco', ceilingTex: () => TEX.fresco(), trim: 'gold', exhibits: 'napoleon', light: '#ffdcae', genres: ['portrait'] },
  decorative1800: { wall: plaster('#5f7462'), wallTile: 4, floor: honey, floorTile: 2.4, ceiling: 'coffered', ceilingTex: () => TEX.coffered('#e6dcc6', '#c9a14a'), trim: 'gold', exhibits: 'decorative', light: '#fff0da', genres: ['portrait'] },
  royalFurniture: { wall: () => TEX.boiserie('#d8d0bc', '#c9a14a'), wallTile: 4, floor: honey, floorTile: 2.4, floorRough: 0.3, ceiling: 'flat', ceilingColor: '#efe8d8', trim: 'gold', exhibits: 'decorative', light: '#fff2df', genres: ['portrait', 'pastoral'] },
  egyptianChrono: { wall: () => TEX.sandstone(), wallTile: 4, floor: () => TEX.stoneFlag('#c2ab86'), floorTile: 4, ceiling: 'flat', ceilingColor: '#ddcdb0', trim: 'stone', exhibits: 'egyptian', light: '#ffe9c8' },
  greekVases: { wall: plaster('#d9cbb0'), wallTile: 4, dado: '#5a2a20', floor: () => TEX.marbleLight('#d8cfbe'), floorTile: 4, ceiling: 'coffered', ceilingTex: () => TEX.coffered('#6a4a2a', '#d0aa5a'), trim: 'gold', exhibits: 'vases', light: '#fff0d8' },
  northernPaintings: { wall: plaster('#5d6b73'), wallTile: 4, floor: parquet, floorTile: 2.4, ceiling: 'skylight', ceilingColor: '#e3ddd0', trim: 'gold', exhibits: 'smallPaintings', light: '#fff5e8', genres: ['interior', 'portrait', 'landscape', 'stilllife', 'seascape'] },
  medici: { wall: plaster('#4a3a38'), wallTile: 4, floor: parquet, floorTile: 2.4, ceiling: 'skylight', ceilingColor: '#e5dccb', trim: 'gold', exhibits: 'bigPaintings', light: '#fff3e0', benches: true, genres: ['history'] },
  frenchEarly: { wall: plaster('#59574e'), wallTile: 4, floor: parquet, floorTile: 2.4, ceiling: 'skylight', ceilingColor: '#e3ddd0', trim: 'gold', exhibits: 'paintings', light: '#fff2df', genres: ['portrait', 'gold', 'history'] },
  frenchPaintings: { wall: plaster('#7a6e60'), wallTile: 4, floor: parquet, floorTile: 2.4, ceiling: 'skylight', ceilingColor: '#e8e1d2', trim: 'gold', exhibits: 'paintings', light: '#fff4e4', genres: ['landscape', 'pastoral', 'history', 'portrait', 'stilllife', 'nude'] },
};
