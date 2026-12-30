import * as THREE from 'three';

function applyTextureQuality(tex: THREE.CanvasTexture, anisotropy: number, srgb = true): THREE.CanvasTexture {
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/** Fine travertine/limestone architectural tile surface with subtle recessed seam border */
export function createStoneTopTexture(baseHex: string, anisotropy: number, isShadow = false): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Fine mineral grain
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * (isShadow ? 12 : 16);
    d[i] = Math.min(255, Math.max(0, d[i] + n));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);

  // Crisp subtle inset bevel border (monumental masonry look)
  ctx.strokeStyle = isShadow ? 'rgba(200, 215, 255, 0.14)' : 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  ctx.strokeStyle = isShadow ? 'rgba(0, 0, 0, 0.45)' : 'rgba(0, 0, 0, 0.11)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  // Subtle corner diamond pins
  ctx.fillStyle = isShadow ? 'rgba(180, 200, 255, 0.18)' : 'rgba(0, 0, 0, 0.08)';
  const corners = [
    [28, 28],
    [size - 28, 28],
    [28, size - 28],
    [size - 28, size - 28],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx - 4, cy);
    ctx.closePath();
    ctx.fill();
  }

  return applyTextureQuality(new THREE.CanvasTexture(canvas), anisotropy, true);
}

/** Vertical stone masonry side face with subtle ashlar lines */
export function createStoneSideTexture(baseHex: string, anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Gentle vertical ambient darkening
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  ctx.globalAlpha = 1;

  // Fine mineral grain
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle horizontal masonry seams
  ctx.strokeStyle = 'rgba(0,0,0,0.09)';
  ctx.lineWidth = 2;
  for (let y = 64; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return applyTextureQuality(tex, anisotropy, true);
}

/** Special blue rotatable block ceramic top with brass concentric compass arcs */
export function createBlueTileTexture(baseHex: string, anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Soft radial glaze highlight
  const rg = ctx.createRadialGradient(128, 128, 18, 128, 128, 170);
  rg.addColorStop(0, 'rgba(255,255,255,0.22)');
  rg.addColorStop(1, 'rgba(10,25,60,0.22)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, size, size);

  // Inlaid golden compass circles
  ctx.strokeStyle = 'rgba(245, 224, 168, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(245, 224, 168, 0.55)';
  ctx.beginPath();
  ctx.arc(128, 128, 56, 0, Math.PI * 2);
  ctx.stroke();

  // Four rotary tick markers
  ctx.fillStyle = '#f8e3a8';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const tx = 128 + Math.cos(a) * 86;
    const ty = 128 + Math.sin(a) * 86;
    ctx.beginPath();
    ctx.arc(tx, ty, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Edge bevel
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  return applyTextureQuality(new THREE.CanvasTexture(canvas), anisotropy, true);
}

/** Special yellow slidable block with subtle sliding grooves & brass chevrons */
export function createYellowTileTexture(baseHex: string, anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const rg = ctx.createRadialGradient(128, 128, 20, 128, 128, 175);
  rg.addColorStop(0, 'rgba(255,255,240,0.28)');
  rg.addColorStop(1, 'rgba(110,68,0,0.18)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, size, size);

  // Parallel sliding stripes
  ctx.strokeStyle = 'rgba(92, 58, 10, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, size - 48, size - 48);

  // Double chevron slide glyph
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.9)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(86, 98);
  ctx.lineTo(128, 62);
  ctx.lineTo(170, 98);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(86, 158);
  ctx.lineTo(128, 194);
  ctx.lineTo(170, 158);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 251, 235, 0.85)';
  ctx.beginPath();
  ctx.arc(128, 128, 9, 0, Math.PI * 2);
  ctx.fill();

  return applyTextureQuality(new THREE.CanvasTexture(canvas), anisotropy, true);
}

/** Smooth vertical sky backdrop gradient texture */
export function createSkyGradientTexture(topHex: string, bottomHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.58, bottomHex);
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial contact shadow decal */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(12, 16, 28, 0.55)');
  g.addColorStop(0.55, 'rgba(12, 16, 28, 0.18)');
  g.addColorStop(1, 'rgba(12, 16, 28, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Carved crate / pushable box texture with brass framing bands */
export function createCrateTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c88d55';
  ctx.fillRect(0, 0, size, size);

  // Subtle plank lines
  ctx.fillStyle = 'rgba(92,50,18,0.18)';
  for (let y = 0; y < size; y += 42) {
    ctx.fillRect(0, y, size, 3);
  }

  // Brass corner frame
  ctx.strokeStyle = '#e8c477';
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  // Inner carved diamond
  ctx.strokeStyle = '#6f3e19';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 62);
  ctx.lineTo(194, 128);
  ctx.lineTo(128, 194);
  ctx.lineTo(62, 128);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#f0cf88';
  ctx.beginPath();
  ctx.arc(128, 128, 14, 0, Math.PI * 2);
  ctx.fill();

  return applyTextureQuality(new THREE.CanvasTexture(canvas), anisotropy, true);
}
