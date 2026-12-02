import * as THREE from 'three';

/**
 * Rich Procedural HTML5 2D Canvas PBR Textures & Bump Maps for Three.js.
 * Ensures zero external 404s, razor-sharp grazing angles (anisotropy), and proper color spaces.
 */

const createdColorTextures: THREE.CanvasTexture[] = [];

function createTextureFromCanvas(
  drawFn: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
  width: number = 512,
  height: number = 512,
  repeatX: number = 1,
  repeatY: number = 1,
  isColor: boolean = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  drawFn(ctx, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  createdColorTextures.push(texture);
  return texture;
}

export function applyMaxAnisotropy(maxAnisotropy: number) {
  const safeMax = Math.max(1, Math.min(16, maxAnisotropy));
  for (const tex of createdColorTextures) {
    tex.anisotropy = safeMax;
    tex.needsUpdate = true;
  }
}

export function disposeAllProceduralTextures() {
  for (const tex of createdColorTextures) {
    tex.dispose();
  }
  createdColorTextures.length = 0;
}

// Deterministic pseudo-random helper so procedural textures never flicker and look crisp
function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// 0a. Lush Detailed Meadow Grass Ground Texture
export function createGrassTerrainTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(4201);

    // Rich sunlit meadow base gradient
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#72d488');
    baseGrad.addColorStop(0.5, '#66c97d');
    baseGrad.addColorStop(1, '#78db8e');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic soil & clover patches
    for (let i = 0; i < 65; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const rx = 20 + rand() * 55;
      const ry = 18 + rand() * 45;
      const tone = rand() > 0.45 ? 'rgba(64, 152, 86, 0.16)' : 'rgba(167, 243, 160, 0.14)';
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered grass blades across the canvas (wrap-safe)
    for (let i = 0; i < 3200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const len = 5 + rand() * 9;
      const lean = (rand() - 0.5) * 6;
      const green = 135 + Math.floor(rand() * 75);
      const red = 62 + Math.floor(rand() * 55);
      const blue = 68 + Math.floor(rand() * 40);
      ctx.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${0.32 + rand() * 0.35})`;
      ctx.lineWidth = 1 + rand() * 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + lean * 0.5, y - len * 0.6, x + lean, y - len);
      ctx.stroke();
    }

    // Tiny clover clusters & meadow wildflower specks
    for (let i = 0; i < 90; i++) {
      const fx = rand() * w;
      const fy = rand() * h;
      const flowerColors = ['#fef08a', '#ffffff', '#fbcfe8', '#fde68a'];
      ctx.fillStyle = flowerColors[i % flowerColors.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 1.3 + rand() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 512, 512, 34, 34);
}

export function createGrassBumpTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(4202);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 2400; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const v = 95 + Math.floor(rand() * 110);
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 4, y - 4 - rand() * 6);
      ctx.stroke();
    }
  }, 256, 256, 34, 34, false);
}

// 1. Rich Cobblestone / Stone-Paved Parkway Texture & Matching Bump Map
export function createCobblestoneTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(1001);

    // Deep weathered mortar bed
    ctx.fillStyle = '#5c534a';
    ctx.fillRect(0, 0, w, h);

    // Subtle mortar grit & moss speckles
    for (let i = 0; i < 1800; i++) {
      const mx = rand() * w;
      const my = rand() * h;
      ctx.fillStyle = rand() > 0.85 ? 'rgba(74, 124, 80, 0.25)' : 'rgba(35, 30, 26, 0.25)';
      ctx.fillRect(mx, my, 2, 2);
    }

    const rows = 8;
    const cols = 8;
    const cellW = w / cols;
    const cellH = h / rows;

    for (let r = 0; r < rows; r++) {
      const offsetX = (r % 2) * (cellW / 2);
      for (let c = -1; c <= cols; c++) {
        const x = c * cellW + offsetX;
        const y = r * cellH;

        const baseTone = 165 + Math.floor(rand() * 48);
        const warmShift = Math.floor(rand() * 18);
        const stoneR = Math.min(240, baseTone + warmShift);
        const stoneG = Math.min(234, baseTone + Math.floor(warmShift * 0.5));
        const stoneB = Math.max(120, baseTone - 12);

        const grad = ctx.createRadialGradient(
          x + cellW * 0.42,
          y + cellH * 0.38,
          4,
          x + cellW * 0.5,
          y + cellH * 0.5,
          cellW * 0.65
        );
        grad.addColorStop(0, `rgb(${Math.min(250, stoneR + 18)}, ${Math.min(245, stoneG + 16)}, ${Math.min(235, stoneB + 12)})`);
        grad.addColorStop(1, `rgb(${stoneR - 24}, ${stoneG - 26}, ${stoneB - 28})`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x + 3.5, y + 3.5, cellW - 7, cellH - 7, 9);
        ctx.fill();

        // Top-left crisp chisel highlight
        ctx.strokeStyle = 'rgba(255, 250, 240, 0.34)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner micro-veins / stone grain
        for (let g = 0; g < 6; g++) {
          const gx = x + 8 + rand() * (cellW - 18);
          const gy = y + 8 + rand() * (cellH - 18);
          ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(50,40,32,0.12)';
          ctx.fillRect(gx, gy, 2 + rand() * 4, 1.5);
        }
      }
    }
  }, 512, 512, 1, 24);
}

export function createCobblestoneBumpTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    ctx.fillStyle = '#252525';
    ctx.fillRect(0, 0, w, h);
    const rows = 8;
    const cols = 8;
    const cellW = w / cols;
    const cellH = h / rows;

    for (let r = 0; r < rows; r++) {
      const offsetX = (r % 2) * (cellW / 2);
      for (let c = -1; c <= cols; c++) {
        const x = c * cellW + offsetX;
        const y = r * cellH;
        const grad = ctx.createRadialGradient(
          x + cellW * 0.5,
          y + cellH * 0.5,
          3,
          x + cellW * 0.5,
          y + cellH * 0.5,
          cellW * 0.55
        );
        grad.addColorStop(0, '#f0f0f0');
        grad.addColorStop(0.75, '#c8c8c8');
        grad.addColorStop(1, '#454545');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x + 3.5, y + 3.5, cellW - 7, cellH - 7, 9);
        ctx.fill();
      }
    }
  }, 512, 512, 1, 24, false);
}

// 2. Detailed Apartment Plaster / Stucco + Architectural Panel Lines
export function createStuccoTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(2002);
    ctx.fillStyle = '#f6f5f2';
    ctx.fillRect(0, 0, w, h);

    // Soft plaster clouds
    for (let i = 0; i < 40; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const rad = 25 + rand() * 55;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      g.addColorStop(0, 'rgba(218, 212, 202, 0.18)');
      g.addColorStop(1, 'rgba(246, 245, 242, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }

    // Fine stucco sand grain
    for (let i = 0; i < 5500; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const dark = rand() > 0.35;
      ctx.fillStyle = dark ? `rgba(90, 82, 74, ${0.03 + rand() * 0.06})` : 'rgba(255,255,255,0.22)';
      ctx.fillRect(x, y, 1.8, 1.8);
    }

    // Subtle architectural panel expansion grooves
    ctx.strokeStyle = 'rgba(148, 144, 138, 0.25)';
    ctx.lineWidth = 2;
    for (let y = 128; y < h; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }, 512, 512, 3, 3);
}

// 3. Modern Mall Architectural Glass Curtain Wall Texture
export function createMallGlassTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#1e3a5f');
    grad.addColorStop(0.45, '#3b73a5');
    grad.addColorStop(0.7, '#295782');
    grad.addColorStop(1, '#1a3654');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Interior warm mall lights & ceiling bands seen softly behind glass
    for (let row = 0; row < 4; row++) {
      const py = row * (h / 4) + h * 0.14;
      const warmGrad = ctx.createLinearGradient(0, py - 12, 0, py + 24);
      warmGrad.addColorStop(0, 'rgba(254, 240, 138, 0.16)');
      warmGrad.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
      ctx.fillStyle = warmGrad;
      ctx.fillRect(0, py - 12, w, 36);
    }

    // Crisp aluminum curtain mullions
    const divisions = 4;
    for (let i = 0; i <= divisions; i++) {
      const pos = (i * w) / divisions;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(pos - 4, 0, 8, h);
      ctx.fillRect(0, pos - 4, w, 8);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(pos - 1, 0, 2, h);
      ctx.fillRect(0, pos - 1, w, 2);
    }

    // Diagonal sky reflection sheen
    ctx.fillStyle = 'rgba(224, 242, 254, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.65, 0);
    ctx.lineTo(0, h * 0.65);
    ctx.closePath();
    ctx.fill();
  }, 512, 512, 3, 2);
}

// 4. Traditional Gongfu Hotpot Carved Mahogany & Brass Fretwork Texture
export function createHotpotWoodTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(4004);
    ctx.fillStyle = '#5c1f14';
    ctx.fillRect(0, 0, w, h);

    // Rich mahogany grain bands & knots
    for (let y = 0; y < h; y += 8) {
      const alpha = 0.16 + rand() * 0.22;
      ctx.strokeStyle = rand() > 0.5 ? `rgba(34, 8, 4, ${alpha})` : `rgba(122, 46, 26, ${alpha})`;
      ctx.lineWidth = 2 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + Math.sin(y * 0.12) * 7, w * 0.7, y - Math.cos(y * 0.1) * 7, w, y);
      ctx.stroke();
    }

    // Plank seam lines
    ctx.strokeStyle = 'rgba(22, 5, 2, 0.55)';
    ctx.lineWidth = 3;
    for (let p = 1; p < 4; p++) {
      const py = (h * p) / 4;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }

    // Golden brass ornamental border & corner fretwork
    ctx.strokeStyle = 'rgba(245, 190, 75, 0.72)';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(20, 20, w - 40, h - 40);
  }, 512, 512, 2, 2);
}

// 5. Detailed Oak Herringbone / Plank Parquet Floor for QC House
export function createParquetTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(5005);
    ctx.fillStyle = '#b9834e';
    ctx.fillRect(0, 0, w, h);

    const planks = 8;
    const plankH = h / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * plankH;
      const cols = 3;
      const stagger = (i % 2) * (w / 6);

      for (let c = -1; c <= cols; c++) {
        const x = c * (w / cols) + stagger;
        const pw = w / cols;
        const base = 166 + Math.floor(rand() * 34);
        ctx.fillStyle = `rgb(${base}, ${Math.floor(base * 0.69)}, ${Math.floor(base * 0.41)})`;
        ctx.fillRect(x, y, pw, plankH);

        // Fine wood grain streaks
        for (let g = 0; g < 6; g++) {
          const gy = y + 5 + rand() * (plankH - 10);
          ctx.strokeStyle = rand() > 0.5 ? 'rgba(65, 32, 12, 0.16)' : 'rgba(255, 224, 178, 0.14)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x + 2, gy);
          ctx.bezierCurveTo(x + pw * 0.35, gy + 2, x + pw * 0.7, gy - 2, x + pw - 2, gy);
          ctx.stroke();
        }

        // Plank bevel joints
        ctx.strokeStyle = 'rgba(48, 24, 10, 0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, pw, plankH);
      }
    }
  }, 512, 512, 3, 3);
}

// 6. Intricate Woven Persian Rug for QC House Living Room
export function createRugTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(6006);
    ctx.fillStyle = '#8b2626';
    ctx.fillRect(0, 0, w, h);

    // Subtle woven fabric crosshatch texture
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(0, y, w, 1.5);
    }

    // Cream outer fringe frame + gold ornamental borders
    ctx.strokeStyle = '#e7d5b4';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.strokeStyle = '#d6b374';
    ctx.lineWidth = 18;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    ctx.strokeStyle = '#1b3b54';
    ctx.lineWidth = 10;
    ctx.strokeRect(46, 46, w - 92, h - 92);

    ctx.strokeStyle = '#d6b374';
    ctx.lineWidth = 3;
    ctx.strokeRect(60, 60, w - 120, h - 120);

    // Border diamond motifs
    ctx.fillStyle = '#1b3b54';
    for (let i = 72; i < w - 72; i += 28) {
      ctx.fillRect(i - 4, 22, 8, 8);
      ctx.fillRect(i - 4, h - 30, 8, 8);
    }

    // Center floral rosette medallion
    const cx = w / 2;
    const cy = h / 2;
    for (let p = 0; p < 12; p++) {
      const ang = (p / 12) * Math.PI * 2;
      ctx.fillStyle = p % 2 === 0 ? '#d6b374' : '#e7d5b4';
      ctx.beginPath();
      ctx.ellipse(
        cx + Math.cos(ang) * 58,
        cy + Math.sin(ang) * 58,
        24,
        12,
        ang,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    ctx.fillStyle = '#d6b374';
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1b3b54';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    // Fine carpet pile grain
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  }, 512, 512);
}

// 7. Framed Couple Memory Canvas (Arky & Gelo milestone vignette)
export function createMemoryPhotoTexture(caption: string, primaryColor: string = '#f08080'): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#fef9e7');
    bgGrad.addColorStop(1, primaryColor);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(16, 16, w - 32, h - 64);

    // Cute stylized silhouettes of Arky & Gelo with a heart
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.arc(w * 0.39, h * 0.38, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(w * 0.31, h * 0.47, 38, 42);

    ctx.fillStyle = '#1e2c4a';
    ctx.beginPath();
    ctx.arc(w * 0.61, h * 0.38, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(w * 0.53, h * 0.47, 38, 42);

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    const cx = w * 0.5;
    const cy = h * 0.27;
    ctx.arc(cx - 7, cy, 7, Math.PI, 0, false);
    ctx.arc(cx + 7, cy, 7, Math.PI, 0, false);
    ctx.lineTo(cx, cy + 16);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(caption, w / 2, h - 22);
  }, 256, 256);
}

// 8. Tree Bark Texture
export function createBarkTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(7007);
    ctx.fillStyle = '#5c3d2e';
    ctx.fillRect(0, 0, w, h);

    for (let x = 0; x < w; x += 7) {
      const dark = rand() > 0.45;
      ctx.strokeStyle = dark ? 'rgba(38, 22, 14, 0.55)' : 'rgba(125, 88, 66, 0.35)';
      ctx.lineWidth = 2 + rand() * 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + (rand() - 0.5) * 10, h * 0.35, x + (rand() - 0.5) * 10, h * 0.7, x, h);
      ctx.stroke();
    }
  }, 256, 256, 2, 2);
}

// 9. Leafy Canopy Foliage Texture
export function createLeafFoliageTexture(baseHex: string = '#22c55e'): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(8008);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 420; i++) {
      const lx = rand() * w;
      const ly = rand() * h;
      const rad = 6 + rand() * 11;
      const shade = rand();
      ctx.fillStyle =
        shade > 0.65
          ? 'rgba(134, 239, 172, 0.38)'
          : shade > 0.3
          ? 'rgba(21, 128, 61, 0.36)'
          : 'rgba(20, 83, 45, 0.32)';
      ctx.beginPath();
      ctx.ellipse(lx, ly, rad, rad * 0.65, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 256, 256, 2, 2);
}

// 10. Roof Tile Shingles Texture (Hotpot & Tatalon)
export function createRoofTileTexture(baseHex: string = '#4a251d'): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(9009);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    const rows = 8;
    const cols = 8;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw + ((r % 2) * cw) / 2;
        const y = r * ch;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.14)';
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, cw - 4, ch - 4, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }, 256, 256, 3, 3);
}

// 11. Boiling Spicy Hotpot Broth Texture
export function createHotpotBrothTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(9101);
    const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    grad.addColorStop(0, '#ef4444');
    grad.addColorStop(0.65, '#b91c1c');
    grad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Chili oil sheen rings & spice herbs
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = rand() > 0.45 ? 'rgba(251, 146, 60, 0.45)' : 'rgba(254, 240, 138, 0.45)';
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 2 + rand() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(rand() * w, rand() * h, 5, 3);
    }
  }, 256, 256);
}

// 12. Weathered Timber Plank Siding (Tatalon Houses)
export function createTimberWallTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(9202);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 0, w, h);

    const rows = 10;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const shade = 105 + Math.floor(rand() * 28);
      ctx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.48)}, ${Math.floor(shade * 0.16)})`;
      ctx.fillRect(0, y, w, rh);

      ctx.strokeStyle = 'rgba(30, 12, 4, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }, 256, 256, 2, 2);
}

// 13. Brushed Architectural Steel / Corporate Cladding (World Vision & Megamall)
export function createBrushedMetalTexture(baseHex: string = '#334155'): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(9303);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, y, w, 1);
    }
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  }, 256, 256, 3, 3);
}

