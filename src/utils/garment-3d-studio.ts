/**
 * 3D blank garment studio: real garment models, rotatable 360°, with prints anywhere on the cloth.
 * Browser only; Three.js and the garment are downloaded when init() runs.
 *
 * A print is not a sticker on one piece of the garment. It is projected onto the whole surface inside the fabric shader,
 * so it runs across pockets, seams, sleeves and hood without a gap and never disappears behind another piece.
 * Left and right are the wearer's: the left sleeve is at +X, the front faces +Z. Units are meters.
 */
import type { BlankGarmentPreset, PrintZoneId } from '../config/site';
import { GARMENT_MODELS, guessLayout, type FabricKind, type GarmentArea, type GarmentLayout } from './garment-models';
import type { PrintImage } from './print-fabric-blender';

/** The CDN build of Three.js has no types in this project. */
type Three = any;
type Vec3 = [number, number, number];

export type { GarmentArea, PrintZoneId };

export const GARMENT_AREAS: GarmentArea[] = ['front', 'back', 'left-sleeve', 'right-sleeve', 'hood'];
/** All prints on one garment. Every print needs one of the 16 texture slots a phone has. */
export const MAX_PRINTS = 8;
/** Print width in meters */
export const PRINT_WIDTH = { min: 0.03, max: 0.6 };

export type PrintSpot =
  | 'center'
  | 'left-chest'
  | 'right-chest'
  | 'belly'
  | 'full-front'
  | 'nape'
  | 'full-back'
  | 'sleeve-top'
  | 'sleeve-center'
  | 'sleeve-cuff'
  | 'hood-left'
  | 'hood-right'
  | 'hood-back';

/** The image must be loaded with CORS (loadImageWithCorsFailover), otherwise WebGL refuses it. */
export interface PrintAsset3D {
  code: string;
  title: string;
  image: PrintImage;
}

export interface PrintLook {
  /** Meters */
  width: number;
  /** Clockwise */
  rotationDeg: number;
  opacity: number;
  /** 0..1: how much the threads show through the ink */
  blendStrength: number;
}

export interface PrintLayer3D extends PrintLook {
  asset: PrintAsset3D;
  area: GarmentArea;
  /** The usual position it sits on; empty once it was moved by hand */
  spot: PrintSpot | '';
  /** Middle of the print on the cloth */
  point: Vec3;
  /** Direction of the cloth right there; `normal` is the calm direction of the wider surroundings */
  facing: Vec3;
  normal: Vec3;
  up: Vec3;
}

export interface GarmentStudioOptions {
  /** Prints, their position or the selected print changed: refresh buttons and sliders */
  onChange?: () => void;
  /** Default for new prints, see realisticBlendStrength in the studio config */
  blendStrength?: number;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const plus = (a: Vec3, b: Vec3, scale = 1): Vec3 => [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

const imageSize = (img: PrintImage): [number, number] =>
  'naturalWidth' in img ? [img.naturalWidth || 1, img.naturalHeight || 1] : [img.width || 1, img.height || 1];

export const printHeight = (layer: PrintLayer3D): number => {
  const [w, h] = imageSize(layer.asset.image);
  return (layer.width * h) / w;
};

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
    const [THREE, orbit, gltf, meshopt] = await Promise.all([
      import(/* @vite-ignore */ core),
      import(/* @vite-ignore */ addon('controls/OrbitControls.js')),
      import(/* @vite-ignore */ addon('loaders/GLTFLoader.js')),
      import(/* @vite-ignore */ addon('libs/meshopt_decoder.module.js')),
    ]);
    const loader = new gltf.GLTFLoader().setMeshoptDecoder(meshopt.MeshoptDecoder);
    return { THREE, OrbitControls: orbit.OrbitControls, loadGltf: (url) => loader.loadAsync(url) };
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

/** Width of one texture tile on the garment, meters */
const FABRIC_TILE: Record<FabricKind, number> = { jersey: 0.085, pique: 0.085, fleece: 0.12, rib: 0.1 };

const TAU = Math.PI * 2;

/** Height of the cloth surface, 0..1, repeating at every whole u and v. Powers of two: other counts draw stripes when seen from afar. */
function fabricHeight(kind: FabricKind, u: number, v: number): number {
  const knit = (columns: number) => {
    const fx = (u * columns) % 1;
    const rib = Math.pow(Math.sin(Math.PI * fx), 0.7);
    return rib * (0.66 + 0.34 * Math.sin(TAU * (v * columns + Math.abs(fx - 0.5) * 1.5)));
  };
  if (kind === 'jersey') return knit(64);
  if (kind === 'pique') {
    return 0.5 + 0.32 * Math.sin(TAU * 32 * (u + v)) * Math.sin(TAU * 32 * (u - v)) + 0.18 * knit(64);
  }
  if (kind === 'rib') return 0.78 * Math.pow(Math.sin(Math.PI * ((u * 32) % 1)), 0.8) + 0.22 * knit(64);
  const fluff =
    Math.sin(TAU * (7 * u + 3 * v) + 2 * Math.sin(TAU * 5 * v)) +
    Math.sin(TAU * (11 * v - 5 * u) + 2 * Math.sin(TAU * 9 * u)) +
    Math.sin(TAU * (23 * u + 17 * v)) * 0.6;
  return 0.42 + 0.05 * fluff + 0.36 * knit(64);
}

/** Roughness 255 = gap between two threads, 209 = top of a thread; the ink reads it too. */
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
        const o = (y * size + x) * 4;
        image.data[o] = r;
        image.data[o + 1] = g;
        image.data[o + 2] = b;
        image.data[o + 3] = 255;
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
      const v = 255 - 46 * clamp(at(x, y), 0, 1);
      return [v, v, v];
    }),
  };
}

// ==================== GARMENT ====================

type PartKind = 'body' | 'rib' | 'trim';

interface Garment {
  layout: GarmentLayout;
  parts: { kind: PartKind; geometry: Three }[];
  height: number;
  halfWidth: number;
  /** From the armhole to the cuff */
  arms: Record<'left-sleeve' | 'right-sleeve', [Vec3, Vec3]>;
  /** Every printable vertex: position, normal, and 1 on the outside of the cloth */
  pos: Float32Array;
  normal: Float32Array;
  outside: Float32Array;
}

/** Distance of the armhole seam from the middle at this height */
function seamAt({ seam }: GarmentLayout, y: number): number {
  if (y >= seam[0][0]) return seam[0][1];
  for (let i = 1; i < seam.length; i++) {
    const [y0, x0] = seam[i - 1];
    const [y1, x1] = seam[i];
    if (y >= y1) return lerp(x1, x0, (y - y1) / (y0 - y1));
  }
  return seam[seam.length - 1][1];
}

