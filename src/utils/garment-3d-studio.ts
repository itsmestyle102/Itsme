/**
 * 3D blank garment studio: 6 cotton garments built in code, rotatable 360°, with prints on 4 separate
 * areas (front, back, both sleeves). Browser only; Three.js is downloaded when init() runs.
 *
 * Each print area is its own piece of the garment surface with its own texture, so a print follows the
 * curve of the fabric and can never show through on the other side.
 * Left and right are the wearer's: the left sleeve is at +X, the front faces +Z. Units are meters.
 */
import type { BlankGarmentPreset, BlankShapeType, PrintZoneId } from '../config/site';
import type { PrintImage, PrintPlacement2D } from './print-fabric-blender';

/** The CDN build of Three.js has no types in this project. */
type Three = any;
type Vec3 = [number, number, number];

export type { PrintZoneId };

export const PRINT_ZONES: PrintZoneId[] = ['front', 'back', 'left-sleeve', 'right-sleeve'];
export const MAX_LAYERS_PER_ZONE = 4;

/** x, y = center inside the print area (0..1 from its top-left corner); scale = print width / print area width. */
export type PrintTransform3D = PrintPlacement2D;
export type PrintPresetPosition = 'center' | 'left-chest' | 'full-back' | 'sleeve-center';

/** The image must be loaded with CORS (loadImageWithCorsFailover), otherwise WebGL refuses it. */
export interface PrintAsset3D {
  code: string;
  title: string;
  image: PrintImage;
}

export interface PrintLayer3D {
  asset: PrintAsset3D;
  transform: PrintTransform3D;
}

export interface GarmentStudioOptions {
  /** A print was dragged: sync the sliders */
  onTransformChange?: (zone: PrintZoneId, transform: PrintTransform3D) => void;
  /** The active area or layer changed, by API or by touching a print on the garment */
  onActiveZoneChange?: (zone: PrintZoneId) => void;
  /** Default for new prints, see realisticBlendStrength in the studio config */
  blendStrength?: number;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));

// ==================== THREE.JS ====================

interface ThreeKit {
  THREE: Three;
  OrbitControls: Three;
  loadGltf: (url: string) => Promise<Three>;
}

let threeKit: Promise<ThreeKit> | null = null;

function loadThree(): Promise<ThreeKit> {
  // Both CDNs point the add-ons at their own copy of "three", so parts of the two must never be mixed.
  const from = async (core: string, addon: (path: string) => string): Promise<ThreeKit> => {
    const [THREE, orbit] = await Promise.all([
      import(/* @vite-ignore */ core),
      import(/* @vite-ignore */ addon('controls/OrbitControls.js')),
    ]);
    return {
      THREE,
      OrbitControls: orbit.OrbitControls,
      loadGltf: async (url) => {
        const { GLTFLoader } = await import(/* @vite-ignore */ addon('loaders/GLTFLoader.js'));
        return new GLTFLoader().loadAsync(url);
      },
    };
  };
  threeKit ??= from('https://esm.sh/three@0.169.0', (p) => `https://esm.sh/three@0.169.0/examples/jsm/${p}`)
    .catch(() =>
      from(
        'https://cdn.jsdelivr.net/npm/three@0.169.0/+esm',
        (p) => `https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/${p}/+esm`,
      ),
    )
    .catch((err) => {
      threeKit = null; // lets the visitor try again
      throw err;
    });
  return threeKit;
}

// ==================== FABRIC TEXTURES ====================

type FabricKind = 'jersey' | 'pique' | 'fleece' | 'rib';

/** Width of one texture tile on the garment, meters */
const FABRIC_TILE: Record<FabricKind, number> = { jersey: 0.13, pique: 0.1, fleece: 0.16, rib: 0.13 };

const TAU = Math.PI * 2;

/** Height of the cloth surface, 0..1, repeating at every whole u and v. */
function fabricHeight(kind: FabricKind, u: number, v: number): number {
  const knit = (columns: number) => {
    const fx = (u * columns) % 1;
    const rib = Math.pow(Math.sin(Math.PI * fx), 0.7);
    return rib * (0.66 + 0.34 * Math.sin(TAU * (v * columns * 0.75 + Math.abs(fx - 0.5) * 1.5)));
  };
  if (kind === 'jersey') return knit(56);
  if (kind === 'pique') {
    return 0.5 + 0.32 * Math.sin(TAU * 26 * (u + v)) * Math.sin(TAU * 26 * (u - v)) + 0.18 * knit(52);
  }
  if (kind === 'rib') return 0.78 * Math.pow(Math.sin(Math.PI * ((u * 26) % 1)), 0.8) + 0.22 * knit(78);
  const fluff =
    Math.sin(TAU * (7 * u + 3 * v) + 2 * Math.sin(TAU * 5 * v)) +
    Math.sin(TAU * (11 * v - 5 * u) + 2 * Math.sin(TAU * 9 * u)) +
    Math.sin(TAU * (23 * u + 17 * v)) * 0.6;
  return 0.42 + 0.09 * fluff + 0.32 * knit(44);
}

function createFabricMaps(kind: FabricKind): { normal: HTMLCanvasElement; roughness: HTMLCanvasElement } {
  const size = 512;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) height[y * size + x] = fabricHeight(kind, x / size, y / size);
  }
  const paint = (pixel: (x: number, y: number) => Vec3) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const [r, g, b] = pixel(x, y);
        image.data.set([r, g, b, 255], (y * size + x) * 4);
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  };
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  return {
    normal: paint((x, y) => {
      const nx = (at(x - 1, y) - at(x + 1, y)) * 2.4;
      const ny = (at(x, y + 1) - at(x, y - 1)) * 2.4; // canvas Y runs down, texture V runs up
      const len = Math.hypot(nx, ny, 1);
      return [127.5 + (127.5 * nx) / len, 127.5 + (127.5 * ny) / len, 127.5 + 127.5 / len];
    }),
    roughness: paint((x, y) => {
      const v = 255 - 46 * at(x, y);
      return [v, v, v];
    }),
  };
}

// ==================== GARMENT SHAPES ====================

/** Right half of the garment, meters above the hem line. */
interface GarmentPattern {
  fabric: FabricKind;
  chest: number;
  hem: number;
  depth: number;
  armpitY: number;
  shoulder: [number, number];
  neckY: number;
  neckWidth: number;
  neckDepth: number;
  neckDrop: number;
  cuffOuter: [number, number];
  cuffInner: [number, number];
  outerBend: [number, number];
  innerBend: [number, number];
  sleeveDepth: [number, number];
  /** Length of the ribbed band below hem and sleeve; 0 = plain stitched edge */
  hemRib: number;
  cuffRib: number;
}

const TEE: GarmentPattern = {
  fabric: 'jersey',
  chest: 0.214,
  hem: 0.212,
  depth: 0.11,
  armpitY: 0.43,
  shoulder: [0.2, 0.628],
  neckY: 0.688,
  neckWidth: 0.084,
  neckDepth: 0.074,
  neckDrop: 0.082,
  cuffOuter: [0.35, 0.462],
  cuffInner: [0.26, 0.356],
  outerBend: [0.292, 0.574],
  innerBend: [0.238, 0.396],
  sleeveDepth: [0.07, 0.06],
  hemRib: 0,
  cuffRib: 0,
};

const PATTERNS: Record<BlankShapeType, GarmentPattern> = {
  'oversize-tee': {
    fabric: 'jersey',
    chest: 0.254,
    hem: 0.25,
    depth: 0.128,
    armpitY: 0.43,
    shoulder: [0.244, 0.644],
    neckY: 0.712,
    neckWidth: 0.09,
    neckDepth: 0.08,
    neckDrop: 0.082,
    cuffOuter: [0.412, 0.424],
    cuffInner: [0.308, 0.314],
    outerBend: [0.352, 0.564],
    innerBend: [0.276, 0.378],
    sleeveDepth: [0.08, 0.074],
    hemRib: 0,
    cuffRib: 0,
  },
  'regular-tee': TEE,
  'long-sleeve': {
    ...TEE,
    cuffOuter: [0.404, 0.088],
    cuffInner: [0.336, 0.072],
    outerBend: [0.33, 0.46],
    innerBend: [0.264, 0.25],
    sleeveDepth: [0.07, 0.036],
    cuffRib: 0.05,
  },
  polo: { ...TEE, fabric: 'pique', neckDrop: 0.074, cuffRib: 0.022 },
  hoodie: {
    fabric: 'fleece',
    chest: 0.256,
    hem: 0.242,
    depth: 0.144,
    armpitY: 0.4,
    shoulder: [0.236, 0.636],
    neckY: 0.7,
    neckWidth: 0.098,
    neckDepth: 0.088,
    neckDrop: 0.078,
    cuffOuter: [0.45, 0.09],
    cuffInner: [0.37, 0.068],
    outerBend: [0.372, 0.46],
    innerBend: [0.296, 0.23],
    sleeveDepth: [0.088, 0.046],
    hemRib: 0.062,
    cuffRib: 0.062,
  },
  sweater: {
    fabric: 'fleece',
    chest: 0.244,
    hem: 0.232,
    depth: 0.132,
    armpitY: 0.41,
    shoulder: [0.228, 0.634],
    neckY: 0.694,
    neckWidth: 0.09,
    neckDepth: 0.08,
    neckDrop: 0.07,
    cuffOuter: [0.43, 0.088],
    cuffInner: [0.356, 0.068],
    outerBend: [0.356, 0.46],
    innerBend: [0.284, 0.24],
    sleeveDepth: [0.082, 0.042],
    hemRib: 0.058,
    cuffRib: 0.058,
  },
};

