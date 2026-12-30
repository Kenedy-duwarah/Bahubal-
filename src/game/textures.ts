import * as THREE from 'three';

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createSkyTexture(topHex: string, midHex: string, horizonHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.46, midHex);
  grad.addColorStop(0.76, horizonHex);
  grad.addColorStop(1.0, midHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates realistic dry textured Colosseum sand & packed earth PBR set (albedo + bump + roughness)
 */
export function createSandPbrSet(maxAnisotropy = 4): PbrTextureSet {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  aCtx.fillStyle = '#C9A474';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#EBEBEB';
  rCtx.fillRect(0, 0, size, size);

  // Subtle wind ripples & packed soil patches
  for (let i = 0; i < 48; i++) {
    const y = (i / 48) * size;
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(164,121,72,0.12)' : 'rgba(232,202,155,0.12)';
    aCtx.fillRect(0, y, size, 6);
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(105,105,105,0.22)' : 'rgba(155,155,155,0.22)';
    bCtx.fillRect(0, y, size, 5);
  }

  // Packed dirt scuffed footprints/arena wear
  for (let i = 0; i < 24; i++) {
    const cx = hash2d(i, 2.1) * size;
    const cy = hash2d(i, 8.7) * size;
    const rad = 22 + hash2d(i, 5.4) * 58;
    const g = aCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    g.addColorStop(0, 'rgba(128,89,52,0.24)');
    g.addColorStop(1, 'rgba(128,89,52,0)');
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Fine sand grain & grit micro-pebbles
  for (let i = 0; i < 8500; i++) {
    const x = hash2d(i, 1.1) * size;
    const y = hash2d(i, 9.3) * size;
    const s = 1 + hash2d(i, 4.7) * 2.6;
    const bright = hash2d(i, 6.2) > 0.5;
    aCtx.fillStyle = bright ? 'rgba(244,224,186,0.22)' : 'rgba(110,76,42,0.24)';
    aCtx.fillRect(x, y, s, s);
    bCtx.fillStyle = bright ? 'rgba(205,205,205,0.34)' : 'rgba(55,55,55,0.34)';
    bCtx.fillRect(x, y, s, s);
    rCtx.fillStyle = bright ? 'rgba(240,240,240,0.25)' : 'rgba(185,185,185,0.25)';
    rCtx.fillRect(x, y, s, s);
  }

  const wrap = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.needsUpdate = true;
    return tex;
  };

  const map = wrap(albedoCanvas, true);
  const bumpMap = wrap(bumpCanvas, false);
  const roughnessMap = wrap(roughCanvas, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates weathered Roman travertine sandstone PBR texture set for arches & pillars
 */
export function createTravertinePbrSet(maxAnisotropy = 4): PbrTextureSet {
  const size = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;

  aCtx.fillStyle = '#C9B396';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#D8D8D8';
  rCtx.fillRect(0, 0, size, size);

  // Masonry stone courses
  for (let row = 0; row < 6; row++) {
    const y = Math.round((row / 6) * size);
    const offset = row % 2 === 0 ? 0 : 28;
    aCtx.strokeStyle = 'rgba(88,69,48,0.48)';
    aCtx.lineWidth = 3;
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y);
    aCtx.stroke();
    bCtx.strokeStyle = '#323232';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();
    for (let x = offset; x < size; x += 64) {
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x, y + size / 6);
      aCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x, y + size / 6);
      bCtx.stroke();
    }
  }
  for (let i = 0; i < 2400; i++) {
    const x = hash2d(i, 3.2) * size;
    const y = hash2d(i, 7.1) * size;
    const bright = hash2d(i, 5.5) > 0.5;
    aCtx.fillStyle = bright ? 'rgba(235,218,195,0.18)' : 'rgba(92,72,50,0.22)';
    aCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = bright ? 'rgba(180,180,180,0.28)' : 'rgba(65,65,65,0.28)';
    bCtx.fillRect(x, y, 2, 2);
  }

  const wrap = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, maxAnisotropy);
    t.needsUpdate = true;
    return t;
  };
  const map = wrap(albedo, true);
  const bumpMap = wrap(bump, false);
  const roughnessMap = wrap(rough, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates vibrant red & yellow flame pattern rising from the hem of the RIGHT martial arts pant leg
 */
export function createFlamePantTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Dark charcoal base cloth at upper thigh fading into ember glow at hem
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0.0, '#1B1C20');
  baseGrad.addColorStop(0.36, '#2A1816');
  baseGrad.addColorStop(0.75, '#7A1C14');
  baseGrad.addColorStop(1.0, '#B92716');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 512);

  // Diagonal woven cloth texture
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  for (let i = -256; i < 768; i += 8) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i + 128);
    ctx.stroke();
  }

  // Outer vibrant red flame tongues rising from the hem (y = 512 upward)
  const drawFlameLayer = (fill: string, baseH: number, amp: number, freq: number, phase: number) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, 512);
    for (let x = 0; x <= 256; x += 4) {
      const wave =
        Math.sin((x / 256) * Math.PI * freq + phase) * amp +
        Math.cos((x / 256) * Math.PI * (freq * 2.1) - phase) * (amp * 0.42);
      const spike = Math.pow(Math.abs(Math.sin((x / 256) * Math.PI * (freq * 0.85) + phase * 0.5)), 2.2) * (amp * 1.15);
      const y = 512 - baseH - wave - spike;
      ctx.lineTo(x, Math.max(40, y));
    }
    ctx.lineTo(256, 512);
    ctx.closePath();
    ctx.fill();
  };

  drawFlameLayer('#D6281A', 170, 52, 6, 0.4);
  drawFlameLayer('#F26419', 120, 44, 7, 1.3);
  drawFlameLayer('#F7B801', 64, 34, 8, 2.2);
  drawFlameLayer('#FFF2A6', 24, 18, 9, 0.9);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates realistic textured dark grey denim PBR pair (albedo + bump) for the LEFT pant leg
 */