// 14. Building Signboard Canvas Texture (SM MEGAMALL / WORLD VISION)
export function createSignTexture(
  label: string,
  bgHex: string,
  textHex: string,
  accentHex: string = '#fde047'
): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = textHex;
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2);
  }, 512, 128);
}

// 15. Character Clothing Fabric Weave (Denim / Twill / Pique Knit / Knitwear)
export function createFabricWeaveTexture(
  baseHex: string,
  style: 'pique' | 'twill' | 'jacket' = 'twill'
): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    const rand = seededRand(baseHex.charCodeAt(1) * 97 + style.length * 31);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    if (style === 'pique') {
      // Fine honeycomb cotton knit weave (like a crisp polo shirt)
      for (let y = 0; y < h; y += 6) {
        for (let x = 0; x < w; x += 6) {
          ctx.fillStyle = (x + y) % 12 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
          ctx.fillRect(x, y, 3, 3);
        }
      }
    } else if (style === 'jacket') {
      // Subtle jacket twill + front seam / zipper highlight
      for (let i = -h; i < w + h; i += 6) {
        ctx.strokeStyle = 'rgba(255,255,255,0.045)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
    } else {
      // Classic diagonal chino/pants twill
      for (let i = -h; i < w + h; i += 5) {
        ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - h, h);
        ctx.stroke();
      }
    }
  }, 256, 256, 2, 2);
}