function areaAt(layout: GarmentLayout, point: Vec3, facing: Vec3): GarmentArea {
  const [x, y] = point;
  if (layout.hoodFrom && y > layout.hoodFrom) return 'hood';
  if (Math.abs(x) > seamAt(layout, y)) return x > 0 ? 'left-sleeve' : 'right-sleeve';
  return facing[2] >= 0 ? 'front' : 'back';
}

const nearestOn = ([a, b]: [Vec3, Vec3], p: Vec3): Vec3 => {
  const along = minus(b, a);
  return plus(a, along, clamp(dot(minus(p, a), along) / (dot(along, along) || 1), 0, 1));
};

/** Plain arrays in meters, whatever compression or node transform the file uses. `root` must be an upright garment facing +Z. */
function readGarment(THREE: Three, root: Three, known: GarmentLayout | null, fabric: FabricKind): Garment {
  root.updateMatrixWorld(true);
  const meshes: Three[] = [];
  root.traverse((node: Three) => {
    if (node.isMesh && node.geometry.attributes.position) meshes.push(node);
  });
  if (!meshes.length) throw new Error('The model has no surface');

  // A shop-supplied file may use any unit; the built-in ones are in meters already.
  const box = new THREE.Box3().setFromObject(root);
  const scale = known ? 1 : 0.72 / (box.max.y - box.min.y || 1);
  const place = new THREE.Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(
      known
        ? new THREE.Matrix4()
        : new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2),
    );
  const height = known ? box.max.y : 0.72;
  const halfWidth = ((box.max.x - box.min.x) / 2) * scale;
  const layout = known || guessLayout(height, halfWidth, fabric);

  const parts = meshes.map((mesh) => {
    const matrix = place.clone().multiply(mesh.matrixWorld);
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
    const source = mesh.geometry;
    if (!source.attributes.normal) source.computeVertexNormals();
    const { position, normal, uv, color } = source.attributes;
    const count = position.count;
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const cloth = new Float32Array(count * 3); // baked shadow, outside, distance to a stitched edge
    const uvs = new Float32Array(count * 2);
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray(pos, i * 3);
      v.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize().toArray(nor, i * 3);
      cloth[i * 3] = known && color ? color.getX(i) : 1;
      cloth[i * 3 + 2] = known && color ? color.getZ(i) : 1;
      // Built-in models measure UVs in meters of cloth; for others the height and width of the garment do.
      uvs[i * 2] = known && uv ? uv.getX(i) : pos[i * 3] + pos[i * 3 + 2];
      uvs[i * 2 + 1] = known && uv ? uv.getY(i) : pos[i * 3 + 1];
    }
    const kind: PartKind = /^(rib|trim)$/.test(mesh.material?.name) ? mesh.material.name : 'body';
    return { kind, pos, nor, cloth, uvs, index: source.index };
  });

  // Middle line of each sleeve
  const arm = (side: 1 | -1): [Vec3, Vec3] => {
    const [topY, topX] = layout.seam[0];
    const [pitY, pitX] = layout.seam[1];
    const start: Vec3 = [(side * (topX + pitX)) / 2, (topY + pitY) / 2, -0.02];
    const points: Vec3[] = [];
    let reach = 0;
    for (const { kind, pos } of parts) {
      if (kind === 'trim') continue;
      for (let i = 0; i < pos.length; i += 3) {
        const p: Vec3 = [pos[i], pos[i + 1], pos[i + 2]];
        if (p[0] * side <= seamAt(layout, p[1]) + 0.012 || (layout.hoodFrom && p[1] > layout.hoodFrom)) continue;
        points.push(p);
        reach = Math.max(reach, Math.hypot(...minus(p, start)));
      }
    }
    const cuff = points.filter((p) => Math.hypot(...minus(p, start)) > reach * 0.86);
    if (!cuff.length) return [start, plus(start, [side * 0.1, -0.1, 0])];
    return [start, cuff.reduce((sum, p) => plus(sum, p, 1 / cuff.length), [0, 0, 0] as Vec3)];
  };
  const arms = { 'left-sleeve': arm(1), 'right-sleeve': arm(-1) };

  // Inside or outside: the outside faces away from the middle line of its body part.
  const spine: [Vec3, Vec3] = [[0, 0, 0], [0, layout.seam[1][0], -0.01]];
  const hood: [Vec3, Vec3] = [[0, (layout.hoodFrom || 0) + 0.08, 0], [0, height - 0.14, 0]];
  for (const { pos, nor, cloth } of parts) {
    for (let i = 0; i < pos.length; i += 3) {
      const p: Vec3 = [pos[i], pos[i + 1], pos[i + 2]];
      const n: Vec3 = [nor[i], nor[i + 1], nor[i + 2]];
      const area = areaAt(layout, p, n);
      const line = area === 'hood' ? hood : area === 'front' || area === 'back' ? spine : arms[area];
      cloth[i + 1] = dot(n, unit(minus(p, nearestOn(line, p)))) > -0.12 ? 1 : 0;
    }
  }

  const printable = parts.filter((part) => part.kind !== 'trim');
  const join = (pick: (part: (typeof parts)[number]) => Float32Array) => {
    const lists = printable.map(pick);
    const all = new Float32Array(lists.reduce((sum, list) => sum + list.length, 0));
    let offset = 0;
    for (const list of lists) {
      all.set(list, offset);
      offset += list.length;
    }
    return all;
  };
  return {
    layout,
    height,
    halfWidth,
    arms,
    pos: join((part) => part.pos),
    normal: join((part) => part.nor),
    outside: join((part) => part.cloth.filter((_, i) => i % 3 === 1)),
    parts: parts.map(({ kind, pos, nor, cloth, uvs, index }) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geometry.setAttribute('cloth', new THREE.BufferAttribute(cloth, 3));
      geometry.setIndex(index);
      return { kind, geometry };
    }),
  };
}

// ==================== PRINT SHADER ====================

/** Keeps the projection calm next to the middle of the print, where cloth height means little */
const WRAP_SOFTNESS = 0.0009;

/**
 * Where a point of the garment lies on a print, in meters from its middle. The print wraps around the body like real cloth
 * instead of stretching along the sides. The shader below does the same.
 */
function onPrint(layer: PrintLayer3D, axes: [Vec3, Vec3], point: Vec3): [number, number, number] {
  const offset = minus(point, layer.point);
  const x = dot(offset, axes[0]);
  const y = dot(offset, axes[1]);
  const z = dot(offset, layer.normal);
  const wrap = Math.sqrt(1 + (z * z) / (x * x + y * y + WRAP_SOFTNESS));
  return [x * wrap, y * wrap, z];
}