/** A rows x cols surface. Seen from outside, columns run to the right and rows run up. */
interface Grid {
  cols: number;
  rows: number;
  pos: Float32Array;
  normal: Float32Array;
  /** Meters */
  uv: Float32Array;
  /** Baked shadow, 0..1 */
  shade: Float32Array;
}

function createGrid(cols: number, rows: number, point: (col: number, row: number) => Vec3): Grid {
  const count = cols * rows;
  const grid: Grid = {
    cols,
    rows,
    pos: new Float32Array(count * 3),
    normal: new Float32Array(count * 3),
    uv: new Float32Array(count * 2),
    shade: new Float32Array(count).fill(1),
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) grid.pos.set(point(i, j), (j * cols + i) * 3);
  }
  return grid;
}

const pointOf = (g: Grid, i: number, j: number): Vec3 => {
  const o = (j * g.cols + i) * 3;
  return [g.pos[o], g.pos[o + 1], g.pos[o + 2]];
};
const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Smooth normals across all given grids: points at the same place share one normal, so seams stay invisible. */
function computeNormals(grids: Grid[]): void {
  const shared = new Map<string, Vec3>();
  const keyAt = (g: Grid, o: number) =>
    `${Math.round(g.pos[o] * 2e4)},${Math.round(g.pos[o + 1] * 2e4)},${Math.round(g.pos[o + 2] * 2e4)}`;
  for (const g of grids) {
    const { cols, rows, pos } = g;
    const add = (o: number, nx: number, ny: number, nz: number) => {
      const key = keyAt(g, o);
      const sum = shared.get(key);
      if (sum) {
        sum[0] += nx;
        sum[1] += ny;
        sum[2] += nz;
      } else shared.set(key, [nx, ny, nz]);
    };
    for (let j = 0; j + 1 < rows; j++) {
      for (let i = 0; i + 1 < cols; i++) {
        const a = (j * cols + i) * 3;
        const b = a + 3;
        const d = a + cols * 3;
        const c = d + 3;
        // Cross product of the diagonals = area-weighted normal of the cell
        const ux = pos[c] - pos[a];
        const uy = pos[c + 1] - pos[a + 1];
        const uz = pos[c + 2] - pos[a + 2];
        const vx = pos[d] - pos[b];
        const vy = pos[d + 1] - pos[b + 1];
        const vz = pos[d + 2] - pos[b + 2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        for (const o of [a, b, c, d]) add(o, nx, ny, nz);
      }
    }
  }
  for (const g of grids) {
    for (let o = 0; o < g.pos.length; o += 3) {
      const [x, y, z] = shared.get(keyAt(g, o)) || [0, 0, 1];
      const len = Math.hypot(x, y, z) || 1;
      g.normal[o] = x / len;
      g.normal[o + 1] = y / len;
      g.normal[o + 2] = z / len;
    }
  }
}

/** Pushes the surface along its normals. The offset only depends on the place, so neighbours stay joined. */
function displace(grids: Grid[], offsetAt: (g: Grid, col: number, row: number) => number): void {
  computeNormals(grids);
  for (const g of grids) {
    for (let j = 0; j < g.rows; j++) {
      for (let i = 0; i < g.cols; i++) {
        const p = j * g.cols + i;
        const offset = offsetAt(g, i, j);
        for (let k = 0; k < 3; k++) g.pos[p * 3 + k] += g.normal[p * 3 + k] * offset;
        g.shade[p] = clamp(1 + offset * 16, 0.84, 1.05); // valleys catch less light
      }
    }
  }
  computeNormals(grids);
}

// ---------- Torso ----------

const TORSO_COLS = 112;
const TORSO_ROWS = 96;

/** Roundness of the body: 2 = ellipse, higher = boxier */
const BODY_POWER = 2.5;

/** Cross section by arc length: s 0..1 from the front center to the side seam -> x 0..1. */
function crossSection(aspect: number): (s: number) => number {
  const steps = 400;
  const points: [number, number][] = [];
  const lengths = [0];
  for (let i = 0; i <= steps; i++) {
    const angle = (Math.PI / 2) * (i / steps);
    points.push([Math.pow(Math.sin(angle), 2 / BODY_POWER), Math.pow(Math.cos(angle), 2 / BODY_POWER)]);
    if (i) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], (points[i][1] - points[i - 1][1]) * aspect));
  }
  return (s) => {
    if (s >= 1) return 1;
    const target = s * lengths[steps];
    let i = 1;
    while (lengths[i] < target) i++;
    const t = (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
    return lerp(points[i - 1][0], points[i][0], t);
  };
}

/** 0 at the shoulder, 1 at the center: how far the neckline has dropped. Starts flat, so the collar has no corner there. */
const neckCurve = (forward: number) => (1.25 * forward * forward) / (forward + 0.25);

function buildTorsoPanel(f: GarmentPattern, side: 1 | -1, section: (s: number) => number): Grid {
  const cols = TORSO_COLS + 1;
  const rows = TORSO_ROWS + 1;
  const drop = side > 0 ? f.neckDrop : 0.02;
  const [shoulderX, shoulderY] = f.shoulder;
  // Share of the columns that end at the neckline instead of the shoulder seam
  const neckShare = 0.4;

  return createGrid(cols, rows, (i, j) => {
    const across = (i / TORSO_COLS) * 2 - 1;
    const s = Math.abs(across);
    // Columns run to the right as seen from outside, so the back panel is mirrored.
    const sign = Math.sign(across) * side;
    const v = 1 - Math.pow(1 - j / TORSO_ROWS, 1.3);

    // Side edge: straight up to the armpit, then along the armhole to the shoulder tip
    const edgeY = v * shoulderY;
    let edgeX: number;
    if (edgeY <= f.armpitY) edgeX = lerp(f.hem, f.chest, smoothstep(0, f.armpitY, edgeY)) - 0.006 * Math.sin((Math.PI * edgeY) / f.armpitY);
    else {
      const t = (edgeY - f.armpitY) / (shoulderY - f.armpitY);
      edgeX = lerp(f.chest, shoulderX, t) - 0.014 * Math.sin(Math.PI * t);
    }

    // Top edge: neckline in the middle, shoulder seam outside
    // The shoulder tip is pulled in and down a little: it disappears inside the sleeve.
    const tipX = shoulderX - 0.014;
    let topX: number;
    let topY = f.neckY;
    let topZ = 0;
    let neck = 0;
    if (s < neckShare) {
      const angle = (s / neckShare) * (Math.PI / 2);
      neck = Math.cos(angle);
      topX = f.neckWidth * Math.sin(angle);
      topZ = f.neckDepth * neck;
    } else {
      const t = (s - neckShare) / (1 - neckShare);
      topX = lerp(f.neckWidth, tipX, t);
      topY = lerp(f.neckY, shoulderY, t) + 0.007 * Math.sin(Math.PI * t) - 0.012 * smoothstep(0.7, 1, t);
    }

    const toTop = smoothstep(0.42, 1, v);
    const x = lerp(section(s) * edgeX, topX, toTop);
    const y = edgeY + (topY - shoulderY) * smoothstep(0.4, 1, v) - drop * neckCurve(neck) * smoothstep(0.6, 1, v);
    // Depth follows from X, not from the column, so the neckline does not press creases into the chest.
    const sz = Math.pow(1 - Math.pow(Math.min(1, x / lerp(edgeX, tipX, toTop)), BODY_POWER), 1 / BODY_POWER);
    const bulge = (side > 0 ? 1 : 0.92) * f.depth * (0.94 + 0.06 * Math.sin((Math.PI * edgeY) / shoulderY));
    // Rounded over the shoulder, a straighter slope up to the neckline
    const q = clamp((v - 0.66) / 0.34, 0, 1);
    const closing = lerp(1 - Math.sqrt(Math.max(0, 1 - q * q)), q ** 3, smoothstep(0, 1, neck));
    const z = lerp(sz * bulge, topZ, closing);
    return [sign * x, y, s >= 1 ? 0 : side * z];
  });
}