// 16. Glowing Animated Directional Path Guide Ribbon Texture (repeats along length)
export function createPathGuideTexture(): THREE.CanvasTexture {
  return createTextureFromCanvas((ctx, w, h) => {
    // Transparent outer fade, glowing warm golden-amber track in center
    ctx.clearRect(0, 0, w, h);

    const railGrad = ctx.createLinearGradient(0, 0, w, 0);
    railGrad.addColorStop(0.0, 'rgba(251, 191, 36, 0.0)');
    railGrad.addColorStop(0.14, 'rgba(245, 158, 11, 0.35)');
    railGrad.addColorStop(0.24, 'rgba(253, 224, 71, 0.72)');
    railGrad.addColorStop(0.5, 'rgba(254, 240, 138, 0.92)');
    railGrad.addColorStop(0.76, 'rgba(253, 224, 71, 0.72)');
    railGrad.addColorStop(0.86, 'rgba(245, 158, 11, 0.35)');
    railGrad.addColorStop(1.0, 'rgba(251, 191, 36, 0.0)');
    ctx.fillStyle = railGrad;
    ctx.fillRect(0, 0, w, h);

    // Crisp luminous side guide rails
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(w * 0.2, 0, 5, h);
    ctx.fillRect(w * 0.8 - 5, 0, 5, h);

    // Forward-pointing glowing chevrons along the ribbon (pointing toward +V / destination)
    const chevronRows = 2;
    const rowH = h / chevronRows;
    for (let r = 0; r < chevronRows; r++) {
      const cy = r * rowH + rowH * 0.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.28, cy + rowH * 0.2);
      ctx.lineTo(w * 0.5, cy - rowH * 0.22);
      ctx.lineTo(w * 0.72, cy + rowH * 0.2);
      ctx.stroke();

      // Inner warm amber core inside chevron
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.95)';
      ctx.lineWidth = 6;
      ctx.stroke();
    }
  }, 256, 256, 1, 4);
}

// 17. Soft Radial Contact Shadow Texture (grounding characters, cats, and props)
export function createContactShadowTexture(): THREE.CanvasTexture {
  const tex = createTextureFromCanvas(
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const grad = ctx.createRadialGradient(cx, cy, w * 0.06, cx, cy, w * 0.48);
      grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.46)');
      grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
      grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    128,
    128,
    1,
    1,
    false
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
