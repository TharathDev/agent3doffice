import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import type { WallArtId } from './roomTheme';

interface PixelArtworkMeta {
  id: WallArtId;
  title: string;
  caption: string;
  frameColor: string;
  grid: string[];
  palette: Record<string, string>;
}

/**
 * Hand-crafted 16x16 pixel-art grids rendered onto CanvasTextures with THREE.NearestFilter
 * for razor-sharp retro voxel/pixel frames on the 3D studio walls.
 */
export const PIXEL_ARTWORKS: Record<WallArtId, PixelArtworkMeta> = {
  einstein: {
    id: 'einstein',
    title: 'Einstein',
    caption: 'E = mc²',
    frameColor: '#4a3525',
    palette: {
      '.': '#2c3645',
      'b': '#364254',
      'h': '#eceff4',
      'g': '#cbd2dc',
      's': '#f2c7a5',
      'd': '#d9a47e',
      'e': '#1e222a',
      'm': '#e2e6ed',
      'c': '#586272',
      't': '#8f6542',
      'k': '#3d4554',
    },
    grid: [
      '..bbhhhhhhbbbb..',
      '.bhhhhhhhhhhbb..',
      '.hhghhhhhhhghh..',
      'hhhssssssssshhh.',
      'hhgsssssssssghh.',
      'hhgsesdssdseghh.',
      '.hhssssssssshh..',
      '.ghssdsddssshg..',
      '..hssmmmmmmssh..',
      '..bssmmmmmmssb..',
      '...bssssssssb...',
      '...bbddddddbb...',
      '..kkktcccctkkk..',
      '.kkkkttccttkkkk.',
      'kkkkkttttttkkkkk',
      'kkkkkttttttkkkkk',
    ],
  },
  this_is_fine: {
    id: 'this_is_fine',
    title: 'This Is Fine',
    caption: 'THIS IS FINE',
    frameColor: '#2a2220',
    palette: {
      '.': '#f97316',
      'r': '#dc2626',
      'o': '#fb923c',
      'y': '#fde047',
      'k': '#18181b',
      'd': '#eab308',
      'l': '#fef08a',
      'w': '#ffffff',
      't': '#78350f',
      'm': '#e4e4e7',
      'c': '#451a03',
    },
    grid: [
      'rr.o.rr.y.rr.o.r',
      'r.oy.r.oyy.r.oy.',
      '.o..kkkkkk..o..r',
      'r.kkkkkkkkkk.oy.',
      '.y..dddddd..y.o.',
      'r.oddddddddo.r.y',
      '.o.dkwddwkdo.oy.',
      'r.oddddddkdo..o.',
      '.y.ddkkkkdd..r.y',
      'r.o.dddddd.mm.o.',
      '.oy.dddddd.mcm..',
      'r..ddddddddmm.y.',
      'tttttttttttttttt',
      'tttttttttttttttt',
      'r.oy.r.oy.r.oy.r',
      'rrrrrorrrrrrorrr',
    ],
  },
  doge: {
    id: 'doge',
    title: 'Doge',
    caption: 'SUCH CODE',
    frameColor: '#3f3526',
    palette: {
      '.': '#bae6fd',
      'c': '#e0f2fe',
      'o': '#c27829',
      'd': '#e2a452',
      'l': '#f7d89c',
      'w': '#fff9eb',
      'k': '#1c1917',
      'p': '#fda4af',
      'g': '#22c55e',
      'r': '#ef4444',
    },
    grid: [
      '..c....cc....c..',
      '.oo..........oo.',
      '.odo........odo.',
      '.oddooooooooodo.',
      '..oddddddddddo..',
      '..oddddddddddo..',
      '.odddlllddllldo.',
      '.oddlkwllwklldo.',
      '.oddlwwllwwlldo.',
      '.oddwwwwwwwwddo.',
      '.oddwwwkkwwwddo.',
      '..odwwwppwwwdo..',
      '..oodwwwwwwdoo..',
      '...oooddddooo...',
      '....dddddddd....',
      '...dddddddddd...',
    ],
  },
  mona_lisa: {
    id: 'mona_lisa',
    title: 'Mona Lisa',
    caption: 'MONA PIXEL',
    frameColor: '#9c7834',
    palette: {
      '.': '#607d73',
      's': '#7e9985',
      'm': '#4f634c',
      'g': '#3b4a36',
      'h': '#241914',
      'd': '#3b281f',
      'f': '#ecc49c',
      'p': '#cfa077',
      'e': '#1c1512',
      'c': '#2d231c',
      'l': '#59422f',
    },
    grid: [
      '..sss......sss..',
      '.sssshhhhhhssss.',
      '.ssshhhhhhhhsss.',
      'mmmmhhffffhhmmmm',
      'mmmhhffffffhhmmm',
      'mmghhfeffefhhgmm',
      'ggghhffffffhhggg',
      'ggghhffppffhhggg',
      'ggghhhffffhhhggg',
      'ggghhdffffdhhggg',
      'ggghhccccccchggg',
      'ggghccccccccchgg',
      'ggccccccccccccgg',
      'ggcccclffflcccgg',
      'ggcccffffffcccgg',
      'ggccccccccccccgg',
    ],
  },
  steve_jobs: {
    id: 'steve_jobs',
    title: 'Steve Jobs',
    caption: 'THINK DIFF',
    frameColor: '#272a30',
    palette: {
      '.': '#d4d8df',
      'b': '#c2c7d0',
      'h': '#646973',
      'g': '#9ca3af',
      's': '#f2c8a8',
      'd': '#d6a582',
      'r': '#3f4552',
      'e': '#18181b',
      'k': '#141518',
      'w': '#eef2f6',
    },
    grid: [
      '................',
      '....bhhhhhhb....',
      '...bhhggggghb...',
      '...hhsssssshh...',
      '...gssssssssg...',
      '..grrrsrrsrrrg..',
      '..grergrrgrerg..',
      '..grrrsddsrrrg..',
      '...gssssssssg...',
      '...gsshgghssg...',
      '....gshhhhsg....',
      '....bddddddbb...',
      '...kkkkkkkkkk...',
      '..kkkkkkkkkkkk..',
      '.kkkkkkkkkkkkkk.',
      '.kkkkkkkkkkkkkk.',
    ],
  },
  nyan_cat: {
    id: 'nyan_cat',
    title: 'Nyan Cat',
    caption: 'NYAN.EXE',
    frameColor: '#23283d',
    palette: {
      '.': '#0f2347',
      'w': '#ffffff',
      'r': '#ef4444',
      'o': '#f97316',
      'y': '#facc15',
      'g': '#4ade80',
      'b': '#38bdf8',
      'v': '#a855f7',
      't': '#f5cba7',
      'p': '#f472b6',
      'm': '#db2777',
      'c': '#9ca3af',
      'k': '#18181b',
    },
    grid: [
      '..w..........w..',
      '.......w........',
      '....tttttttt....',
      'rrrrtppppppt....',
      'ooootpmppmptc..c',
      'yyyyttppppptcccc',
      'ggggtppmpptckcck',
      'bbbbtppppptccccc',
      'vvvvtttttttcwkkc',
      '....ttttttttcccc',
      '.....c..c..c..c.',
      '.w..............',
      '..........w.....',
      '....w...........',
      '.............w..',
      '................',
    ],
  },
  bauhaus: {
    id: 'bauhaus',
    title: 'Bauhaus',
    caption: 'STUDIO 01',
    frameColor: '#23262d',
    palette: {
      '.': '#f5f3ee',
      'k': '#18181b',
      'r': '#d94e4e',
      'y': '#eab308',
      'b': '#3898ec',
      'g': '#e5e0d5',
    },
    grid: [
      '................',
      '.rrrrrrkkyyyyyy.',
      '.rrrrrrkkyyyyyy.',
      '.rrrrrrkkyyyyyy.',
      '.rrrrrrkkyyyyyy.',
      '.rrrrrrkkyyyyyy.',
      '.rrrrrrkkyyyyyy.',
      '.kkkkkkkkkkkkkk.',
      '.kkkkkkkkkkkkkk.',
      '.ggggggkkbbbbbb.',
      '.ggggggkkbbbbbb.',
      '.ggggggkkbbbbbb.',
      '.ggggggkkbbbbbb.',
      '.ggggggkkbbbbbb.',
      '.ggggggkkbbbbbb.',
      '................',
    ],
  },
};