export function createDenimPbrSet(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; dispose: () => void } {
  const size = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = size;
  albedo.height = bump.height = size;
  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;

  aCtx.fillStyle = '#383C42';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  // Diagonal denim twill weave
  for (let i = -size; i < size * 2; i += 4) {
    aCtx.strokeStyle = i % 8 === 0 ? 'rgba(92,98,108,0.28)' : 'rgba(26,28,32,0.3)';
    aCtx.lineWidth = 2;
    aCtx.beginPath();
    aCtx.moveTo(0, i);
    aCtx.lineTo(size, i + size);
    aCtx.stroke();

    bCtx.strokeStyle = i % 8 === 0 ? '#A8A8A8' : '#4E4E4E';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, i);
    bCtx.lineTo(size, i + size);
    bCtx.stroke();
  }

  // Subtle washed fading & slub grain
  for (let i = 0; i < 2000; i++) {
    const x = hash2d(i, 1.9) * size;
    const y = hash2d(i, 6.4) * size;
    aCtx.fillStyle = hash2d(i, 3.3) > 0.5 ? 'rgba(130,136,146,0.12)' : 'rgba(20,22,26,0.16)';
    aCtx.fillRect(x, y, 2, 1.5);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates subtle matte skin micro-pore / light freckling bump map (linear) for Leica realism
 */
export function createSkinBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2200; i++) {
    const x = hash2d(i, 4.1) * size;
    const y = hash2d(i, 8.2) * size;
    ctx.fillStyle = hash2d(i, 2.5) > 0.5 ? 'rgba(148,148,148,0.22)' : 'rgba(110,110,110,0.22)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createFloorTexture(
  primary: string,
  secondary: string,
  pattern: 'tiles' | 'stone' | 'concrete' | 'asphalt' | 'marble' | 'clay',
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = hash2d(i, 1.3) * 512;
    const y = hash2d(i, 7.9) * 512;
    const s = 1 + hash2d(i, 3.1) * 3.5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, s, s);
  }

  ctx.strokeStyle = secondary;
  if (pattern === 'tiles') {
    ctx.lineWidth = 4;
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(240,192,90,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 472, 472);
  } else if (pattern === 'stone') {
    ctx.lineWidth = 5;
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = row % 2 === 0 ? 0 : 48;
      for (let x = offset; x < 512; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 64);
        ctx.stroke();
      }
    }
  } else if (pattern === 'marble') {
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(212,160,55,0.34)';
    ctx.strokeRect(12, 12, 488, 488);
    ctx.beginPath();
    ctx.moveTo(256, 20);
    ctx.lineTo(492, 256);
    ctx.lineTo(256, 492);
    ctx.lineTo(20, 256);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  } else if (pattern === 'clay') {
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 40; i++) {
      const r = 12 + i * 11;
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.globalAlpha = 0.16;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'asphalt') {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 22]);
    ctx.beginPath();
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 7; i++) {
      const px = hash2d(i, 4.1) * 420 + 45;
      const py = hash2d(i, 9.2) * 420 + 45;
      const rx = 25 + hash2d(i, 2.7) * 55;
      const g = ctx.createRadialGradient(px, py, 2, px, py, rx);
      g.addColorStop(0, 'rgba(10,14,24,0.36)');
      g.addColorStop(1, 'rgba(10,14,24,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rx, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(80, 120);
    ctx.lineTo(140, 165);
    ctx.lineTo(195, 148);
    ctx.lineTo(240, 210);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createFabricTexture(baseHex: string, accentHex?: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.038)';
  for (let y = 0; y < 128; y += 4) {
    ctx.fillRect(0, y, 128, 1);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.045)';
  for (let x = 0; x < 128; x += 6) {
    ctx.fillRect(x, 0, 1, 128);
  }
  if (accentHex) {
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, 108, 128, 8);
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createBuildingWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#151926';
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 10; y < 248; y += 16) {
    for (let x = 10; x < 118; x += 18) {
      const r = hash2d(x, y);
      if (r > 0.56) {
        ctx.fillStyle = r > 0.82 ? '#FFCF7A' : '#E08F44';
        ctx.globalAlpha = 0.5 + (r - 0.56) * 0.9;
        ctx.fillRect(x, y, 9, 8);
      } else {
        ctx.fillStyle = '#252E42';
        ctx.globalAlpha = 0.55;
        ctx.fillRect(x, y, 9, 8);
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates seamless 35mm Leica film grain overlay texture
 */
export function createFilmGrainDataUrl(): string {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 110 + Math.floor(Math.random() * 50);
    img.data[i] = v;
    img.data[i + 1] = v - 2;
    img.data[i + 2] = v - 5;
    img.data[i + 3] = 28;
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}