const SHADER_VERTEX_HEAD = /* glsl */ `
attribute vec3 cloth;
varying vec3 vClothPos;
varying vec3 vClothNormal;
varying vec3 vCloth;`;

const SHADER_VERTEX_BODY = /* glsl */ `
vClothPos = position;
vClothNormal = normal;
vCloth = cloth;`;

const SHADER_FRAGMENT_HEAD = /* glsl */ `
varying vec3 vClothPos;
varying vec3 vClothNormal;
varying vec3 vCloth;
#if PRINT_COUNT > 0
uniform sampler2D uPrintMap[PRINT_COUNT];
uniform mat4 uPrintMatrix[PRINT_COUNT];
uniform vec4 uPrintSize[PRINT_COUNT]; // 1 / width, 1 / height, reach in depth, opacity
uniform vec2 uPrintLook[PRINT_COUNT]; // blend strength, selected

vec3 layInk(vec3 below, vec3 fabric, sampler2D map, mat4 toPrint, vec4 size, vec2 look, float outside, float gap) {
  vec3 p = (toPrint * vec4(vClothPos, 1.0)).xyz;
  float facing = (mat3(toPrint) * normalize(vClothNormal)).z;
  vec2 uv = p.xy * sqrt(1.0 + p.z * p.z / (dot(p.xy, p.xy) + ${WRAP_SOFTNESS})) * size.xy + 0.5;
  vec2 dx = dFdx(uv);
  vec2 dy = dFdy(uv);
  vec2 fromEdge = (0.5 - abs(uv - 0.5)) / max(abs(dx) + abs(dy), vec2(1e-5)); // pixels
  float seen = outside * smoothstep(-0.25, -0.08, facing) * (1.0 - smoothstep(size.z * 0.92, size.z, abs(p.z)));
  float inside = clamp(fromEdge.x + 0.5, 0.0, 1.0) * clamp(fromEdge.y + 0.5, 0.0, 1.0);
  if (seen * inside <= 0.0) return below;
  vec4 ink = textureGrad(map, uv, dx, dy);
  vec3 color = clamp(ink.rgb / max(ink.a, 0.001), 0.0, 1.0);
  color = mix(color / 12.92, pow((color + 0.055) / 1.055, vec3(2.4)), step(0.04045, color)); // sRGB to linear
  // DTG ink sinks between the threads: tiny gaps let the fabric through.
  color = mix(color, fabric, 0.18 * look.x * gap);
  vec3 result = mix(below, color, ink.a * seen * inside * size.w);
  if (look.y > 0.5) {
    vec2 along = fract(uv / max(size.xy, vec2(1e-4)) * 60.0);
    float dash = step(0.45, fromEdge.x < fromEdge.y ? along.y : along.x);
    result = mix(result, mix(vec3(0.0, 0.3, 0.27), vec3(1.0), dash), seen * (1.0 - smoothstep(1.4, 2.2, min(fromEdge.x, fromEdge.y))));
  }
  return result;
}
#endif`;

const shaderInk = (count: number) => /* glsl */ `
float outside = gl_FrontFacing ? smoothstep(0.35, 0.65, vCloth.y) : 0.0;
vec3 fabric = diffuseColor.rgb;
float threadGap = clamp((texture2D(roughnessMap, vRoughnessMapUv).g - 0.82) / 0.18, 0.0, 1.0);
${Array.from(
  { length: count },
  (_, i) =>
    `diffuseColor.rgb = layInk(diffuseColor.rgb, fabric, uPrintMap[${i}], uPrintMatrix[${i}], uPrintSize[${i}], uPrintLook[${i}], outside, threadGap);`,
).join('\n')}
// Two lines of thread along a folded edge
float toEdge = vCloth.z * 50.0; // millimeters
float pixel = max(fwidth(toEdge), 0.05);
vec2 thread = (1.0 - smoothstep(0.35, 0.35 + pixel, abs(vec2(toEdge) - vec2(19.0, 24.5)))) * min(1.0, 0.9 / pixel);
float dash = smoothstep(0.2, 0.35, abs(fract((vRoughnessMapUv.x + vRoughnessMapUv.y) * 26.0) - 0.5));
diffuseColor.rgb *= 1.0 - (thread.x + thread.y) * mix(0.16, 0.42, dash) - 0.1 * (1.0 - smoothstep(0.0, 1.5 + pixel, abs(toEdge - 27.0)));
float shade = smoothstep(0.0, 0.95, vCloth.x);
diffuseColor.rgb *= mix(0.34, 1.0, shade) * (gl_FrontFacing ? 1.0 : 0.6);`;

// ==================== STUDIO ====================

/** [azimuth, polar, distance, target x, target y] */
type View = number[];

const CAMERA_FOV = 28;
/** A finger that moved less than this (pixels) tapped, it did not drag. */
const TAP_DISTANCE = 6;

const DEFAULT_SPOT: Record<GarmentArea, PrintSpot> = {
  front: 'center',
  back: 'center',
  'left-sleeve': 'sleeve-center',
  'right-sleeve': 'sleeve-center',
  hood: 'hood-left',
};

/** Tried in this order when one more print is added to an area */
const AREA_SPOTS: Record<GarmentArea, PrintSpot[]> = {
  front: ['center', 'belly', 'left-chest', 'right-chest'],
  back: ['center', 'nape'],
  'left-sleeve': ['sleeve-center', 'sleeve-top', 'sleeve-cuff'],
  'right-sleeve': ['sleeve-center', 'sleeve-top', 'sleeve-cuff'],
  hood: ['hood-left', 'hood-right', 'hood-back'],
};

export class ItsmeGarment3DStudio {
  private kit: ThreeKit | null = null;
  private renderer: Three = null;
  private scene: Three = null;
  private camera: Three = null;
  private controls: Three = null;
  private lights: Three = null;
  private floor: Three = null;
  private raycaster: Three = null;
  private group: Three = null;
  private surfaces: Three[] = [];
  private materials: Three[] = [];
  private fabricTextures = new Map<FabricKind, { normal: Three; roughness: Three }>();
  private printTextures = new Map<PrintImage, Three>();
  private printUniforms = {
    uPrintMap: { value: [] as Three[] },
    uPrintMatrix: { value: [] as Three[] },
    uPrintSize: { value: [] as Three[] },
    uPrintLook: { value: [] as Three[] },
  };

  private garment: Garment | null = null;
  private readonly garments = new Map<string, Promise<Garment>>();
  private garmentKey = '';
  private buildVersion = 0;