export const WALL_ART_OPTIONS: Array<{ id: WallArtId; label: string }> = [
  { id: 'einstein', label: 'Einstein (Pixel Portrait)' },
  { id: 'this_is_fine', label: '"This Is Fine" Dog (Meme)' },
  { id: 'doge', label: 'Doge (Meme)' },
  { id: 'mona_lisa', label: 'Mona Lisa (Pixel Portrait)' },
  { id: 'steve_jobs', label: 'Steve Jobs (Pixel Portrait)' },
  { id: 'nyan_cat', label: 'Nyan Cat (Meme)' },
  { id: 'bauhaus', label: 'Bauhaus (Minimal)' },
];

const textureCache = new Map<WallArtId, THREE.CanvasTexture>();

function getPixelTexture(artId: WallArtId): THREE.CanvasTexture {
  const existing = textureCache.get(artId);
  if (existing) return existing;

  const meta = PIXEL_ARTWORKS[artId] || PIXEL_ARTWORKS.einstein;
  const size = 16;
  const scale = 16; // 256x256 canvas with integer pixel blocks
  const canvas = document.createElement('canvas');
  canvas.width = size * scale;
  canvas.height = size * scale;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < size; y++) {
      const row = meta.grid[y] || '';
      for (let x = 0; x < size; x++) {
        const ch = row[x] || '.';
        ctx.fillStyle = meta.palette[ch] || '#1e222a';
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(artId, tex);
  return tex;
}

export const PixelWallArt: React.FC<{
  artId: WallArtId;
  position: [number, number, number];
  rotationY?: number;
  width?: number;
  height?: number;
}> = ({ artId, position, rotationY = 0, width = 1.65, height = 1.55 }) => {
  const meta = PIXEL_ARTWORKS[artId] || PIXEL_ARTWORKS.einstein;
  const texture = useMemo(() => getPixelTexture(artId), [artId]);

  const innerW = width - 0.24;
  const innerH = height - 0.24;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Outer sculpted gallery frame */}
      <mesh castShadow>
        <boxGeometry args={[width, height, 0.09]} />
        <meshStandardMaterial color={meta.frameColor} roughness={0.55} />
      </mesh>

      {/* Off-white gallery matting */}
      <mesh position={[0, 0, 0.048]}>
        <planeGeometry args={[width - 0.12, height - 0.12]} />
        <meshStandardMaterial color="#f4f1ea" roughness={0.88} />
      </mesh>

      {/* Crisp NearestFilter Pixel Artwork */}
      <mesh position={[0, 0, 0.056]}>
        <planeGeometry args={[innerW, innerH]} />
        <meshStandardMaterial map={texture} roughness={0.75} metalness={0.02} />
      </mesh>

      {/* Tiny museum brass nameplate beneath the frame */}
      <group position={[0, -height / 2 - 0.13, 0.02]}>
        <mesh>
          <boxGeometry args={[0.92, 0.16, 0.025]} />
          <meshStandardMaterial color="#272a30" roughness={0.5} />
        </mesh>
        <Text
          position={[0, 0, 0.02]}
          fontSize={0.085}
          color="#e4d4a8"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.08}
        >
          {meta.caption}
        </Text>
      </group>
    </group>
  );
};