/** Folds of the hanging fabric at one point of the torso, meters. */
function torsoFold(f: GarmentPattern, x: number, y: number, z: number): number {
  const sx = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  let offset = 0;
  // Creases running from the armpits towards the belly
  for (let k = 0; k < 4; k++) {
    const angle = [0.42, 0.86, 1.22, -0.5][k] + sx * 0.06 * (k + 1);
    const fromX = f.chest * 0.97 - ax;
    const down = f.armpitY + 0.015 - k * 0.012 - y;
    const along = fromX * Math.cos(angle) + down * Math.sin(angle);
    const beside = -fromX * Math.sin(angle) + down * Math.cos(angle) + 0.05 * along * along * 4;
    const strength = 0.01 * (1 + 0.4 * Math.sin(k * 2.1 + sx * 1.7 + z * 15));
    offset += strength * bell(beside, 0.0145) * smoothstep(-0.01, 0.05, along) * bell(along, k === 3 ? 0.1 : 0.17);
  }
  // Drape: soft vertical waves that grow towards the hem
  const around = Math.atan2(z * 2, x);
  const hang = 1 - smoothstep(0, f.armpitY * 1.05, y);
  offset += 0.0072 * hang * (Math.sin(6 * around + 2.2 * Math.sin(y * 5) + 0.6) + 0.45 * Math.sin(11 * around - y * 7));
  // Loose crumples everywhere
  offset += 0.0021 * Math.sin(x * 23 + y * 31 + 1 + 2 * z) * Math.sin(y * 27 - x * 11 + z * 19);
  // Fabric bunching above a ribbed hem
  if (f.hemRib) offset += 0.006 * bell(y - 0.035, 0.035) * (0.6 + 0.4 * Math.sin(9 * around + 1));
  // Calm near the shoulder seam and the neckline, where the collar has to sit
  const top = lerp(f.neckY - 0.02, f.shoulder[1], smoothstep(0.03, f.shoulder[0], ax)) - (z > 0 ? f.neckDrop * bell(ax, f.neckWidth * 0.8) : 0);
  return offset * (1 - 0.9 * smoothstep(top - 0.09, top - 0.01, y));
}

function finishTorso(f: GarmentPattern, front: Grid, back: Grid): void {
  displace([front, back], (g, i, j) => torsoFold(f, ...pointOf(g, i, j)));
  for (const g of [front, back]) {
    const middle = TORSO_COLS / 2;
    for (let j = 0; j < g.rows; j++) {
      for (let i = 0; i < g.cols; i++) {
        const p = j * g.cols + i;
        const [x, y] = pointOf(g, i, j);
        // U = distance along the fabric from the center line, so prints are not stretched around the sides
        let length = 0;
        for (let k = middle; k !== i; k += Math.sign(i - middle)) {
          const a = pointOf(g, k, j);
          const b = pointOf(g, k + Math.sign(i - middle), j);
          length += Math.hypot(a[0] - b[0], a[2] - b[2]);
        }
        g.uv[p * 2] = length * Math.sign(i - middle);
        g.uv[p * 2 + 1] = y;
        const armpit = Math.hypot(Math.abs(x) - f.chest, y - f.armpitY + 0.02);
        g.shade[p] *= 1 - 0.24 * bell(armpit, 0.07);
      }
    }
  }
}

// ---------- Sleeves ----------

const SLEEVE_COLS = 72;

type Point2 = [number, number];

const bezier = (a: Point2, b: Point2, c: Point2, d: Point2, t: number): Point2 => {
  const s = 1 - t;
  const at = (k: 0 | 1) => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k];
  return [at(0), at(1)];
};
const between = (a: Point2, b: Point2, t: number): Point2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

const isLongSleeve = (f: GarmentPattern) => f.cuffOuter[1] < 0.25;

/** One ring of the sleeve. t: 0 = armhole, 1 = cuff. Angle 0 = outer edge, +-PI = inner edge. */
function sleevePoint(f: GarmentPattern, side: 1 | -1, t: number, angle: number): Vec3 {
  // The tube starts a little inside the body, which hides the joint.
  // It leaves the body along the shoulder line, so shoulder and sleeve form one slope.
  const slope = (f.neckY - f.shoulder[1]) / (f.shoulder[0] - f.neckWidth);
  const onShoulder = (dx: number, lift: number): Point2 => [f.shoulder[0] + dx, f.shoulder[1] - dx * slope + lift];
  const outer = bezier(onShoulder(-0.045, -0.016), onShoulder(0.03, 0.012), between(f.cuffOuter, f.outerBend, 0.667), f.cuffOuter, t);
  const armpit: Point2 = [f.chest - 0.035, f.armpitY + 0.004];
  const inner = bezier(armpit, between(armpit, f.innerBend, 0.667), between(f.cuffInner, f.innerBend, 0.667), f.cuffInner, t);
  const mid = (1 + Math.cos(angle)) / 2;
  const depth = lerp(f.sleeveDepth[0], f.sleeveDepth[1], smoothstep(0, 1, t)) * lerp(0.78, 1, smoothstep(0, 0.25, t));
  return [
    side * lerp(inner[0], outer[0], mid),
    lerp(inner[1], outer[1], mid),
    // Seen from outside, the right-hand side of the left sleeve is the back of the garment.
    -side * depth * Math.sin(angle),
  ];
}

function buildSleeve(f: GarmentPattern, side: 1 | -1): Grid {
  const rows = isLongSleeve(f) ? 110 : 56;
  const cols = SLEEVE_COLS + 1;
  const angleOf = (i: number) => (i === SLEEVE_COLS ? -Math.PI : (i / SLEEVE_COLS) * TAU - Math.PI);
  const g = createGrid(cols, rows, (i, j) => {
    const [x, y, z] = sleevePoint(f, side, 1 - j / (rows - 1), angleOf(i));
    return [x, y, Math.abs(z) < 1e-9 ? 0 : z];
  });

  const middle = SLEEVE_COLS / 2;
  const length = new Float32Array(rows); // from the cuff up, along the outer edge
  for (let j = 1; j < rows; j++) length[j] = length[j - 1] + distance(pointOf(g, middle, j), pointOf(g, middle, j - 1));
  const total = length[rows - 1];

  displace([g], (_, i, j) => {
    const angle = angleOf(i);
    const inner = (1 - Math.cos(angle)) / 2;
    const fromTop = total - length[j];
    const t = fromTop / total;
    let offset = 0.0055 * inner * Math.sin(fromTop * 150 + 2 * Math.sin(angle)) * bell(fromTop - 0.05, 0.09);
    offset += 0.003 * Math.sin(3 * angle + fromTop * 14 + side) * smoothstep(0.1, 0.5, t);
    if (isLongSleeve(f)) {
      offset += 0.0046 * (0.25 + 0.75 * inner) * Math.sin(fromTop * 118 + 2.4 * Math.sin(angle + side)) * bell(t - 0.52, 0.16);
      offset += 0.0042 * Math.sin(length[j] * 150 + 1.2 * Math.sin(2 * angle)) * bell(length[j] - 0.03, 0.055);
    }
    return offset * smoothstep(0, 0.05, t);
  });

  for (let j = 0; j < rows; j++) {
    // V is measured along the arm, not along the slanted rings near the armpit, so prints sit straight.
    const here = pointOf(g, middle, j);
    const above = pointOf(g, middle, Math.min(rows - 1, j + 1));
    const below = pointOf(g, middle, Math.max(0, j - 1));
    const axis = [0, 1, 2].map((k) => (above[k] - below[k]) / distance(above, below));
    const straighten = smoothstep(0.05, 0.3, length[j] / total);
    for (const step of [1, -1]) {
      let around = 0;
      for (let i = middle; i >= 0 && i < cols; i += step) {
        if (i !== middle) around += distance(pointOf(g, i, j), pointOf(g, i - step, j));
        const p = j * cols + i;
        g.uv[p * 2] = around * step;
        const [x, y, z] = pointOf(g, i, j);
        const slant = (x - here[0]) * axis[0] + (y - here[1]) * axis[1] + (z - here[2]) * axis[2];
        g.uv[p * 2 + 1] = length[j] + slant * straighten;
        const inner = (1 - Math.cos(angleOf(i))) / 2;
        const nearBody = bell(total - length[j], 0.1);
        g.shade[p] *= 1 - 0.14 * inner - 0.16 * inner * nearBody;
      }
    }
  }
  return g;
}

// ---------- Bands, collars, pocket ----------

/**
 * A soft strip along a line of points: collar, hem band, cuff, folded collar leaf, pocket edge.
 * `up` gives the direction and length of the strip at each point; its cross section is a flat oval.
 */
function buildStrip(line: Vec3[], up: (index: number) => Vec3, thickness: number, closed: boolean): Grid {
  const around = 16;
  const n = line.length;
  const g = createGrid(n + (closed ? 1 : 0), around + 1, (i, j) => {
    const at = i % n;
    const p = line[at];
    const prev = line[closed ? (at - 1 + n) % n : Math.max(0, at - 1)];
    const next = line[closed ? (at + 1) % n : Math.min(n - 1, at + 1)];
    const t: Vec3 = [next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]];
    const u = up(at);
    const cross: Vec3 = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const len = Math.hypot(...cross) || 1;
    const end = closed ? 1 : smoothstep(-0.5, 2, Math.min(at, n - 1 - at));
    const angle = ((j % around) / around) * TAU;
    const rise = 0.5 - 0.5 * Math.cos(angle);
    const flat = Math.sign(Math.sin(angle)) * Math.pow(Math.abs(Math.sin(angle)), 0.6) * thickness * end;
    return [0, 1, 2].map((k) => p[k] + u[k] * rise + (cross[k] / len) * flat) as Vec3;
  });
  let along = 0;
  for (let i = 0; i < g.cols; i++) {
    if (i) along += distance(line[i % n], line[i - 1]);
    const height = Math.hypot(...up(i % n));
    for (let j = 0; j < g.rows; j++) {
      const p = j * g.cols + i;
      g.uv[p * 2] = along;
      g.uv[p * 2 + 1] = height * (0.5 - 0.5 * Math.cos((j / around) * TAU));
    }
  }
  computeNormals([g]);
  return g;
}