  /** Bottom one first */
  private prints: PrintLayer3D[] = [];
  private selected: PrintLayer3D | null = null;
  private areas: GarmentArea[] = GARMENT_AREAS;
  private fabricHex = '#f4f5f7';
  private preset: BlankGarmentPreset | null = null;
  private mode: 'orbit' | 'drag-print' = 'orbit';
  /** x, y: from the finger to the middle of the print on the screen */
  private drag: { pointerId: number; x: number; y: number } | null = null;
  private tap: { pointerId: number; x: number; y: number } | null = null;
  private tween: { start: number; from: View; to: View } | null = null;

  private printsDirty = true;
  private capturing = false;
  private frame = 0;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;

  constructor(
    private readonly container: HTMLElement,
    private readonly options: GarmentStudioOptions = {},
  ) {}

  // ---------- Life cycle ----------

  /** Downloads Three.js and shows the garment. Rejects when both CDNs, the model or WebGL are unavailable. */
  async init(): Promise<void> {
    if (this.renderer) return;
    const kit = await loadThree();
    if (this.disposed || this.renderer) return;
    this.kit = kit;
    const { THREE } = kit;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // the only one that follows shadow.radius
    const el: HTMLCanvasElement = this.renderer.domElement;
    el.style.display = 'block';
    this.container.appendChild(el);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 12);
    this.raycaster = new THREE.Raycaster();
    this.addLights();

    this.controls = new kit.OrbitControls(this.camera, el);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = Math.PI * 0.1;
    this.controls.maxPolarAngle = Math.PI * 0.78;
    this.controls.autoRotateSpeed = 2.4;
    this.controls.addEventListener('change', this.requestRender);
    this.controls.addEventListener('start', this.stopTween);

    // Capture phase on the parent: a print is picked up before OrbitControls sees the touch.
    this.container.addEventListener('pointerdown', this.onPointerDown, true);
    this.container.addEventListener('pointermove', this.onPointerMove);
    this.container.addEventListener('pointerup', this.onPointerEnd);
    this.container.addEventListener('pointercancel', this.onPointerEnd);
    el.addEventListener('webglcontextrestored', this.requestRender);

    await this.buildGarment();
    if (this.disposed) return;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.resize();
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
    this.clearGarment();
    this.floor.geometry.dispose();
    this.floor.material.map.dispose();
    this.floor.material.dispose();
    for (const { normal, roughness } of this.fabricTextures.values()) {
      normal.dispose();
      roughness.dispose();
    }
    this.printTextures.forEach((texture) => texture.dispose());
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
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = this.fitDistance() * 1.7;
    this.requestRender();
  }

  // ---------- Garment ----------

  /**
   * Switches the garment and keeps color and prints. Prints stay on their usual position, or on the same place of the new
   * shape when they were moved by hand. Rejects when the model could not be downloaded; the old garment stays.
   */
  async setBlankType(preset: BlankGarmentPreset): Promise<void> {
    const prevPreset = this.preset;
    const prevAreas = this.areas;
    this.preset = preset;
    const hasHood = Boolean(GARMENT_MODELS[preset.shapeType]?.hoodFrom);
    this.areas = GARMENT_AREAS.filter((area) => (area === 'hood' ? hasHood && preset.zones.includes('back') : preset.zones.includes(area)));
    if (this.renderer) {
      try {
        await this.buildGarment();
      } catch (err) {
        if (this.preset === preset) {
          this.preset = prevPreset;
          this.areas = prevAreas;
        }
        throw err;
      }
    }
  }

  /** Areas of this garment that take prints */
  getAreas(): GarmentArea[] {
    return this.areas;
  }

  setFabricColor(hex: string): void {
    this.fabricHex = hex;
    this.applyFabricColor();
  }

  /** Turns the garment so the area, or the selected print on it, faces the viewer. */
  focusArea(area: GarmentArea): void {
    if (this.renderer) this.glideTo(this.viewOf(area));
  }

  /** drag-print: touching a print moves it; touching anything else still turns the garment. */
  setInteractionMode(mode: 'orbit' | 'drag-print'): void {
    this.mode = mode;
    this.drag = null;
    if (this.controls) this.controls.enabled = true;
    this.redraw();
  }

  setAutoSpin(enabled: boolean): void {
    if (!this.controls) return;
    this.controls.autoRotate = enabled;
    this.requestRender();
  }

  // ---------- Prints ----------

  /**
   * Puts a print on the area. The selected print there is swapped and keeps its place and size; with `addNew` the new one
   * joins the others. Returns false when the garment already holds MAX_PRINTS prints.
   */
  placePrint(area: GarmentArea, asset: PrintAsset3D, addNew = false): boolean {
    const here = this.prints.filter((layer) => layer.area === area);
    const current = this.selected?.area === area ? this.selected : here[here.length - 1];
    if (current && !addNew) {
      current.asset = asset;
      if (current.spot) this.moveToSpot(current, current.spot);
      this.select(current);
      return true;
    }
    if (this.prints.length >= MAX_PRINTS) return false;
    const layer: PrintLayer3D = {
      asset,
      area,
      spot: DEFAULT_SPOT[area],
      width: 0.2,
      rotationDeg: 0,
      opacity: 1,
      blendStrength: this.options.blendStrength ?? 0.82,
      point: [0, 0, 0],
      facing: [0, 0, 1],
      normal: [0, 0, 1],
      up: [0, 1, 0],
    };
    // The first usual position that is still free
    const isFree = (spot: PrintSpot) => {
      this.moveToSpot(layer, spot);
      return !here.some((other) => Math.hypot(...minus(other.point, layer.point)) < 0.08);
    };
    if (!AREA_SPOTS[area].some((spot) => this.hasSpot(spot) && isFree(spot))) this.moveToSpot(layer, DEFAULT_SPOT[area]);
    this.prints.push(layer);
    this.select(layer);
    return true;
  }

  /** The print the sliders change */
  getSelected(): PrintLayer3D | null {
    return this.selected;
  }

  /** Selects the topmost print of the area, unless one of its prints is selected already. */
  selectArea(area: GarmentArea): void {
    if (this.selected?.area !== area) this.select(this.printsOn(area).pop() || null);
  }

  printsOn(area: GarmentArea): PrintLayer3D[] {
    return this.prints.filter((layer) => layer.area === area);
  }

  updateSelected(look: Partial<PrintLook>): void {
    const layer = this.selected;
    if (!layer) return;
    Object.assign(layer, look);
    layer.width = clamp(layer.width, PRINT_WIDTH.min, PRINT_WIDTH.max);
    if (look.width !== undefined) this.settle(layer);
    this.redraw();
  }

  removeSelected(): void {
    const area = this.selected?.area;
    this.prints = this.prints.filter((layer) => layer !== this.selected);
    this.select((area && this.printsOn(area).pop()) || null);
  }

  /** Whether the garment on screen has this usual position */
  hasSpot(spot: PrintSpot): boolean {
    const info = GARMENT_MODELS[this.preset?.shapeType || 'oversize-tee'];
    if (spot.startsWith('hood')) return this.areas.includes('hood');
    return spot !== 'sleeve-cuff' || Boolean(info.longSleeves);
  }

  /** Moves the selected print to a usual position and shows it. */
  applySpot(spot: PrintSpot): void {
    const layer = this.selected;
    if (!layer) return;
    layer.rotationDeg = 0;
    this.moveToSpot(layer, spot);
    this.redraw();
    this.options.onChange?.();
    if (this.renderer) this.glideTo(this.viewOf(layer.area));
  }

  // ---------- Snapshot ----------

  /** JPEG data URL. The collage shows front, back and every sleeve or hood with a print; the live view stays untouched. */
  async captureSnapshotDataUrl(mode: 'current' | 'collage', watermarkText?: string): Promise<string> {
    if (!this.renderer || !this.garment) throw new Error('Studio is not ready');
    this.stopTween();
    const live = this.currentView();
    const target = this.controls.target.clone();
    const width = mode === 'current' ? 1200 : 960;
    const height = 1200;
    const extra = this.areas.filter((area) => area !== 'front' && area !== 'back' && this.printsOn(area).length);
    const wholeGarment = (area: GarmentArea): View => {
      const [azimuth, polar] = this.viewOf(area);
      const [, , distance, x, y] = this.viewOf('front', width / height);
      return [azimuth, polar, distance, x, y];
    };
    const views = mode === 'current' ? [live] : (['front', 'back', ...extra] as GarmentArea[]).map(wholeGarment);

    const canvas = document.createElement('canvas');
    canvas.width = width * views.length;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, '#d9dee5');
    background.addColorStop(1, '#b4bcc7');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, height);

    const ratio = this.renderer.getPixelRatio();
    this.capturing = true;
    this.printsDirty = true;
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
    this.capturing = false;
    this.printsDirty = true;
    this.renderer.setPixelRatio(ratio);
    this.resize();
    this.placeCamera(live, target);
    this.draw();

    if (watermarkText) {
      const lines = watermarkText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const maxTextWidth = Math.max(200, canvas.width - 80);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15,23,42,0.75)';
      if (lines.length === 1) {
        ctx.font = '600 30px system-ui, sans-serif';
        ctx.fillText(lines[0], canvas.width / 2, height - 34, maxTextWidth);
      } else if (lines.length >= 2) {
        ctx.font = '600 28px system-ui, sans-serif';
        ctx.fillText(lines[0], canvas.width / 2, height - 58, maxTextWidth);
        ctx.font = '600 24px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(15,23,42,0.68)';
        ctx.fillText(lines[1], canvas.width / 2, height - 22, maxTextWidth);
      }
    }
    return canvas.toDataURL('image/jpeg', 0.92);
  }

  // ---------- Internals: scene ----------

  private addLights(): void {
    const { THREE } = this.kit!;
    // The lamps turn with the camera, so every side of the garment is lit like the front.
    this.lights = new THREE.Group();
    const lamp = (color: number, intensity: number, x: number, y: number, z: number) => {
      const light = new THREE.DirectionalLight(color, intensity);
      light.position.set(x, y + 0.35, z);
      light.target.position.set(0, 0.35, 0);
      this.lights.add(light, light.target);
      return light;
    };
    // From the side, so folds and seams draw soft shadows
    const key = lamp(0xfffaf3, 2.35, -1.5, 1.35, 1.35);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 4;
    key.shadow.intensity = 0.6;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.006;
    Object.assign(key.shadow.camera, { left: -0.75, right: 0.75, top: 0.75, bottom: -0.75, near: 0.5, far: 4 });
    lamp(0xeef4ff, 0.55, 1.9, 0.3, 1.3);
    lamp(0xffffff, 0.8, 0.6, 1.2, -2);
    this.scene.add(this.lights);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xa4abb8, 1.2));

    // Soft shadow under the hanging garment
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const glow = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    glow.addColorStop(0, 'rgba(15,23,42,0.26)');
    glow.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
    this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.6),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.09;
    this.scene.add(this.floor);
  }

  private fabricMaps(kind: FabricKind): { normal: Three; roughness: Three } {
    const { THREE } = this.kit!;
    let maps = this.fabricTextures.get(kind);
    if (!maps) {
      const canvases = createFabricMaps(kind);
      const toTexture = (canvas: HTMLCanvasElement) => {
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.setScalar(1 / FABRIC_TILE[kind]);
        texture.anisotropy = 8;
        return texture;
      };
      maps = { normal: toTexture(canvases.normal), roughness: toTexture(canvases.roughness) };
      this.fabricTextures.set(kind, maps);
    }
    return maps;
  }

  private createFabricMaterial(kind: FabricKind, printable: boolean): Three {
    const { THREE } = this.kit!;
    const maps = this.fabricMaps(kind);
    const depth = kind === 'rib' ? 0.8 : 0.34;
    const material = new THREE.MeshPhysicalMaterial({
      side: THREE.DoubleSide,
      roughness: 1,
      roughnessMap: maps.roughness,
      normalMap: maps.normal,
      normalScale: new THREE.Vector2(depth, depth),
      specularIntensity: 0.3,
      sheen: 1,
      sheenRoughness: 0.8,
    });
    const count = () => (printable ? this.prints.length : 0);
    material.customProgramCacheKey = () => `itsme-cloth-${count()}`;
    material.onBeforeCompile = (shader: Three) => {
      if (printable) Object.assign(shader.uniforms, this.printUniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${SHADER_VERTEX_HEAD}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${SHADER_VERTEX_BODY}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#define PRINT_COUNT ${count()}\n#include <common>${SHADER_FRAGMENT_HEAD}`)
        .replace('#include <map_fragment>', `#include <map_fragment>${shaderInk(count())}`);
    };
    return material;
  }

  private async buildGarment(): Promise<void> {
    const shape = this.preset?.shapeType || 'oversize-tee';
    const info = GARMENT_MODELS[shape] || GARMENT_MODELS['oversize-tee'];
    const customUrl = this.preset?.customGlbUrl?.trim();
    const key = customUrl || info.url;
    const version = ++this.buildVersion;
    if (key === this.garmentKey) return;

    const load = (url: string, layout: GarmentLayout | null): Promise<Garment> => {
      let garment = this.garments.get(url);
      if (!garment) {
        const { THREE, loadGltf } = this.kit!;
        garment = loadGltf(url)
          .catch(() => loadGltf(url)) // one more try: a phone may have just changed networks
          .then((gltf) => readGarment(THREE, gltf.scene, layout, info.fabric));
        garment.catch(() => this.garments.delete(url));
        this.garments.set(url, garment);
      }
      return garment;
    };
    const garment = await (customUrl
      ? load(customUrl, null).catch((err) => {
          console.warn('[garment-3d] custom model failed, using the built-in one', err);
          return load(info.url, info);
        })
      : load(info.url, info));
    if (this.disposed || version !== this.buildVersion) return;

    const old = this.garment;
    this.clearGarment();
    this.garment = garment;
    this.garmentKey = key;
    const { THREE } = this.kit!;
    this.group = new THREE.Group();
    for (const { kind, geometry } of garment.parts) {
      const fabric: FabricKind = kind === 'body' ? garment.layout.fabric : 'rib';
      const material = this.createFabricMaterial(fabric, kind !== 'trim');
      material.userData.tone = kind === 'trim' ? 0.88 : 1; // buttons and cords stand out a little
      this.materials.push(material);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      if (kind !== 'trim') this.surfaces.push(mesh);
    }
    this.scene.add(this.group);
    this.group.updateMatrixWorld(true);
    this.floor.scale.setScalar(Math.max(0.8, garment.halfWidth * 2.1));
    this.applyFabricColor();

    this.prints = this.prints.filter((layer) => this.areas.includes(layer.area));
    if (this.selected && !this.prints.includes(this.selected)) this.selected = null;
    for (const layer of this.prints) this.carryOver(layer, old);
    if (old) {
      this.controls.maxDistance = this.fitDistance() * 1.7;
      this.placeCamera(this.viewOf(this.selected?.area || 'front'));
    }
    this.redraw();
    this.options.onChange?.();
  }

  private clearGarment(): void {
    if (this.group) {
      this.scene.remove(this.group);
      // Only the copies on the graphics card; the arrays stay for the next time this garment is chosen.
      this.group.traverse((node: Three) => node.geometry?.dispose());
      this.group = null;
    }
    for (const material of this.materials) material.dispose();
    this.materials = [];
    this.surfaces = [];
    this.garment = null;
    this.garmentKey = '';
  }

  private applyFabricColor(): void {
    if (!this.kit) return;
    const { THREE } = this.kit;
    const fabric = new THREE.Color(this.fabricHex);
    for (const material of this.materials) {
      // Even black cotton reflects some light; without it the folds of a black garment disappear.
      material.color.copy(fabric).lerp(new THREE.Color(0xffffff), 0.018).multiplyScalar(material.userData.tone);
      material.sheenColor.copy(fabric).multiplyScalar(0.05).addScalar(0.07);
    }
    this.requestRender();
  }

  // ---------- Internals: placing prints ----------

  private select(layer: PrintLayer3D | null): void {
    this.selected = layer;
    this.redraw();
    this.options.onChange?.();
  }

  private redraw(): void {
    this.printsDirty = true;
    this.requestRender();
  }

  /** First cloth on a line through the scene */
  private hitCloth(from: Vec3, direction: Vec3): { point: Vec3; facing: Vec3 } | null {
    const { THREE } = this.kit!;
    this.raycaster.set(new THREE.Vector3(...from), new THREE.Vector3(...direction).normalize());
    return this.firstHit();
  }

  private firstHit(): { point: Vec3; facing: Vec3 } | null {
    const hit = this.raycaster.intersectObjects(this.surfaces, false)[0];
    if (!hit) return null;
    let facing = hit.face.normal.toArray() as Vec3;
    const { x, y, z } = this.raycaster.ray.direction;
    if (dot(facing, [x, y, z]) > 0) facing = [-facing[0], -facing[1], -facing[2]];
    return { point: hit.point.toArray() as Vec3, facing };
  }

  /** The direction the arm hangs, from cuff to shoulder */
  private armUp(area: 'left-sleeve' | 'right-sleeve'): Vec3 {
    const [shoulder, cuff] = this.garment!.arms[area];
    return unit(minus(shoulder, cuff));
  }

  /** Aligns the print with the cloth around it: single wrinkles must not tilt it. */
  private settle(layer: PrintLayer3D): void {
    const { pos, normal, outside, layout } = this.garment!;
    const { point, facing } = layer;
    const radius = clamp(layer.width * 0.35, 0.02, 0.09);
    const limit = (radius * 2) ** 2;
    let sum: Vec3 = [facing[0] * 0.01, facing[1] * 0.01, facing[2] * 0.01];
    for (let i = 0; i < pos.length; i += 3) {
      if (!outside[i / 3]) continue;
      const d2 = (pos[i] - point[0]) ** 2 + (pos[i + 1] - point[1]) ** 2 + (pos[i + 2] - point[2]) ** 2;
      if (d2 > limit) continue;
      const n: Vec3 = [normal[i], normal[i + 1], normal[i + 2]];
      if (dot(n, facing) > 0.1) sum = plus(sum, n, Math.exp(-d2 / radius ** 2));
    }
    layer.normal = unit(sum);
    layer.area = areaAt(layout, point, layer.normal);

    // Upright on the body, along the arm on a sleeve, with a soft change at the shoulder
    let up: Vec3 = [0, 1, 0];
    if (layer.area === 'left-sleeve' || layer.area === 'right-sleeve') {
      const onSleeve = smoothstep(0, 0.05, Math.abs(point[0]) - seamAt(layout, point[1]));
      up = unit([0, 1, 2].map((k) => lerp(up[k], this.armUp(layer.area as 'left-sleeve')[k], onSleeve)) as Vec3);
    }
    const flatten = (v: Vec3) => plus(v, layer.normal, -dot(v, layer.normal));
    let flat = flatten(up);
    // Cloth facing straight up has no "up" of its own: keep the direction the print had.
    if (Math.hypot(...flat) < 0.25) flat = flatten(layer.up);
    if (Math.hypot(...flat) < 0.25) flat = flatten([0, 0, -1]);
    layer.up = unit(flat);
  }

  /** Right and up direction of the print, turned by its rotation */
  private axesOf(layer: PrintLayer3D): [Vec3, Vec3] {
    const right = cross(layer.up, layer.normal);
    const angle = (layer.rotationDeg * Math.PI) / 180;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    return [
      [0, 1, 2].map((k) => right[k] * c - layer.up[k] * s) as Vec3,
      [0, 1, 2].map((k) => right[k] * s + layer.up[k] * c) as Vec3,
    ];
  }

  private moveToSpot(layer: PrintLayer3D, spot: PrintSpot): void {
    layer.spot = spot;
    if (!this.garment) return; // buildGarment() places it
    const { layout, height, arms } = this.garment;
    const [w, h] = imageSize(layer.asset.image);
    const fit = (maxWidth: number, maxHeight: number) => {
      layer.width = clamp(Math.min(maxWidth, (maxHeight * w) / h), PRINT_WIDTH.min, PRINT_WIDTH.max);
      return printHeight(layer);
    };
    const back = layer.area === 'back';
    const [chestWidth, chestHeight] = layout.chest;
    let hit: { point: Vec3; facing: Vec3 } | null = null;
    const onBody = (x: number, y: number, side = back ? -1 : 1) => this.hitCloth([x, y, side], [0, 0, -side]);

    if (spot === 'center') {
      const size = fit(chestWidth, back ? Math.max(chestHeight, 0.33) : chestHeight);
      hit = onBody(0, (back ? layout.backTop : layout.chestTop) - size / 2);
    } else if (spot === 'full-front' || spot === 'full-back') {
      const top = spot === 'full-back' ? layout.backTop : layout.chestTop + 0.02;
      const size = fit(chestWidth * 1.35, top - 0.06);
      hit = onBody(0, top - size / 2);
    } else if (spot === 'left-chest' || spot === 'right-chest') {
      const size = fit(0.09, 0.09);
      hit = onBody(spot === 'left-chest' ? 0.085 : -0.085, Math.max(layout.chestTop, layout.seam[1][0] + 0.1) - size / 2);
    } else if (spot === 'belly') {
      fit(chestWidth * 0.75, 0.13);
      hit = onBody(0, layout.bellyY);
    } else if (spot === 'nape') {
      const size = fit(0.08, 0.06);
      hit = onBody(0, layout.backTop + 0.03 - size / 2);
    } else if (spot === 'hood-left' || spot === 'hood-right') {
      fit(0.11, 0.13);
      const side = spot === 'hood-left' ? 1 : -1;
      hit = this.hitCloth([side, height - 0.15, -0.01], [-side, 0, 0]);
    } else if (spot === 'hood-back') {
      fit(0.12, 0.13);
      hit = onBody(0, height - 0.15, -1);
    } else {
      const area = layer.area === 'right-sleeve' ? 'right-sleeve' : 'left-sleeve';
      const [shoulder, cuff] = arms[area];
      const long = layout.longSleeves;
      if (spot === 'sleeve-top') fit(0.09, long ? 0.1 : 0.08);
      else fit(long ? 0.085 : 0.1, long ? 0.2 : 0.1);
      const along = spot === 'sleeve-top' ? 0.08 : spot === 'sleeve-cuff' ? 0.8 : long ? 0.42 : 0.5;
      const [dx, dy] = minus(cuff, shoulder);
      const side = area === 'left-sleeve' ? 1 : -1;
      const middle = this.sleeveMiddle(plus(shoulder, minus(cuff, shoulder), along), unit(minus(cuff, shoulder)), side);
      // From outside, square to the arm
      const outward = unit([-dy * side, dx * side, 0.12]);
      hit = this.hitCloth(plus(middle, outward, 0.4), [-outward[0], -outward[1], -outward[2]]);
    }
    if (!hit) return;
    Object.assign(layer, hit);
    this.settle(layer);
  }

  /** An arm is bent: the real middle of the sleeve next to a point of its straight line */
  private sleeveMiddle(near: Vec3, direction: Vec3, side: number): Vec3 {
    const { pos, layout } = this.garment!;
    const lo: Vec3 = [Infinity, Infinity, Infinity];
    const hi: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) {
      const p: Vec3 = [pos[i], pos[i + 1], pos[i + 2]];
      if (p[0] * side <= seamAt(layout, p[1]) || Math.abs(dot(minus(p, near), direction)) > 0.012) continue;
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], p[k]);
        hi[k] = Math.max(hi[k], p[k]);
      }
    }
    return lo[0] === Infinity ? near : [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  }

  /** The same place on another garment */
  private carryOver(layer: PrintLayer3D, old: Garment | null): void {
    if (layer.spot || !old) {
      const spot = layer.spot && this.hasSpot(layer.spot) ? layer.spot : DEFAULT_SPOT[layer.area];
      const { width } = layer;
      this.moveToSpot(layer, spot);
      if (old && layer.spot === spot) layer.width = Math.min(width, layer.width * 1.4);
      return;
    }
    const { layout, height } = this.garment!;
    const area = layer.area;
    if (area === 'left-sleeve' || area === 'right-sleeve') {
      const [a0, a1] = old.arms[area];
      const line = minus(a1, a0);
      const t = clamp(dot(minus(layer.point, a0), line) / dot(line, line), 0, 1);
      const [b0, b1] = this.garment!.arms[area];
      const middle = plus(b0, minus(b1, b0), t);
      const hit = this.hitCloth(plus(middle, layer.normal, 0.4), [-layer.normal[0], -layer.normal[1], -layer.normal[2]]);
      if (hit) Object.assign(layer, hit);
    } else {
      const bodyOf = (g: Garment) => g.layout.hoodFrom || g.height;
      const y = area === 'hood' ? layer.point[1] : (layer.point[1] * (layout.hoodFrom || height)) / bodyOf(old);
      const x = (layer.point[0] * layout.seam[1][1]) / old.layout.seam[1][1];
      const side = layer.normal[2] >= 0 ? 1 : -1;
      const hit = this.hitCloth([x, y, side], [0, 0, -side]);
      if (hit) Object.assign(layer, hit);
    }
    this.settle(layer);
    if (layer.area !== area) this.moveToSpot(Object.assign(layer, { area }), DEFAULT_SPOT[area]);
  }

  private textureOf(image: PrintImage): Three {
    let texture = this.printTextures.get(image);
    if (!texture) {
      const { THREE } = this.kit!;
      texture = new THREE.Texture(image);
      // Premultiplied, so transparent edges get no dark fringe; the shader turns the color back.
      texture.premultiplyAlpha = true;
      texture.colorSpace = THREE.NoColorSpace;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      this.printTextures.set(image, texture);
    }
    return texture;
  }

  private updatePrintUniforms(): void {
    this.printsDirty = false;
    const { THREE } = this.kit!;
    const u = this.printUniforms;
    const before = u.uPrintMap.value.length;
    u.uPrintMap.value = this.prints.map((layer) => this.textureOf(layer.asset.image));
    u.uPrintMatrix.value = this.prints.map((layer) => {
      const [right, up] = this.axesOf(layer);
      const row = (axis: Vec3) => [...axis, -dot(axis, layer.point)];
      return new THREE.Matrix4().set(...row(right), ...row(up), ...row(layer.normal), 0, 0, 0, 1);
    });
    u.uPrintSize.value = this.prints.map((layer) => {
      // Far enough around the body, but not down to the cloth behind it
      const reach = layer.area.endsWith('sleeve') ? 0.09 : layer.area === 'hood' ? 0.12 : 0.17;
      return new THREE.Vector4(1 / layer.width, 1 / printHeight(layer), reach, layer.opacity);
    });
    u.uPrintLook.value = this.prints.map(
      (layer) =>
        new THREE.Vector2(layer.blendStrength, layer === this.selected && this.mode === 'drag-print' && !this.capturing ? 1 : 0),
    );
    if (before !== this.prints.length) for (const material of this.materials) material.needsUpdate = true;
    const used = new Set(this.prints.map((layer) => layer.asset.image));
    for (const [image, texture] of this.printTextures) {
      if (used.has(image)) continue;
      texture.dispose();
      this.printTextures.delete(image);
    }
  }

  // ---------- Internals: dragging ----------

  /** The cloth under a point of the screen, or null */
  private pick(clientX: number, clientY: number): { point: Vec3; facing: Vec3 } | null {
    const box = this.renderer.domElement.getBoundingClientRect();
    const { THREE } = this.kit!;
    this.raycaster.setFromCamera(
      new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2),
      this.camera,
    );
    return this.firstHit();
  }

  /** Topmost print at this point of the cloth */
  private printAt({ point, facing }: { point: Vec3; facing: Vec3 }): PrintLayer3D | null {
    const margin = 0.012; // small logos stay easy to grab with a thumb
    for (let i = this.prints.length - 1; i >= 0; i--) {
      const layer = this.prints[i];
      if (dot(facing, layer.normal) < -0.1) continue;
      const [x, y, z] = onPrint(layer, this.axesOf(layer), point);
      if (Math.abs(z) < 0.17 && Math.abs(x) <= layer.width / 2 + margin && Math.abs(y) <= printHeight(layer) / 2 + margin) return layer;
    }
    return null;
  }

  private moveTo(layer: PrintLayer3D, hit: { point: Vec3; facing: Vec3 }): void {
    if (!this.areas.includes(areaAt(this.garment!.layout, hit.point, hit.facing))) return; // switched off in /admin
    Object.assign(layer, hit, { spot: '' });
    this.settle(layer);
    this.redraw();
    this.options.onChange?.();
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (this.mode !== 'drag-print' || !this.garment || event.target !== this.renderer?.domElement) return;
    if (this.drag || this.tap) {
      this.tap = null; // a second finger zooms
      return;
    }
    const hit = this.pick(event.clientX, event.clientY);
    if (!hit) return;
    const layer = this.printAt(hit);
    if (!layer) {
      this.tap = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      return; // OrbitControls turns the garment
    }
    event.stopPropagation();
    this.stopTween();
    this.controls.enabled = false;
    const box = this.renderer.domElement.getBoundingClientRect();
    const middle = new this.kit!.THREE.Vector3(...layer.point).project(this.camera);
    this.drag = {
      pointerId: event.pointerId,
      x: box.left + ((middle.x + 1) / 2) * box.width - event.clientX,
      y: box.top + ((1 - middle.y) / 2) * box.height - event.clientY,
    };
    this.renderer.domElement.setPointerCapture(event.pointerId);
    this.select(layer);
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (this.tap?.pointerId === event.pointerId && Math.hypot(event.clientX - this.tap.x, event.clientY - this.tap.y) > TAP_DISTANCE) {
      this.tap = null;
    }
    if (!this.drag || event.pointerId !== this.drag.pointerId || !this.selected) return;
    const hit = this.pick(event.clientX + this.drag.x, event.clientY + this.drag.y);
    if (hit) this.moveTo(this.selected, hit);
  };

  private readonly onPointerEnd = (event: PointerEvent): void => {
    if (this.tap?.pointerId === event.pointerId) {
      this.tap = null;
      // A tap on bare cloth brings the selected print there.
      const hit = event.type === 'pointerup' && this.selected && this.pick(event.clientX, event.clientY);
      if (hit) this.moveTo(this.selected!, hit);
    }
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    this.drag = null;
    this.controls.enabled = true;
  };

  // ---------- Internals: camera and drawing ----------

  /** Distance at which the whole garment fits the view, whatever the shape of the container. */
  private fitDistance(aspect?: number): number {
    const slope = Math.tan((CAMERA_FOV * Math.PI) / 360);
    const { height, halfWidth } = this.garment || { height: 0.72, halfWidth: 0.45 };
    // On a phone the buttons cover the upper and lower edge of the picture.
    const margin = aspect === undefined && this.container.clientHeight < 480 ? 1.42 : 1.18;
    return Math.max((height / 2) * margin, (halfWidth * 1.1) / (aspect ?? this.camera.aspect)) / slope + 0.12;
  }

  private viewOf(area: GarmentArea, aspect?: number): View {
    const garment = this.garment!;
    const distance = this.fitDistance(aspect);
    const middle = garment.height * 0.48;
    if (area === 'front') return [0, Math.PI * 0.485, distance, 0, middle];
    if (area === 'back') return [Math.PI, Math.PI * 0.485, distance, 0, middle];
    let layer = this.selected?.area === area ? this.selected : this.printsOn(area).pop();
    if (!layer) {
      // Where a print would go
      layer = { area, width: 0.1, asset: { image: { width: 1, height: 1 } } } as unknown as PrintLayer3D;
      Object.assign(layer, { point: [0, middle, 0], normal: [area === 'right-sleeve' ? -1 : 1, 0, 0], up: [0, 1, 0] });
      this.moveToSpot(layer, DEFAULT_SPOT[area]);
    }
    const [x, y, z] = layer.normal;
    // A little towards the front, so the garment is still recognizable
    const azimuth = Math.atan2(x, z) * (Math.abs(Math.atan2(x, z)) < 2.4 ? 0.92 : 1);
    return [
      azimuth,
      clamp(Math.acos(y), Math.PI * 0.3, Math.PI * 0.52),
      distance * 0.78,
      layer.point[0] * 0.55,
      lerp(middle, layer.point[1], 0.55),
    ];
  }

  private currentView(): View {
    const { target } = this.controls;
    const offset = this.camera.position.clone().sub(target);
    const length = offset.length();
    return [Math.atan2(offset.x, offset.z), Math.acos(clamp(offset.y / length, -1, 1)), length, target.x, target.y];
  }

  private glideTo(to: View): void {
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

  private placeCamera([azimuth, polar, length, targetX, targetY]: View, target?: Three): void {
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
    if (this.printsDirty) this.updatePrintUniforms();
    this.lights.rotation.y = Math.atan2(
      this.camera.position.x - this.controls.target.x,
      this.camera.position.z - this.controls.target.z,
    );
    this.renderer.render(this.scene, this.camera);
  }
}