/** Bottom edge of the torso as a closed loop, counter-clockwise seen from below. */
function hemLoop(front: Grid, back: Grid): Vec3[] {
  const loop: Vec3[] = [];
  for (let i = 0; i < front.cols - 1; i++) loop.push(pointOf(front, i, 0));
  for (let i = 0; i < back.cols - 1; i++) loop.push(pointOf(back, i, 0));
  return loop;
}

function sleeveLoop(sleeve: Grid): Vec3[] {
  return Array.from({ length: sleeve.cols - 1 }, (_, i) => pointOf(sleeve, i, 0));
}

/** Neckline as a loop starting at the front center, going over the left shoulder (+X) to the back. */
function neckLoop(f: GarmentPattern, count: number): Vec3[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * TAU;
    const forward = Math.cos(angle);
    return [
      f.neckWidth * Math.sin(angle),
      f.neckY - neckCurve(Math.abs(forward)) * (forward > 0 ? f.neckDrop : 0.02),
      f.neckDepth * forward,
    ];
  });
}

/** Depth of the front panel at (x, y), so pocket, placket and cords can lie on the folds. */
function frontDepth(front: Grid, x: number, y: number): number {
  let best = Infinity;
  let depth = 0;
  for (let p = 0; p < front.pos.length; p += 3) {
    const d = (front.pos[p] - x) ** 2 + (front.pos[p + 1] - y) ** 2;
    if (d < best) {
      best = d;
      depth = front.pos[p + 2];
      const nz = Math.max(0.3, front.normal[p + 2]);
      depth -= (front.normal[p] * (x - front.pos[p]) + front.normal[p + 1] * (y - front.pos[p + 1])) / nz;
    }
  }
  return depth;
}

/** A piece of fabric sewn onto the front. halfWidth: right half at height t (0 = bottom, 1 = top). */
function buildFrontPatch(
  front: Grid,
  bottom: number,
  top: number,
  halfWidth: (t: number) => number,
  thickness: number,
): Grid {
  const cols = 33;
  const rows = 29;
  const g = createGrid(cols, rows, (i, j) => {
    const t = j / (rows - 1);
    const across = (i / (cols - 1)) * 2 - 1;
    const x = across * halfWidth(t);
    const y = lerp(bottom, top, t);
    const edge = Math.min(smoothstep(0, 0.09, 1 - Math.abs(across)), smoothstep(0, 0.09, t), smoothstep(0, 0.09, 1 - t));
    return [x, y, frontDepth(front, x, y) - 0.002 + (thickness + 0.002) * edge];
  });
  for (let p = 0; p < cols * rows; p++) {
    g.uv[p * 2] = g.pos[p * 3];
    g.uv[p * 2 + 1] = g.pos[p * 3 + 1];
    const i = p % cols;
    const j = Math.floor(p / cols);
    if (!i || !j || i === cols - 1 || j === rows - 1) g.shade[p] = 0.72;
  }
  computeNormals([g]);
  return g;
}

/** Hood lying on the back: a soft roll around the neck that turns into a bag behind it. */
function buildHood(f: GarmentPattern): Grid {
  const cols = 97;
  const rows = 41;
  const line = neckLoop(f, cols - 1);
  const g = createGrid(cols, rows, (i, j) => {
    // The hood wraps from outside in as seen from above; rows go from its lower outer edge to the neckline.
    const at = i % (cols - 1);
    const p = line[at];
    const angle = (at / (cols - 1)) * TAU;
    const back = (1 - Math.cos(angle)) / 2;
    const s = 1 - j / (rows - 1);
    const rise = lerp(0.036, 0.062, smoothstep(0, 0.45, back)) + 0.018 * smoothstep(0.7, 1, back);
    const reach = lerp(0.03, 0.05, smoothstep(0.1, 0.5, back)) + 0.05 * smoothstep(0.55, 1, back);
    const fall = lerp(0.03, 0.045, back) + 0.15 * smoothstep(0.5, 1, back) ** 1.8;
    const turn = s * Math.PI * 1.02;
    const out = (reach * (1 - Math.cos(turn))) / 2;
    const up = rise * Math.sin(Math.min(Math.PI, turn * 1.15)) - fall * smoothstep(0.45, 1, s) ** 1.4;
    const crumple = 0.0045 * Math.sin(angle * 5 + s * 9) * Math.sin(s * Math.PI) + 0.004 * bell(angle - Math.PI, 0.05) * s;
    const nx = Math.sin(angle);
    const nz = Math.cos(angle);
    const taper = 1 - 0.3 * s * s * smoothstep(0.5, 0.9, back);
    return [(p[0] + nx * (out - 0.006 + crumple)) * taper, p[1] + up - 0.004, p[2] + nz * (out - 0.006 + crumple)];
  });
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p = j * cols + i;
      g.uv[p * 2] = (i / (cols - 1)) * 0.75;
      g.uv[p * 2 + 1] = (j / (rows - 1)) * 0.24;
      g.shade[p] = lerp(0.62, 1, smoothstep(0, 0.35, 1 - j / (rows - 1)));
    }
  }
  computeNormals([g]);
  return g;
}

// ---------- Whole garment ----------

/** Piece without prints */
interface TrimPart {
  grid: Grid;
  fabric: FabricKind;
  /** Buttons and cords are smoother and a bit darker than the cloth */
  tone?: number;
}

/** Size of a print area and where the usual print positions are, meters. */
interface ZoneSpec {
  width: number;
  height: number;
  /** Height of the lowest edge */
  bottom: number;
  center: { y: number; maxWidth: number; maxHeight: number };
  stitches: number[];
}

interface GarmentModel {
  fabric: FabricKind;
  zones: Record<PrintZoneId, { grid: Grid; spec: ZoneSpec }>;
  trims: TrimPart[];
  leftChestY: number;
}

function buildGarment(shape: BlankShapeType): GarmentModel {
  const f = PATTERNS[shape];
  const section = crossSection(f.depth / f.chest);
  const front = buildTorsoPanel(f, 1, section);
  const back = buildTorsoPanel(f, -1, section);
  finishTorso(f, front, back);
  const left = buildSleeve(f, 1);
  const right = buildSleeve(f, -1);
  const trims: TrimPart[] = [];

  const hem = hemLoop(front, back);
  if (f.hemRib) {
    trims.push({ fabric: 'rib', grid: buildStrip(hem, (i) => [-hem[i][0] * 0.05, -f.hemRib, -hem[i][2] * 0.08], 0.005, true) });
  } else {
    trims.push({ fabric: f.fabric, grid: buildStrip(hem, () => [0, 0.012, 0], 0.0016, true) });
  }
  for (const sleeve of [left, right]) {
    const loop = sleeveLoop(sleeve);
    const center = [0, 1, 2].map((k) => loop.reduce((sum, p) => sum + p[k], 0) / loop.length) as Vec3;
    const above = pointOf(sleeve, SLEEVE_COLS / 2, 6);
    const edge = pointOf(sleeve, SLEEVE_COLS / 2, 0);
    const len = distance(above, edge);
    const down = [0, 1, 2].map((k) => (edge[k] - above[k]) / len) as Vec3;
    const length = f.cuffRib || -0.01;
    trims.push({
      fabric: f.cuffRib ? 'rib' : f.fabric,
      grid: buildStrip(
        loop,
        (i) => [0, 1, 2].map((k) => down[k] * length + (f.cuffRib ? (center[k] - loop[i][k]) * 0.1 : 0)) as Vec3,
        f.cuffRib ? 0.0035 : 0.0016,
        true,
      ),
    });
  }

  if (shape === 'hoodie') addHoodieParts(f, front, trims);
  else if (shape === 'polo') addPoloParts(f, front, trims);
  else {
    const line = neckLoop(f, 120);
    const height = shape === 'sweater' ? 0.025 : shape === 'oversize-tee' ? 0.023 : 0.019;
    trims.push({
      fabric: 'rib',
      grid: buildStrip(line, (i) => collarUp(f, line[i], height), shape === 'sweater' ? 0.0045 : 0.0034, true),
    });
  }

  const torso = (grid: Grid): ZoneSpec => {
    const size = zoneExtent(grid);
    return {
      ...size,
      center: { y: f.armpitY - (f.hemRib ? 0.0 : 0.02), maxWidth: f.chest * 1.2, maxHeight: f.hemRib ? 0.27 : 0.36 },
      stitches: f.hemRib ? [0.004] : [0.02, 0.026],
    };
  };
  const sleeveSpec = (grid: Grid): ZoneSpec => {
    const long = isLongSleeve(f);
    const length = grid.uv[((grid.rows - 1) * grid.cols + SLEEVE_COLS / 2) * 2 + 1];
    return {
      ...zoneExtent(grid),
      center: { y: length * (long ? 0.7 : 0.44), maxWidth: long ? 0.085 : 0.1, maxHeight: long ? 0.2 : 0.1 },
      stitches: f.cuffRib ? [0.004] : [0.018, 0.024],
    };
  };
  const backSpec = torso(back);
  const frontSpec = torso(front);
  if (shape === 'polo') {
    // Below the button placket
    frontSpec.center.y -= 0.075;
    frontSpec.center.maxHeight = 0.28;
  }
  // The hood covers the top of the back.
  if (shape === 'hoodie') backSpec.center.y -= 0.045;
  return {
    fabric: f.fabric,
    zones: {
      front: { grid: front, spec: frontSpec },
      back: { grid: back, spec: backSpec },
      'left-sleeve': { grid: left, spec: sleeveSpec(left) },
      'right-sleeve': { grid: right, spec: sleeveSpec(right) },
    },
    trims,
    leftChestY: f.armpitY + 0.035,
  };
}

/** Square-ish area that holds the whole piece, centered on its middle line. */
function zoneExtent(grid: Grid): { width: number; height: number; bottom: number } {
  let halfWidth = 0;
  let bottom = Infinity;
  let top = -Infinity;
  for (let p = 0; p < grid.uv.length; p += 2) {
    halfWidth = Math.max(halfWidth, Math.abs(grid.uv[p]));
    bottom = Math.min(bottom, grid.uv[p + 1]);
    top = Math.max(top, grid.uv[p + 1]);
  }
  return { width: halfWidth * 2, height: top - bottom, bottom };
}

/** Collar direction: up and towards the neck. */
function collarUp(f: GarmentPattern, p: Vec3, height: number): Vec3 {
  const inward = 0.55 * height;
  return [(-p[0] / f.neckWidth) * inward, height * 0.9, (-p[2] / f.neckDepth) * inward];
}

function addPoloParts(f: GarmentPattern, front: Grid, trims: TrimPart[]): void {
  const count = 121;
  const loop = neckLoop(f, 360);
  // Open at the front: the collar runs from just left of the placket around the neck to just right of it.
  const gap = 12;
  const line = Array.from({ length: count }, (_, i) => loop[Math.round(gap + ((360 - 2 * gap) * i) / (count - 1))]);
  trims.push({ fabric: 'rib', grid: buildStrip(line, (i) => collarUp(f, line[i], 0.03), 0.003, false) });

  const fold = line.map((p) => {
    const up = collarUp(f, p, 0.029);
    return [p[0] + up[0], p[1] + up[1], p[2] + up[2]] as Vec3;
  });
  trims.push({
    fabric: 'pique',
    grid: buildStrip(
      fold,
      (i) => {
        const tip = Math.abs((i / (count - 1)) * 2 - 1); // 0 = back, 1 = front points
        const length = 0.052 + 0.026 * smoothstep(0.72, 1, tip);
        const p = line[i];
        const out = 0.66 * length;
        return [(p[0] / f.neckWidth) * out + Math.sign(p[0]) * 0.012 * smoothstep(0.85, 1, tip), -0.74 * length, (p[2] / f.neckDepth) * out];
      },
      0.0032,
      false,
    ),
  });

  const top = f.neckY - f.neckDrop - 0.004;
  trims.push({ fabric: 'pique', grid: buildFrontPatch(front, top - 0.14, top, () => 0.0155, 0.0035) });
  for (const y of [top - 0.045, top - 0.1]) {
    const z = frontDepth(front, 0, y) + 0.003;
    trims.push({
      fabric: 'jersey',
      tone: 0.8,
      grid: withFlatNormals(
        createGrid(21, 5, (i, j) => {
          const angle = (i / 20) * TAU;
          const r = [0.0058, 0.0058, 0.0052, 0.0034, 0][j];
          return [Math.cos(angle) * r, y + Math.sin(angle) * r, z + [0, 0.002, 0.0028, 0.0022, 0.002][j]];
        }),
      ),
    });
  }
}

const withFlatNormals = (g: Grid): Grid => {
  computeNormals([g]);
  return g;
};

function addHoodieParts(f: GarmentPattern, front: Grid, trims: TrimPart[]): void {
  trims.push({ fabric: 'fleece', grid: buildHood(f) });
  trims.push({
    fabric: 'fleece',
    grid: buildFrontPatch(front, 0.004, 0.205, (t) => lerp(0.165, 0.098, smoothstep(0.42, 1, t)), 0.009),
  });
  for (const side of [-1, 1]) {
    const startY = f.neckY - f.neckDrop + 0.012;
    const rings = 30;
    const path = Array.from({ length: rings }, (_, j) => {
      const t = 1 - j / (rings - 1);
      const x = side * (0.026 + 0.012 * Math.sin(t * 2.4));
      const y = startY - t * (side > 0 ? 0.17 : 0.155);
      const lift = lerp(0.034, 0.005, smoothstep(0, 0.3, t));
      return [x, y, frontDepth(front, x, Math.min(y, startY - 0.02)) + lift] as Vec3;
    });
    trims.push({
      fabric: 'rib',
      tone: 0.94,
      grid: withFlatNormals(
        createGrid(13, rings, (i, j) => {
          const angle = (i / 12) * TAU;
          const r = j === 0 ? 0.001 : j < 4 ? 0.0046 : 0.0034;
          return [path[j][0] + Math.cos(angle) * r, path[j][1], path[j][2] - Math.sin(angle) * -r];
        }),
      ),
    });
  }
}

// ==================== STUDIO ====================

interface ZoneState {
  mesh: Three;
  canvas: HTMLCanvasElement;
  texture: Three;
  spec: ZoneSpec;
}

const ZONE_AZIMUTH: Record<PrintZoneId, number> = {
  front: 0,
  back: Math.PI,
  'left-sleeve': Math.PI * 0.42,
  'right-sleeve': -Math.PI * 0.42,
};

const DEFAULT_PRESET: Record<PrintZoneId, PrintPresetPosition> = {
  front: 'center',
  back: 'center',
  'left-sleeve': 'sleeve-center',
  'right-sleeve': 'sleeve-center',
};

const CAMERA_FOV = 30;

export class ItsmeGarment3DStudio {
  private kit: ThreeKit | null = null;
  private renderer: Three = null;
  private scene: Three = null;
  private camera: Three = null;
  private controls: Three = null;
  private lights: Three = null;
  private garment: Three = null;
  private raycaster: Three = null;
  private materials: Three[] = [];
  private fabricTextures = new Map<FabricKind, { normal: Three; roughness: Three }>();
  private zones: Partial<Record<PrintZoneId, ZoneState>> = {};
  private model: GarmentModel | null = null;

  private readonly prints: Record<PrintZoneId, PrintLayer3D[]> = {
    front: [],
    back: [],
    'left-sleeve': [],
    'right-sleeve': [],
  };
  private readonly activeLayer: Record<PrintZoneId, number> = { front: 0, back: 0, 'left-sleeve': 0, 'right-sleeve': 0 };
  private activeZone: PrintZoneId = 'front';
  private fabricHex = '#f4f5f7';
  private preset: BlankGarmentPreset | null = null;
  private presetVersion = 0;
  private mode: 'orbit' | 'drag-print' = 'orbit';
  private drag: { zone: PrintZoneId; pointerId: number; dx: number; dy: number } | null = null;
  private tween: { start: number; from: number[]; to: number[] } | null = null;

  private readonly dirtyZones = new Set<PrintZoneId>();
  private readonly scratch = document.createElement('canvas');
  private threadGaps: HTMLCanvasElement | null = null;
  private frame = 0;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;

  constructor(
    private readonly container: HTMLElement,
    private readonly options: GarmentStudioOptions = {},
  ) {}

  // ---------- Life cycle ----------

  /** Downloads Three.js and shows the garment. Rejects when both CDNs or WebGL are unavailable. */
  async init(): Promise<void> {
    if (this.renderer) return;
    const kit = await loadThree();
    if (this.disposed || this.renderer) return;
    this.kit = kit;
    const { THREE } = kit;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const el: HTMLCanvasElement = this.renderer.domElement;
    el.style.display = 'block';
    this.container.appendChild(el);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.05, 20);
    this.raycaster = new THREE.Raycaster();
    this.addLights();

    this.controls = new kit.OrbitControls(this.camera, el);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = Math.PI * 0.2;
    this.controls.maxPolarAngle = Math.PI * 0.72;
    this.controls.autoRotateSpeed = 2.4;
    this.controls.addEventListener('change', this.requestRender);
    this.controls.addEventListener('start', this.stopTween);

    // Capture phase on the parent: a print is picked up before OrbitControls sees the touch.
    this.container.addEventListener('pointerdown', this.onPointerDown, true);
    this.container.addEventListener('pointermove', this.onPointerMove);
    this.container.addEventListener('pointerup', this.onPointerEnd);
    this.container.addEventListener('pointercancel', this.onPointerEnd);
    el.addEventListener('webglcontextrestored', this.requestRender);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.resize();
    await this.buildModel();
    this.placeCamera(this.viewOf('front'));
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    this.container.removeEventListener('pointerdown', this.onPointerDown, true);
    this.container.removeEventListener('pointermove', this.onPointerMove);
    this.container.removeEventListener('pointerup', this.onPointerEnd);
    this.container.removeEventListener('pointercancel', this.onPointerEnd);
    if (!this.renderer) return;
    this.controls.dispose();
    this.clearModel();
    this.scene.traverse((node: Three) => {
      node.geometry?.dispose();
      node.material?.map?.dispose();
      node.material?.dispose();
    });
    for (const { normal, roughness } of this.fabricTextures.values()) {
      normal.dispose();
      roughness.dispose();
    }
    this.fabricTextures.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.renderer = null;
  }

  resize(): void {
    if (!this.renderer) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = this.fitDistance() * 1.7;
    this.requestRender();
  }

  // ---------- Garment ----------

  /** Switches the garment and keeps color and prints. Prints return to the usual position of the new shape. */
  async setBlankType(preset: BlankGarmentPreset): Promise<void> {
    const changed = this.preset?.shapeType !== preset.shapeType || this.preset?.customGlbUrl !== preset.customGlbUrl;
    this.preset = preset;
    if (this.renderer && changed) await this.buildModel();
  }

  setFabricColor(hex: string): void {
    this.fabricHex = hex;
    this.applyFabricColor();
  }

  /** Turns the garment so the area faces the viewer, and makes it the active one. */
  focusZone(zone: PrintZoneId): void {
    this.setActiveZone(zone);
    if (!this.renderer) return;
    const to = this.viewOf(zone);
    const from = this.currentView();
    // Shortest way around
    to[0] = from[0] + Math.atan2(Math.sin(to[0] - from[0]), Math.cos(to[0] - from[0]));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.placeCamera(to);
      return;
    }
    this.tween = { start: performance.now(), from, to };
    this.requestRender();
  }

  /** drag-print: touching a print moves it; touching anything else still turns the garment. */
  setInteractionMode(mode: 'orbit' | 'drag-print'): void {
    this.mode = mode;
    this.drag = null;
    if (this.controls) this.controls.enabled = true;
  }

  setAutoSpin(enabled: boolean): void {
    if (!this.controls) return;
    this.controls.autoRotate = enabled;
    this.requestRender();
  }

  // ---------- Prints ----------

  /** Puts a print on the area, replacing its active print. Without a transform it goes to the usual position. */
  setZonePrint(zone: PrintZoneId, asset: PrintAsset3D, transform?: Partial<PrintTransform3D>): void {
    const layers = this.prints[zone];
    const index = Math.min(this.activeLayer[zone], layers.length);
    layers[index] = { asset, transform: this.sanitize({ ...this.presetTransform(zone, DEFAULT_PRESET[zone], asset), ...transform }) };
    this.activeLayer[zone] = index;
    this.setActiveZone(zone);
    this.redraw(zone);
  }

  /** Adds one more print to the area. Returns false when it already holds MAX_LAYERS_PER_ZONE prints. */
  addZonePrint(zone: PrintZoneId, asset: PrintAsset3D, transform?: Partial<PrintTransform3D>): boolean {
    if (this.prints[zone].length >= MAX_LAYERS_PER_ZONE) return false;
    this.activeLayer[zone] = this.prints[zone].length;
    this.setZonePrint(zone, asset, transform);
    return true;
  }

  /** Chooses which print of the area the sliders and presets change. */
  selectLayer(zone: PrintZoneId, index: number): void {
    if (!this.prints[zone][index]) return;
    this.activeLayer[zone] = index;
    this.setActiveZone(zone);
  }

  /** Changes the active print of the active area. */
  updateActiveTransform(partial: Partial<PrintTransform3D>): void {
    const layer = this.getActiveLayer();
    if (!layer) return;
    layer.transform = this.sanitize({ ...layer.transform, ...partial });
    this.redraw(this.activeZone);
  }

  /** Removes one print, or all prints of the area when no index is given. */
  clearZonePrint(zone: PrintZoneId, index?: number): void {
    if (index === undefined) this.prints[zone].length = 0;
    else this.prints[zone].splice(index, 1);
    this.activeLayer[zone] = Math.max(0, this.prints[zone].length - 1);
    this.redraw(zone);
  }

  /** Moves the active print of the area to a usual position. */
  applyPresetPosition(zone: PrintZoneId, position: PrintPresetPosition): void {
    const layer = this.prints[zone][this.activeLayer[zone]];
    if (!layer) return;
    const { x, y, scale } = this.presetTransform(zone, position, layer.asset);
    layer.transform = this.sanitize({ ...layer.transform, x, y, scale, rotationDeg: 0 });
    this.setActiveZone(zone);
    this.redraw(zone);
    this.options.onTransformChange?.(zone, { ...layer.transform });
  }

  getActiveZone(): PrintZoneId {
    return this.activeZone;
  }

  getActiveLayer(): PrintLayer3D | null {
    return this.prints[this.activeZone][this.activeLayer[this.activeZone]] || null;
  }

  /** Prints per area, bottom one first: for the order summary and the "has a print" dots. */
  getDesign(): Record<PrintZoneId, readonly PrintLayer3D[]> {
    return this.prints;
  }

  // ---------- Snapshot ----------

  /** JPEG data URL. The collage shows front and back side by side and leaves the live view untouched. */
  async captureSnapshotDataUrl(mode: 'current' | 'front-back-collage', watermarkText?: string): Promise<string> {
    if (!this.renderer) throw new Error('Studio is not ready');
    this.stopTween();
    const live = this.currentView();
    const target = this.controls.target.clone();
    const views = mode === 'current' ? [live] : [this.viewOf('front', 0.8), this.viewOf('back', 0.8)];
    const width = mode === 'current' ? 1200 : 960;
    const height = 1200;

    const canvas = document.createElement('canvas');
    canvas.width = width * views.length;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, '#f8fafc');
    background.addColorStop(1, '#dfe5ec');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, height);

    const ratio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    views.forEach((view, i) => {
      this.placeCamera(view, mode === 'current' ? target : undefined);
      this.draw();
      // Copied in the same task, before the browser clears the WebGL buffer
      ctx.drawImage(this.renderer.domElement, i * width, 0);
    });
    this.renderer.setPixelRatio(ratio);
    this.resize();
    this.placeCamera(live, target);
    this.draw();

    if (watermarkText) {
      ctx.font = '600 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15,23,42,0.62)';
      ctx.fillText(watermarkText, canvas.width / 2, height - 34);
    }
    return canvas.toDataURL('image/jpeg', 0.92);
  }

  // ---------- Internals: model ----------

  private addLights(): void {
    const { THREE } = this.kit!;
    // The lamps turn with the camera, so every side of the garment is lit like the front.
    this.lights = new THREE.Group();
    const lamp = (color: number, intensity: number, x: number, y: number, z: number) => {
      const light = new THREE.DirectionalLight(color, intensity);
      light.position.set(x, y, z);
      this.lights.add(light, light.target);
    };
    lamp(0xfffaf3, 2.05, -1.5, 1.5, 1.9);
    lamp(0xeef4ff, 0.6, 1.9, 0.4, 1.5);
    lamp(0xffffff, 0.9, 0.5, 1.2, -2);
    this.scene.add(this.lights);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xaab2c0, 1.35));

    // Soft shadow under the hanging garment
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const glow = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    glow.addColorStop(0, 'rgba(15,23,42,0.30)');
    glow.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 0.62),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.13;
    this.scene.add(shadow);
  }

  private fabricMaps(kind: FabricKind): { normal: Three; roughness: Three } {
    const { THREE } = this.kit!;
    let maps = this.fabricTextures.get(kind);
    if (!maps) {
      const canvases = createFabricMaps(kind);
      const toTexture = (canvas: HTMLCanvasElement) => {
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
        return texture;
      };
      maps = { normal: toTexture(canvases.normal), roughness: toTexture(canvases.roughness) };
      this.fabricTextures.set(kind, maps);
    }
    return maps;
  }

  /** uvWidth, uvHeight: how many meters of cloth the 0..1 texture range covers. */
  private createFabricMaterial(kind: FabricKind, uvWidth: number, uvHeight: number): Three {
    const { THREE } = this.kit!;
    const repeat = (texture: Three) => {
      const copy = texture.clone(); // shares the picture, has its own scale
      copy.repeat.set(uvWidth / FABRIC_TILE[kind], uvHeight / FABRIC_TILE[kind]);
      return copy;
    };
    const maps = this.fabricMaps(kind);
    const depth = kind === 'rib' ? 0.6 : 0.28;
    return new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.96,
      roughnessMap: repeat(maps.roughness),
      normalMap: repeat(maps.normal),
      normalScale: new THREE.Vector2(depth, depth),
      specularIntensity: 0.35,
      sheen: 0.45,
      sheenRoughness: 0.78,
    });
  }

  private toGeometry(grid: Grid, spec?: ZoneSpec): Three {
    const { THREE } = this.kit!;
    const { cols, rows } = grid;
    const uv = new Float32Array(grid.uv);
    if (spec) {
      for (let p = 0; p < uv.length; p += 2) {
        uv[p] = 0.5 + uv[p] / spec.width;
        uv[p + 1] = (uv[p + 1] - spec.bottom) / spec.height;
      }
    }
    const color = new Float32Array(cols * rows * 3);
    for (let p = 0; p < grid.shade.length; p++) color.fill(grid.shade[p], p * 3, p * 3 + 3);
    const index: number[] = [];
    for (let j = 0; j + 1 < rows; j++) {
      for (let i = 0; i + 1 < cols; i++) {
        const a = j * cols + i;
        index.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(grid.pos, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(grid.normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setIndex(index);
    return geometry;
  }

  private async buildModel(): Promise<void> {
    const version = ++this.presetVersion;
    const shape = this.preset?.shapeType || 'oversize-tee';
    const glbUrl = this.preset?.customGlbUrl?.trim();
    let custom: Three = null;
    if (glbUrl) {
      custom = await this.kit!.loadGltf(glbUrl).catch((err) => {
        console.warn('[garment-3d] custom model failed, using the built-in shape', err);
        return null;
      });
      if (this.disposed || version !== this.presetVersion) return;
    }

    const { THREE } = this.kit!;
    this.clearModel();
    const model = buildGarment(shape);
    this.model = model;
    this.garment = new THREE.Group();
    this.scene.add(this.garment);

    const customZones = custom && this.splitCustomModel(custom.scene);
    for (const zone of PRINT_ZONES) {
      const { grid, spec } = model.zones[zone];
      if (customZones) Object.assign(spec, customZones[zone].spec);
      const geometry = customZones ? customZones[zone].geometry : this.toGeometry(grid, spec);
      this.addZoneMesh(zone, geometry, spec, model.fabric);
    }
    if (!customZones) {
      for (const { grid, fabric, tone = 1 } of model.trims) {
        const material = this.createFabricMaterial(fabric, 1, 1);
        material.side = THREE.DoubleSide;
        material.userData.tone = tone;
        this.materials.push(material);
        this.garment.add(new THREE.Mesh(this.toGeometry(grid), material));
      }
    }
    this.applyFabricColor();

    for (const zone of PRINT_ZONES) {
      for (const layer of this.prints[zone]) {
        const { x, y, scale } = this.presetTransform(zone, DEFAULT_PRESET[zone], layer.asset);
        layer.transform = this.sanitize({ ...layer.transform, x, y, scale });
      }
    }
    const active = this.getActiveLayer();
    if (active) this.options.onTransformChange?.(this.activeZone, { ...active.transform });
  }

  private addZoneMesh(zone: PrintZoneId, geometry: Three, spec: ZoneSpec, fabric: FabricKind): void {
    const { THREE } = this.kit!;
    // Phones get smaller textures: less memory, faster dragging.
    const large = window.matchMedia('(min-width: 1024px)').matches && this.renderer.capabilities.maxTextureSize >= 4096;
    const isSleeve = zone.endsWith('sleeve');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = (isSleeve ? 512 : 1024) * (large ? 2 : 1);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;

    const material = this.createFabricMaterial(fabric, spec.width, spec.height);
    material.map = texture;
    material.userData.printed = true;
    const lining = this.createFabricMaterial(fabric, spec.width, spec.height);
    lining.side = THREE.BackSide;
    lining.userData.tone = 0.62;
    this.materials.push(material, lining);

    const mesh = new THREE.Mesh(geometry, material);
    this.garment.add(mesh, new THREE.Mesh(geometry, lining));
    this.zones[zone] = { mesh, canvas, texture, spec };
  }

  /**
   * A shop-supplied .glb has unknown UVs. Its largest mesh is cut by position into the 4 print areas and gets
   * new flat-projected UVs, so prints work the same as on the built-in shapes. Expects an upright model facing +Z.
   */
  private splitCustomModel(root: Three): Record<PrintZoneId, { geometry: Three; spec: Partial<ZoneSpec> }> | null {
    const { THREE } = this.kit!;
    root.updateMatrixWorld(true);
    let main: Three = null;
    root.traverse((node: Three) => {
      const count = node.isMesh ? node.geometry.attributes.position.count : 0;
      if (count > (main?.geometry.attributes.position.count || 0)) main = node;
    });
    if (!main) return null;

    const source = main.geometry.clone().applyMatrix4(main.matrixWorld);
    if (!source.attributes.normal) source.computeVertexNormals();
    const flat = source.index ? source.toNonIndexed() : source;
    flat.computeBoundingBox();
    const size = flat.boundingBox.getSize(new THREE.Vector3());
    const center = flat.boundingBox.getCenter(new THREE.Vector3());
    const scale = 0.72 / (size.y || 1);
    flat.translate(-center.x, -flat.boundingBox.min.y, -center.z);
    flat.scale(scale, scale, scale);

    const pos = flat.attributes.position.array;
    const nor = flat.attributes.normal.array;
    const bodyHalf = (size.x * scale) / 2 * 0.62;
    const buckets: Record<PrintZoneId, number[]> = { front: [], back: [], 'left-sleeve': [], 'right-sleeve': [] };
    for (let v = 0; v < pos.length / 3; v += 3) {
      const x = (pos[v * 3] + pos[v * 3 + 3] + pos[v * 3 + 6]) / 3;
      const facing = nor[v * 3 + 2] + nor[v * 3 + 5] + nor[v * 3 + 8];
      const zone = x > bodyHalf ? 'left-sleeve' : x < -bodyHalf ? 'right-sleeve' : facing >= 0 ? 'front' : 'back';
      buckets[zone].push(v, v + 1, v + 2);
    }

    const result = {} as Record<PrintZoneId, { geometry: Three; spec: Partial<ZoneSpec> }>;
    for (const zone of PRINT_ZONES) {
      const vertices = buckets[zone];
      if (!vertices.length) return null; // not a garment with two sleeves
      const position = new Float32Array(vertices.length * 3);
      const normal = new Float32Array(vertices.length * 3);
      const uv = new Float32Array(vertices.length * 2);
      vertices.forEach((v, i) => {
        for (let k = 0; k < 3; k++) {
          position[i * 3 + k] = pos[v * 3 + k];
          normal[i * 3 + k] = nor[v * 3 + k];
        }
        const [x, y, z] = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]];
        uv[i * 2] = zone === 'front' ? x : zone === 'back' ? -x : zone === 'left-sleeve' ? -z : z;
        uv[i * 2 + 1] = y;
      });
      const extent = zoneExtent({ uv } as Grid);
      for (let i = 0; i < uv.length; i += 2) {
        uv[i] = 0.5 + uv[i] / extent.width;
        uv[i + 1] = (uv[i + 1] - extent.bottom) / extent.height;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vertices.length * 3).fill(1), 3));
      const isSleeve = zone.endsWith('sleeve');
      result[zone] = {
        geometry,
        spec: {
          ...extent,
          stitches: [],
          center: {
            y: extent.bottom + extent.height * (isSleeve ? 0.55 : 0.6),
            maxWidth: extent.width * (isSleeve ? 0.6 : 0.62),
            maxHeight: extent.height * (isSleeve ? 0.5 : 0.48),
          },
        },
      };
    }
    return result;
  }

  private clearModel(): void {
    if (this.garment) {
      this.scene.remove(this.garment);
      this.garment.traverse((node: Three) => node.geometry?.dispose());
      this.garment = null;
    }
    for (const material of this.materials) {
      for (const map of [material.map, material.normalMap, material.roughnessMap]) map?.dispose();
      material.dispose();
    }
    this.materials = [];
    this.zones = {};
    this.dirtyZones.clear();
  }

  private applyFabricColor(): void {
    if (!this.kit) return;
    const { THREE } = this.kit;
    const fabric = new THREE.Color(this.fabricHex);
    for (const material of this.materials) {
      // Printed areas carry the fabric color inside their texture.
      if (!material.userData.printed) material.color.copy(fabric).multiplyScalar(material.userData.tone || 1);
      material.sheenColor.copy(fabric).lerp(new THREE.Color(0xffffff), 0.12).multiplyScalar(0.6);
    }
    for (const zone of PRINT_ZONES) this.dirtyZones.add(zone);
    this.requestRender();
  }

  // ---------- Internals: prints ----------

  private setActiveZone(zone: PrintZoneId): void {
    this.activeZone = zone;
    this.options.onActiveZoneChange?.(zone);
  }

  private redraw(zone: PrintZoneId): void {
    this.dirtyZones.add(zone);
    this.requestRender();
  }

  private sanitize(t: PrintTransform3D): PrintTransform3D {
    return {
      x: clamp(t.x, 0.02, 0.98),
      y: clamp(t.y, 0.02, 0.98),
      scale: clamp(t.scale, 0.04, 1.2),
      rotationDeg: t.rotationDeg,
      opacity: clamp(t.opacity, 0, 1),
      blendStrength: clamp(t.blendStrength, 0, 1),
    };
  }

  private presetTransform(zone: PrintZoneId, position: PrintPresetPosition, asset: PrintAsset3D): PrintTransform3D {
    const rest = { rotationDeg: 0, opacity: 1, blendStrength: this.options.blendStrength ?? 0.82 };
    // Before init() there is no garment yet; buildModel() places the prints again.
    if (!this.model) return { x: 0.5, y: 0.4, scale: 0.4, ...rest };
    const { spec } = this.model.zones[zone];
    const [w, h] = imageSize(asset.image);
    let { maxWidth, maxHeight } = spec.center;
    let x = 0;
    let y = spec.center.y;
    if (position === 'left-chest' && !zone.endsWith('sleeve')) {
      maxWidth = maxHeight = 0.09;
      // The wearer's left is on the right of the front, on the left of the back.
      x = zone === 'front' ? 0.092 : -0.092;
      y = this.model.leftChestY;
    } else if (position === 'full-back' && !zone.endsWith('sleeve')) {
      maxWidth *= 1.28;
      maxHeight *= 1.2;
      y -= 0.02;
    }
    const width = Math.min(maxWidth, (maxHeight * w) / h);
    return { x: 0.5 + x / spec.width, y: 1 - (y - spec.bottom) / spec.height, scale: width / spec.width, ...rest };
  }

  private drawZone(zone: PrintZoneId): void {
    const state = this.zones[zone];
    if (!state) return;
    const { canvas, spec } = state;
    const size = canvas.width;
    const ctx = canvas.getContext('2d')!;
    // From here on everything is in meters, so the print keeps its proportions on any area.
    const perMeterX = size / spec.width;
    const perMeterY = size / spec.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.fabricHex;
    ctx.fillRect(0, 0, size, size);

    for (const { asset, transform } of this.prints[zone]) {
      const [iw, ih] = imageSize(asset.image);
      const width = transform.scale * spec.width;
      const height = (width * ih) / iw;
      const ink = this.scratch;
      if (ink.width !== size) ink.width = ink.height = size;
      const inkCtx = ink.getContext('2d')!;
      inkCtx.setTransform(1, 0, 0, 1, 0, 0);
      inkCtx.globalCompositeOperation = 'source-over';
      inkCtx.globalAlpha = 1;
      inkCtx.clearRect(0, 0, size, size);
      inkCtx.imageSmoothingQuality = 'high';
      inkCtx.setTransform(perMeterX, 0, 0, perMeterY, transform.x * size, transform.y * size);
      inkCtx.rotate((transform.rotationDeg * Math.PI) / 180);
      inkCtx.drawImage(asset.image, -width / 2, -height / 2, width, height);

      if (transform.blendStrength > 0) {
        // DTG ink sinks between the threads: tiny gaps let the fabric through.
        inkCtx.setTransform(1, 0, 0, 1, 0, 0);
        inkCtx.globalCompositeOperation = 'destination-out';
        inkCtx.globalAlpha = 0.17 * transform.blendStrength;
        inkCtx.fillStyle = inkCtx.createPattern(this.getThreadGaps(), 'repeat')!;
        inkCtx.fillRect(0, 0, size, size);
      }
      ctx.globalAlpha = transform.opacity;
      ctx.drawImage(ink, 0, 0);
    }

    ctx.globalAlpha = 1;
    ctx.setLineDash([size * 0.0045, size * 0.0025]);
    ctx.lineWidth = Math.max(1, size / 900);
    for (const lift of spec.stitches) {
      const y = size - lift * perMeterY;
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(0, y + ctx.lineWidth);
      ctx.lineTo(size, y + ctx.lineWidth);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    state.texture.needsUpdate = true;
  }

  private getThreadGaps(): HTMLCanvasElement {
    if (this.threadGaps) return this.threadGaps;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(96, 96);
    for (let y = 0; y < 96; y++) {
      for (let x = 0; x < 96; x++) {
        const thread = fabricHeight('jersey', (x / 96) * (24 / 56), (y / 96) * (16 / 42));
        image.data[(y * 96 + x) * 4 + 3] = 255 * clamp((1 - thread) * 0.55 + Math.random() * 0.25, 0, 1);
      }
    }
    ctx.putImageData(image, 0, 0);
    this.threadGaps = canvas;
    return canvas;
  }

  // ---------- Internals: dragging ----------

  /** The point under the finger as print area coordinates, or null when it misses. */
  private pick(event: PointerEvent, zones: PrintZoneId[]): { zone: PrintZoneId; x: number; y: number } | null {
    const box = this.renderer.domElement.getBoundingClientRect();
    const { THREE } = this.kit!;
    this.raycaster.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2),
      this.camera,
    );
    const meshes = zones.map((zone) => this.zones[zone]?.mesh).filter(Boolean);
    const hit = this.raycaster.intersectObjects(meshes, false)[0];
    if (!hit?.uv) return null;
    const zone = PRINT_ZONES.find((z) => this.zones[z]?.mesh === hit.object)!;
    return { zone, x: hit.uv.x, y: 1 - hit.uv.y };
  }

  /** Topmost print of the area at this point, or -1. */
  private layerAt(zone: PrintZoneId, x: number, y: number): number {
    const { spec } = this.zones[zone]!;
    const layers = this.prints[zone];
    for (let i = layers.length - 1; i >= 0; i--) {
      const { asset, transform } = layers[i];
      const [iw, ih] = imageSize(asset.image);
      const halfW = (transform.scale * spec.width) / 2;
      const halfH = (halfW * ih) / iw;
      const dx = (x - transform.x) * spec.width;
      const dy = (y - transform.y) * spec.height;
      const rad = (transform.rotationDeg * Math.PI) / 180;
      const margin = 0.012; // small logos stay easy to grab with a thumb
      if (
        Math.abs(dx * Math.cos(rad) + dy * Math.sin(rad)) <= halfW + margin &&
        Math.abs(dy * Math.cos(rad) - dx * Math.sin(rad)) <= halfH + margin
      ) {
        return i;
      }
    }
    return -1;
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (this.mode !== 'drag-print' || this.drag || event.target !== this.renderer?.domElement) return;
    const hit = this.pick(event, PRINT_ZONES);
    const index = hit ? this.layerAt(hit.zone, hit.x, hit.y) : -1;
    if (!hit || index < 0) return; // OrbitControls turns the garment
    event.stopPropagation();
    this.stopTween();
    this.controls.enabled = false;
    this.activeLayer[hit.zone] = index;
    this.setActiveZone(hit.zone);
    const { transform } = this.prints[hit.zone][index];
    this.drag = { zone: hit.zone, pointerId: event.pointerId, dx: transform.x - hit.x, dy: transform.y - hit.y };
    this.renderer.domElement.setPointerCapture(event.pointerId);
    this.options.onTransformChange?.(hit.zone, { ...transform });
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    const { zone, dx, dy } = this.drag;
    const hit = this.pick(event, [zone]);
    const layer = this.prints[zone][this.activeLayer[zone]];
    if (!hit || !layer) return;
    layer.transform = this.sanitize({ ...layer.transform, x: hit.x + dx, y: hit.y + dy });
    this.redraw(zone);
    this.options.onTransformChange?.(zone, { ...layer.transform });
  };

  private readonly onPointerEnd = (event: PointerEvent): void => {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    this.drag = null;
    this.controls.enabled = true;
  };

  // ---------- Internals: camera and drawing ----------

  /** Distance at which the whole garment fits the view, whatever the shape of the container. */
  private fitDistance(aspect = this.camera.aspect): number {
    const slope = Math.tan((CAMERA_FOV * Math.PI) / 360);
    return Math.max(0.5 / slope, 0.55 / (slope * aspect));
  }

  /** [azimuth, polar, distance, target x, target y] */
  private viewOf(zone: PrintZoneId, aspect?: number): number[] {
    const distanceToFit = this.fitDistance(aspect);
    if (!zone.endsWith('sleeve')) return [ZONE_AZIMUTH[zone], Math.PI * 0.485, distanceToFit, 0, 0.33];
    const long = PATTERNS[this.preset?.shapeType || 'oversize-tee'].cuffOuter[1] < 0.25;
    return [ZONE_AZIMUTH[zone], Math.PI * 0.46, distanceToFit * (long ? 0.95 : 0.8), zone === 'left-sleeve' ? 0.12 : -0.12, long ? 0.34 : 0.4];
  }

  private currentView(): number[] {
    const { target } = this.controls;
    const offset = this.camera.position.clone().sub(target);
    const length = offset.length();
    return [Math.atan2(offset.x, offset.z), Math.acos(clamp(offset.y / length, -1, 1)), length, target.x, target.y];
  }

  private placeCamera([azimuth, polar, length, targetX, targetY]: number[], target?: Three): void {
    if (target) this.controls.target.copy(target);
    else this.controls.target.set(targetX, targetY, 0);
    this.camera.position
      .set(Math.sin(polar) * Math.sin(azimuth), Math.cos(polar), Math.sin(polar) * Math.cos(azimuth))
      .multiplyScalar(length)
      .add(this.controls.target);
    this.camera.lookAt(this.controls.target);
    this.camera.updateMatrixWorld(); // a touch before the next frame must already aim correctly
    this.requestRender();
  }

  private readonly stopTween = (): void => {
    this.tween = null;
    this.requestRender();
  };

  /** Draws only when something changed: an idle studio costs no battery. */
  private readonly requestRender = (): void => {
    if (this.frame || this.disposed || !this.renderer) return;
    this.frame = requestAnimationFrame(this.renderFrame);
  };

  private readonly renderFrame = (now: number): void => {
    this.frame = 0;
    if (this.tween) {
      const { start, from, to } = this.tween;
      const t = clamp((now - start) / 700, 0, 1);
      if (t >= 1) this.tween = null;
      const eased = 1 - (1 - t) ** 3;
      this.placeCamera(from.map((v, i) => lerp(v, to[i], eased)));
    } else if (this.controls.update()) {
      this.requestRender(); // still gliding or spinning
    }
    this.draw();
  };

  private draw(): void {
    for (const zone of this.dirtyZones) this.drawZone(zone);
    this.dirtyZones.clear();
    this.lights.rotation.y = Math.atan2(
      this.camera.position.x - this.controls.target.x,
      this.camera.position.z - this.controls.target.z,
    );
    this.renderer.render(this.scene, this.camera);
  }
}

const imageSize = (img: PrintImage): [number, number] =>
  'naturalWidth' in img ? [img.naturalWidth || 1, img.naturalHeight || 1] : [img.width || 1, img.height || 1];
