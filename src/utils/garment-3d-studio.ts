/**
 * 3D blank garment studio: real garment models, rotatable 360°, with prints anywhere on the cloth.
 * Browser only; Three.js and the garment are downloaded when init() runs.
 *
 * A print is not a sticker on one piece of the garment. It is projected onto the whole surface inside the fabric shader,
 * so it runs across pockets, seams, sleeves and hood without a gap and never disappears behind another piece.
 * Left and right are the wearer's: the left sleeve is at +X, the front faces +Z. Units are meters.
 */
import type { BlankGarmentPreset, CustomGlbColorMode, PrintZoneId } from '../config/site';
import {
  CUSTOM_GLB_RECOMMENDED_BYTES,
  CustomGlbError,
  fetchCustomGlb,
  formatGlbSizeMb,
  GARMENT_MODELS,
  guessLayout,
  type CustomGlbHeaderInfo,
  type CustomGlbInspection,
  type FabricKind,
  type GarmentArea,
  type GarmentLayout,
} from './garment-models';
import type { PrintImage } from './print-fabric-blender';

/** The CDN build of Three.js has no types in this project. */
type Three = any;
type Vec3 = [number, number, number];

export { CustomGlbError };
export type { CustomGlbInspection, GarmentArea, PrintZoneId };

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

export interface CustomGlbLoadStatus {
  url: string;
  ok: boolean;
  fallbackUsed: boolean;
  inspection?: CustomGlbInspection;
  error?: CustomGlbError;
}

export interface GarmentStudioOptions {
  /** Prints, their position or the selected print changed: refresh buttons and sliders */
  onChange?: () => void;
  /** Default for new prints, see realisticBlendStrength in the studio config */
  blendStrength?: number;
  /** Admin preview: reject when a custom .glb fails instead of silently falling back to the built-in shape */
  strictCustomGlb?: boolean;
  /** Reports custom .glb inspection info or fallback errors */
  onCustomGlbStatus?: (status: CustomGlbLoadStatus) => void;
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
  parseGltf: (buffer: ArrayBuffer, resourcePath: string, needsDraco: boolean) => Promise<Three>;
}

const DRACO_DECODER_URLS = [
  'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/draco/gltf/',
  'https://unpkg.com/three@0.169.0/examples/jsm/libs/draco/gltf/',
];

function classifyGltfParseError(err: unknown, usedDraco: boolean): CustomGlbError {
  if (err instanceof CustomGlbError) return err;
  const msg = String((err as any)?.message || err || '');
  if (/KHR_texture_basisu|ktx2|basis/i.test(msg)) {
    return new CustomGlbError(
      'unsupported-compression',
      'File 3D đang dùng nén ảnh KTX2 chưa hỗ trợ. Hãy xuất lại .glb với ảnh PNG, JPG hoặc WebP.',
      'Unsupported KTX2 texture compression. Re-export the .glb using PNG, JPG or WebP textures.',
    );
  }
  if (/unknown extension|unsupported.*extension|extension.*required/i.test(msg)) {
    return new CustomGlbError(
      'unsupported-compression',
      'File 3D dùng kiểu nén hoặc mở rộng chưa hỗ trợ. Hãy xuất lại .glb chuẩn (không nén, Meshopt hoặc Draco).',
      'Unsupported .glb compression or extension. Export as standard, Meshopt or Draco .glb.',
    );
  }
  if (usedDraco && /draco|wasm|worker|fetch|network/i.test(msg)) {
    return new CustomGlbError(
      'draco-load-failed',
      'Không giải nén được file Draco (lỗi tải bộ giải mã hoặc dữ liệu Draco bị hỏng). Bạn thử lại hoặc nén file bằng Meshopt.',
      'Could not decode Draco geometry (decoder failed to load or stream is corrupted). Try again or use Meshopt.',
    );
  }
  return new CustomGlbError(
    'corrupt-glb',
    'File 3D .glb bị hỏng hoặc sai cấu trúc bên trong nên không dựng được áo.',
    'The .glb file is corrupted or malformed and could not be rendered.',
  );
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
    let dracoLoader: Three = null;
    let dracoModPromise: Promise<Three> | null = null;
    const attachDraco = async (decoderBase: string) => {
      dracoModPromise ??= import(/* @vite-ignore */ addon('loaders/DRACOLoader.js')).catch((err) => {
        dracoModPromise = null;
        throw err;
      });
      const mod = await dracoModPromise;
      if (dracoLoader) dracoLoader.dispose?.();
      dracoLoader = new mod.DRACOLoader();
      dracoLoader.setDecoderPath(decoderBase);
      loader.setDRACOLoader(dracoLoader);
    };

    const parseGltf = async (buffer: ArrayBuffer, resourcePath: string, needsDraco: boolean): Promise<Three> => {
      if (needsDraco) {
        let lastErr: unknown;
        for (let i = 0; i < DRACO_DECODER_URLS.length; i++) {
          try {
            if (!dracoLoader || i > 0) await attachDraco(DRACO_DECODER_URLS[i]);
            const slice = i < DRACO_DECODER_URLS.length - 1 ? buffer.slice(0) : buffer;
            return await loader.parseAsync(slice, resourcePath);
          } catch (err) {
            lastErr = err;
          }
        }
        throw classifyGltfParseError(lastErr, true);
      }
      try {
        return await loader.parseAsync(buffer, resourcePath);
      } catch (err) {
        throw classifyGltfParseError(err, false);
      }
    };

    return { THREE, OrbitControls: orbit.OrbitControls, loadGltf: (url) => loader.loadAsync(url), parseGltf };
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

interface CustomMaterialData {
  baseColor: [number, number, number];
  map: Three | null;
  recolorMap: Three | null;
  normalMap: Three | null;
  normalScale: [number, number];
  roughnessMap: Three | null;
  roughness: number;
  metalnessMap: Three | null;
  metalness: number;
  aoMap: Three | null;
  aoMapIntensity: number;
  alphaTest: number;
  transparent: boolean;
  opacity: number;
  hasVertexColor: boolean;
  clothUvChannel: number;
}

interface GarmentPart {
  kind: PartKind;
  geometry: Three;
  customMat?: CustomMaterialData;
}

interface Garment {
  isCustom: boolean;
  layout: GarmentLayout;
  parts: GarmentPart[];
  ownedTextures: Three[];
  inspection?: CustomGlbInspection;
  height: number;
  halfWidth: number;
  /** From the armhole to the cuff */
  arms: Record<'left-sleeve' | 'right-sleeve', [Vec3, Vec3]>;
  /** Every printable vertex: position, normal, and 1 on the outside of the cloth */
  pos: Float32Array;
  normal: Float32Array;
  outside: Float32Array;
}

/** Extracts neutral grayscale fold/seam shading from a .glb diffuse texture so fabric recoloring keeps depth without color cast. */
function createRecolorShadingMap(THREE: Three, sourceTex: Three): Three | null {
  const img = sourceTex?.image;
  if (!img) return null;
  const srcW = Number(img.naturalWidth || img.width || 0);
  const srcH = Number(img.naturalHeight || img.height || 0);
  if (srcW < 2 || srcH < 2) return null;
  try {
    const maxSide = 1024;
    const ratio = Math.min(1, maxSide / Math.max(srcW, srcH));
    const w = Math.max(2, Math.round(srcW * ratio));
    const h = Math.max(2, Math.round(srcH * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const frame = ctx.getImageData(0, 0, w, h);
    const data = frame.data;
    const hist = new Uint32Array(256);
    let opaque = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 20) continue;
      const lum = Math.min(255, Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]));
      hist[lum]++;
      opaque++;
    }
    if (!opaque) return null;

    const percentile = (target: number) => {
      let acc = 0;
      const cut = opaque * target;
      for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (acc >= cut) return v;
      }
      return 255;
    };
    const p88 = percentile(0.88);
    // Nearly pitch-black textures amplify 8-bit quantization noise if stretched; skip them in recolor mode.
    if (p88 < 18) return null;
    const gain = 248 / Math.max(p88, 28);
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      const shade = clamp(Math.round(lum * gain), 72, 255);
      data[i] = shade;
      data[i + 1] = shade;
      data[i + 2] = shade;
    }
    ctx.putImageData(frame, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = sourceTex.flipY;
    tex.wrapS = sourceTex.wrapS;
    tex.wrapT = sourceTex.wrapT;
    if (sourceTex.repeat) tex.repeat.copy(sourceTex.repeat);
    if (sourceTex.offset) tex.offset.copy(sourceTex.offset);
    if (sourceTex.center) tex.center.copy(sourceTex.center);
    tex.rotation = sourceTex.rotation || 0;
    tex.channel = sourceTex.channel ?? 0;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  } catch {
    return null;
  }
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
  if (layout.isPants) {
    const sideMinX = (layout.legX || 0.115) * 0.72;
    if (Math.abs(facing[0]) > Math.abs(facing[2]) * 1.15 && Math.abs(x) > sideMinX) {
      return x >= 0 ? 'left-sleeve' : 'right-sleeve';
    }
    return facing[2] >= 0 ? 'front' : 'back';
  }
  if (layout.hoodFrom && y > layout.hoodFrom) return 'hood';
  if (Math.abs(x) > seamAt(layout, y)) return x > 0 ? 'left-sleeve' : 'right-sleeve';
  return facing[2] >= 0 ? 'front' : 'back';
}

const nearestOn = ([a, b]: [Vec3, Vec3], p: Vec3): Vec3 => {
  const along = minus(b, a);
  return plus(a, along, clamp(dot(minus(p, a), along) / (dot(along, along) || 1), 0, 1));
};

/** Plain arrays in meters, whatever compression or node transform the file uses. `root` must be an upright garment facing +Z. */
function readGarment(
  THREE: Three,
  root: Three,
  known: GarmentLayout | null,
  fabric: FabricKind,
  shapeRef?: GarmentLayout,
  header?: CustomGlbHeaderInfo,
): Garment {
  root.updateMatrixWorld(true);
  const meshes: Three[] = [];
  root.traverse((node: Three) => {
    if (node.isMesh && node.geometry?.attributes?.position?.count) meshes.push(node);
  });
  if (!meshes.length) {
    throw new CustomGlbError(
      'empty-mesh',
      'File 3D không có bề mặt áo nào để hiển thị.',
      'The 3D file has no garment surface.',
    );
  }

  // A shop-supplied file may use any unit; the built-in ones are in meters already.
  const box = new THREE.Box3().setFromObject(root);
  const sizeX = box.max.x - box.min.x;
  const sizeY = box.max.y - box.min.y;
  const sizeZ = box.max.z - box.min.z;
  if (
    box.isEmpty() ||
    !Number.isFinite(sizeX) ||
    !Number.isFinite(sizeY) ||
    !Number.isFinite(sizeZ) ||
    sizeY <= 1e-5 ||
    (sizeX <= 1e-5 && sizeZ <= 1e-5)
  ) {
    throw new CustomGlbError(
      'empty-mesh',
      'Kích thước áo trong file 3D không hợp lệ (bị dẹt hoặc rỗng).',
      'The garment geometry in this 3D file has invalid or empty dimensions.',
    );
  }

  const scale = known ? 1 : 0.72 / sizeY;
  const place = new THREE.Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(
      known
        ? new THREE.Matrix4()
        : new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2),
    );
  const height = known ? box.max.y : 0.72;
  const halfWidth = (sizeX / 2) * scale;

  const ownedTextures: Three[] = [];
  const seenTextures = new Set<Three>();
  const recolorMapCache = new Map<Three, Three | null>();
  const trackTex = (tex: Three | null | undefined) => {
    if (tex && !seenTextures.has(tex)) {
      seenTextures.add(tex);
      ownedTextures.push(tex);
    }
    return tex || null;
  };

  let triangleCount = 0;
  let hasColorMap = false;
  let hasMaterialColor = false;
  let hasVertexColor = false;

  const parts = meshes.map((mesh) => {
    const matrix = place.clone().multiply(mesh.matrixWorld);
    const flipped = !known && matrix.determinant() < 0;
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
    const source = mesh.geometry;
    if (!source.attributes.normal) source.computeVertexNormals();
    const { position, normal, uv, uv1, color } = source.attributes;
    const count = position.count;
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const cloth = new Float32Array(count * 3); // baked shadow, outside, distance to a stitched edge
    const clothUvs = new Float32Array(count * 2);
    const hasFileUv = !known && Boolean(uv);
    const hasFileUv1 = !known && Boolean(uv1);
    const fileUvs = hasFileUv ? new Float32Array(count * 2) : null;
    const fileUv1s = hasFileUv1 ? new Float32Array(count * 2) : null;
    const vertexColors = !known && color ? new Float32Array(count * 3) : null;
    const customVertLum = vertexColors ? new Float32Array(count) : null;

    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      // For mirrored non-indexed meshes, swap triangle vertices 1 and 2 to keep outward winding.
      const srcIdx =
        flipped && !source.index && i - (i % 3) + 2 < count
          ? i % 3 === 1
            ? i + 1
            : i % 3 === 2
              ? i - 1
              : i
          : i;

      v.fromBufferAttribute(position, srcIdx).applyMatrix4(matrix);
      const px = Number.isFinite(v.x) ? v.x : 0;
      const py = Number.isFinite(v.y) ? v.y : 0;
      const pz = Number.isFinite(v.z) ? v.z : 0;
      pos[i * 3] = px;
      pos[i * 3 + 1] = py;
      pos[i * 3 + 2] = pz;

      v.fromBufferAttribute(normal, srcIdx).applyMatrix3(normalMatrix);
      const nLen = v.length();
      if (!Number.isFinite(nLen) || nLen < 1e-5) {
        const radial = Math.hypot(px, pz);
        nor[i * 3] = radial > 1e-4 ? px / radial : 0;
        nor[i * 3 + 1] = 0;
        nor[i * 3 + 2] = radial > 1e-4 ? pz / radial : 1;
      } else {
        nor[i * 3] = v.x / nLen;
        nor[i * 3 + 1] = v.y / nLen;
        nor[i * 3 + 2] = v.z / nLen;
      }

      cloth[i * 3] = known && color ? color.getX(srcIdx) : 1;
      cloth[i * 3 + 2] = known && color ? color.getZ(srcIdx) : 1;

      if (known && uv) {
        clothUvs[i * 2] = uv.getX(srcIdx);
        clothUvs[i * 2 + 1] = uv.getY(srcIdx);
      } else {
        clothUvs[i * 2] = px + pz;
        clothUvs[i * 2 + 1] = py;
      }
      if (fileUvs && uv) {
        const u = uv.getX(srcIdx);
        const w = uv.getY(srcIdx);
        fileUvs[i * 2] = Number.isFinite(u) ? u : 0;
        fileUvs[i * 2 + 1] = Number.isFinite(w) ? w : 0;
      }
      if (fileUv1s && uv1) {
        const u = uv1.getX(srcIdx);
        const w = uv1.getY(srcIdx);
        fileUv1s[i * 2] = Number.isFinite(u) ? u : 0;
        fileUv1s[i * 2 + 1] = Number.isFinite(w) ? w : 0;
      }
      if (vertexColors && customVertLum && color) {
        const r = clamp(color.getX(srcIdx), 0, 1);
        const g = clamp(color.getY(srcIdx), 0, 1);
        const b = clamp(color.getZ(srcIdx), 0, 1);
        vertexColors[i * 3] = r;
        vertexColors[i * 3 + 1] = g;
        vertexColors[i * 3 + 2] = b;
        customVertLum[i] = Math.pow(clamp(0.2126 * r + 0.7152 * g + 0.0722 * b, 0, 1), 1 / 2.2);
        if (Math.max(r, g, b) < 0.94 || Math.max(r, g, b) - Math.min(r, g, b) > 0.06) hasVertexColor = true;
      }
    }

    // Normalize custom vertex-color luminance into vCloth.x for 'recolor' mode so baked AO folds stay without darkening flat colors.
    if (customVertLum && count > 0) {
      const sortedLum = Array.from(customVertLum).sort((a, b) => a - b);
      const p90 = sortedLum[Math.min(count - 1, Math.floor(count * 0.9))];
      const p10 = sortedLum[Math.floor(count * 0.1)];
      if (p90 > 0.08 && p90 - p10 > 0.04) {
        for (let i = 0; i < count; i++) {
          cloth[i * 3] = clamp(customVertLum[i] / p90, 0.35, 1);
        }
      }
    }

    let indexAttr = source.index;
    if (flipped && indexAttr) {
      const arr = new Uint32Array(indexAttr.count);
      for (let i = 0; i < indexAttr.count; i += 3) {
        arr[i] = indexAttr.getX(i);
        arr[i + 1] = indexAttr.getX(i + 2);
        arr[i + 2] = indexAttr.getX(i + 1);
      }
      indexAttr = new THREE.BufferAttribute(arr, 1);
    }
    triangleCount += Math.floor((indexAttr ? indexAttr.count : count) / 3);

    const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const matName = String(srcMat?.name || '').toLowerCase();
    const kind: PartKind = /^(rib|trim)$/.test(matName) ? (matName as PartKind) : 'body';

    let customMat: CustomMaterialData | undefined;
    if (!known) {
      const c = srcMat?.color;
      const baseColor: [number, number, number] = c ? [c.r, c.g, c.b] : [1, 1, 1];
      if (Math.max(...baseColor) < 0.92 || Math.max(...baseColor) - Math.min(...baseColor) > 0.06) {
        hasMaterialColor = true;
      }
      const map = trackTex(srcMat?.map);
      let recolorMap: Three | null = null;
      if (map) {
        hasColorMap = true;
        if (!recolorMapCache.has(map)) {
          recolorMapCache.set(map, trackTex(createRecolorShadingMap(THREE, map)));
        }
        recolorMap = recolorMapCache.get(map) || null;
      }
      const normalMap = trackTex(srcMat?.normalMap);
      const roughnessMap = trackTex(srcMat?.roughnessMap);
      const metalnessMap = trackTex(srcMat?.metalnessMap);
      const aoMap = trackTex(srcMat?.aoMap);
      const ns = srcMat?.normalScale;
      customMat = {
        baseColor,
        map,
        recolorMap,
        normalMap,
        normalScale: ns ? [ns.x, ns.y] : [1, 1],
        roughnessMap,
        roughness: typeof srcMat?.roughness === 'number' ? srcMat.roughness : 0.9,
        metalnessMap,
        metalness: typeof srcMat?.metalness === 'number' ? srcMat.metalness : 0,
        aoMap,
        aoMapIntensity: typeof srcMat?.aoMapIntensity === 'number' ? srcMat.aoMapIntensity : 1,
        alphaTest: typeof srcMat?.alphaTest === 'number' ? srcMat.alphaTest : 0,
        transparent: Boolean(srcMat?.transparent),
        opacity: typeof srcMat?.opacity === 'number' ? srcMat.opacity : 1,
        hasVertexColor: Boolean(vertexColors),
        clothUvChannel: hasFileUv ? (hasFileUv1 ? 2 : 1) : 0,
      };
    }

    return { kind, pos, nor, cloth, clothUvs, fileUvs, fileUv1s, vertexColors, index: indexAttr, customMat };
  });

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
  const allPrintablePos = join((part) => part.pos);
  const layout = known || guessLayout(height, halfWidth, fabric, { positions: allPrintablePos, reference: shapeRef });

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
  // For pants, below crotchY each leg has its own vertical centerline so inner/outer thighs stay outside = 1.
  const spineTop = known ? layout.seam[1][0] : Math.max(layout.chestTop, layout.backTop, layout.seam[1][0]);
  const spine: [Vec3, Vec3] = [[0, 0, 0], [0, spineTop, -0.01]];
  const pantsHip: [Vec3, Vec3] = [[0, layout.crotchY || 0.65, -0.01], [0, height, -0.01]];
  const pantsLegL: [Vec3, Vec3] = [[layout.legX || 0.12, 0, -0.01], [layout.legX || 0.12, layout.crotchY || 0.65, -0.01]];
  const pantsLegR: [Vec3, Vec3] = [[-(layout.legX || 0.12), 0, -0.01], [-(layout.legX || 0.12), layout.crotchY || 0.65, -0.01]];
  const hood: [Vec3, Vec3] = [[0, (layout.hoodFrom || 0) + 0.08, 0], [0, height - 0.14, 0]];
  const outsideCutoff = known ? -0.12 : -0.35;
  let totalVerts = 0;
  let outsideVerts = 0;
  for (const { pos, nor, cloth } of parts) {
    for (let i = 0; i < pos.length; i += 3) {
      const p: Vec3 = [pos[i], pos[i + 1], pos[i + 2]];
      const n: Vec3 = [nor[i], nor[i + 1], nor[i + 2]];
      let line: [Vec3, Vec3];
      if (layout.isPants) {
        const cy = layout.crotchY || 0.65;
        line = p[1] >= cy ? pantsHip : p[0] >= 0 ? pantsLegL : pantsLegR;
      } else {
        const area = areaAt(layout, p, n);
        line = area === 'hood' ? hood : area === 'front' || area === 'back' ? spine : arms[area];
      }
      const isOut = dot(n, unit(minus(p, nearestOn(line, p)))) > outsideCutoff ? 1 : 0;
      cloth[i + 1] = isOut;
      totalVerts++;
      if (isOut) outsideVerts++;
    }
  }
  // Safety net for custom .glb files with inverted vertex normals: let gl_FrontFacing guard the inside so prints never vanish.
  if (!known && totalVerts > 0 && outsideVerts / totalVerts < 0.2) {
    for (const { cloth } of parts) {
      for (let i = 0; i < cloth.length; i += 3) cloth[i + 1] = 1;
    }
  }

  let inspection: CustomGlbInspection | undefined;
  if (!known && header) {
    const warningsVi: string[] = [];
    const warningsEn: string[] = [];
    if (header.bytes > CUSTOM_GLB_RECOMMENDED_BYTES) {
      warningsVi.push(
        `File nặng ${formatGlbSizeMb(header.bytes, 'vi')} — dưới 3 MB sẽ mở nhanh hơn cho khách dùng 4G.`,
      );
      warningsEn.push(`File is ${formatGlbSizeMb(header.bytes, 'en')} — under 3 MB loads faster on mobile.`);
    }
    if (triangleCount > 120_000) {
      const k = Math.round(triangleCount / 1000);
      warningsVi.push(`Lưới áo khá dày (${k}k mặt) — điện thoại yếu có thể xoay hơi chậm.`);
      warningsEn.push(`High polygon count (${k}k triangles) — older phones may rotate slower.`);
    }
    if (sizeY < Math.max(sizeX, sizeZ) * 0.45) {
      warningsVi.push('Áo có vẻ đang nằm ngang thay vì dựng đứng. Hãy kiểm tra góc trong khung xem thử và dựng áo đứng (trục +Y lên trên).');
      warningsEn.push('The garment appears to be lying flat. Check the preview and orient upright (+Y up).');
    } else if (sizeZ > sizeX * 1.15) {
      warningsVi.push('Áo có vẻ đang quay ngang thay vì hướng mặt trước ra trước (+Z). Hãy kiểm tra góc trong khung xem thử.');
      warningsEn.push('The garment appears turned sideways instead of facing forward (+Z).');
    }
    if (Math.abs(box.min.y) > sizeY * 0.15) {
      warningsVi.push('Gấu áo trong file gốc chưa chạm mặt đất (y = 0) — web đã tự căn lại, nhưng xuất gấu chạm đất sẽ chuẩn nhất.');
      warningsEn.push('Original hem is not on the floor (y = 0) — auto-aligned on web, though grounding it in the file is best.');
    }
    inspection = {
      ...header,
      triangleCount,
      hasColorMap,
      hasMaterialColor,
      hasVertexColor,
      warningsVi,
      warningsEn,
    };
  }

  return {
    isCustom: !known,
    layout,
    ownedTextures,
    inspection,
    height,
    halfWidth,
    arms,
    pos: allPrintablePos,
    normal: join((part) => part.nor),
    outside: join((part) => part.cloth.filter((_, i) => i % 3 === 1)),
    parts: parts.map(({ kind, pos, nor, cloth, clothUvs, fileUvs, fileUv1s, vertexColors, index, customMat }) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      if (fileUvs) {
        geometry.setAttribute('uv', new THREE.BufferAttribute(fileUvs, 2));
        if (fileUv1s) {
          geometry.setAttribute('uv1', new THREE.BufferAttribute(fileUv1s, 2));
          geometry.setAttribute('uv2', new THREE.BufferAttribute(clothUvs, 2));
        } else {
          geometry.setAttribute('uv1', new THREE.BufferAttribute(clothUvs, 2));
        }
      } else {
        geometry.setAttribute('uv', new THREE.BufferAttribute(clothUvs, 2));
      }
      if (vertexColors) geometry.setAttribute('color', new THREE.BufferAttribute(vertexColors, 3));
      geometry.setAttribute('cloth', new THREE.BufferAttribute(cloth, 3));
      geometry.setIndex(index);
      return { kind, geometry, customMat };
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

const shaderInk = (count: number, applyClothShade = true) => /* glsl */ `
float outside = gl_FrontFacing ? smoothstep(0.35, 0.65, vCloth.y) : 0.0;
vec3 fabric = diffuseColor.rgb;
#ifdef USE_ROUGHNESSMAP
float threadGap = clamp((texture2D(roughnessMap, vRoughnessMapUv).g - 0.82) / 0.18, 0.0, 1.0);
#else
float threadGap = 0.25;
#endif
${Array.from(
  { length: count },
  (_, i) =>
    `diffuseColor.rgb = layInk(diffuseColor.rgb, fabric, uPrintMap[${i}], uPrintMatrix[${i}], uPrintSize[${i}], uPrintLook[${i}], outside, threadGap);`,
).join('\n')}
${
  applyClothShade
    ? `// Two lines of thread along a folded edge
float toEdge = vCloth.z * 50.0; // millimeters
float pixel = max(fwidth(toEdge), 0.05);
vec2 thread = (1.0 - smoothstep(0.35, 0.35 + pixel, abs(vec2(toEdge) - vec2(19.0, 24.5)))) * min(1.0, 0.9 / pixel);
#ifdef USE_ROUGHNESSMAP
float dash = smoothstep(0.2, 0.35, abs(fract((vRoughnessMapUv.x + vRoughnessMapUv.y) * 26.0) - 0.5));
#else
float dash = 0.5;
#endif
diffuseColor.rgb *= 1.0 - (thread.x + thread.y) * mix(0.16, 0.42, dash) - 0.1 * (1.0 - smoothstep(0.0, 1.5 + pixel, abs(toEdge - 27.0)));
float shade = smoothstep(0.0, 0.95, vCloth.x);
diffuseColor.rgb *= mix(0.34, 1.0, shade) * (gl_FrontFacing ? 1.0 : 0.6);`
    : `diffuseColor.rgb *= (gl_FrontFacing ? 1.0 : 0.65);`
}`;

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
  private fabricCanvases = new Map<FabricKind, { normal: HTMLCanvasElement; roughness: HTMLCanvasElement }>();
  private fabricTextures = new Map<string, { normal: Three; roughness: Three }>();
  private ownedTextures = new Set<Three>();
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
    // The garment file travels together with Three.js instead of after it (buildGarment then finds it in the browser cache)
    if (!this.preset?.customGlbUrl?.trim()) {
      void fetch((GARMENT_MODELS[this.preset?.shapeType || 'oversize-tee'] || GARMENT_MODELS['oversize-tee']).url).catch(() => {});
    }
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
    this.fabricTextures.clear();
    this.fabricCanvases.clear();
    for (const texture of this.ownedTextures) texture.dispose();
    this.ownedTextures.clear();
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

  /** Inspection diagnostics of the active custom .glb, or null when using a built-in garment */
  getCustomGlbInspection(): CustomGlbInspection | null {
    return this.garment?.isCustom ? this.garment.inspection || null : null;
  }

  /** True when the active garment keeps its own .glb colors/textures instead of fabric recoloring */
  isKeepingFileColor(): boolean {
    return Boolean(this.garment?.isCustom && this.preset?.customGlbColorMode === 'keep-file');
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

  /**
   * Snapshot data URL. The collage shows front, back and every sleeve or hood with a print; the live view stays untouched.
   * When `options.highRes` is true, renders at 4K-grade resolution using optional 4K print texture overrides and outputs PNG.
   */
  async captureSnapshotDataUrl(
    mode: 'current' | 'collage',
    watermarkText?: string,
    options?: { highRes?: boolean; hdImageMap?: Map<PrintImage, PrintImage> },
  ): Promise<string> {
    if (!this.renderer || !this.garment) throw new Error('Studio is not ready');
    this.stopTween();
    const live = this.currentView();
    const target = this.controls.target.clone();
    const highRes = Boolean(options?.highRes);
    const maxGpuTex = Math.min(
      Number(this.renderer.capabilities?.maxTextureSize || 4096),
      Number(this.renderer.capabilities?.maxRenderbufferSize || 4096),
      4096,
    );
    const extra = this.areas.filter((area) => area !== 'front' && area !== 'back' && this.printsOn(area).length);
    const viewCount = mode === 'current' ? 1 : 2 + extra.length;

    let width = mode === 'current' ? 1200 : 960;
    let height = 1200;
    if (highRes) {
      // Target 4K output while staying safely inside WebGL & 2D canvas pixel limits (<= 16384px wide)
      const desiredW = mode === 'current' ? 3072 : viewCount <= 2 ? 2048 : 1600;
      const desiredH = mode === 'current' ? 3840 : viewCount <= 2 ? 2560 : 2000;
      const gpuScale = Math.min(1, maxGpuTex / Math.max(desiredW, desiredH));
      width = Math.max(1200, Math.round(desiredW * gpuScale));
      height = Math.max(1500, Math.round(desiredH * gpuScale));
    }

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

    // Temporarily swap live print textures to 4K originals for the snapshot, then restore & dispose cleanly
    const hdMap = options?.hdImageMap;
    const origImages: Array<{ layer: PrintLayer3D; image: PrintImage }> = [];
    const tempHdImages = new Set<PrintImage>();
    if (hdMap && hdMap.size > 0) {
      for (const layer of this.prints) {
        const hdImg = hdMap.get(layer.asset.image);
        if (hdImg && hdImg !== layer.asset.image) {
          origImages.push({ layer, image: layer.asset.image });
          layer.asset = { ...layer.asset, image: hdImg };
          tempHdImages.add(hdImg);
        }
      }
    }

    const ratio = this.renderer.getPixelRatio();
    this.capturing = true;
    this.printsDirty = true;
    try {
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
    } finally {
      for (const { layer, image } of origImages) {
        layer.asset = { ...layer.asset, image };
      }
      for (const hdImg of tempHdImages) {
        const tex = this.printTextures.get(hdImg);
        if (tex) {
          tex.dispose();
          this.printTextures.delete(hdImg);
        }
      }
      this.capturing = false;
      this.printsDirty = true;
      this.renderer.setPixelRatio(ratio);
      this.resize();
      this.placeCamera(live, target);
      this.draw();
    }

    if (watermarkText) {
      const wmScale = height / 1200;
      const lines = watermarkText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const maxTextWidth = Math.max(200, canvas.width - Math.round(80 * wmScale));
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15,23,42,0.75)';
      if (lines.length === 1) {
        ctx.font = `600 ${Math.round(30 * wmScale)}px system-ui, sans-serif`;
        ctx.fillText(lines[0], canvas.width / 2, height - Math.round(34 * wmScale), maxTextWidth);
      } else if (lines.length >= 2) {
        ctx.font = `600 ${Math.round(28 * wmScale)}px system-ui, sans-serif`;
        ctx.fillText(lines[0], canvas.width / 2, height - Math.round(58 * wmScale), maxTextWidth);
        ctx.font = `600 ${Math.round(24 * wmScale)}px system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(15,23,42,0.68)';
        ctx.fillText(lines[1], canvas.width / 2, height - Math.round(22 * wmScale), maxTextWidth);
      }
    }
    return highRes ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.92);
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

  private fabricMaps(kind: FabricKind, channel = 0): { normal: Three; roughness: Three } {
    const { THREE } = this.kit!;
    const cacheKey = `${kind}:${channel}`;
    let maps = this.fabricTextures.get(cacheKey);
    if (!maps) {
      let canvases = this.fabricCanvases.get(kind);
      if (!canvases) {
        canvases = createFabricMaps(kind);
        this.fabricCanvases.set(kind, canvases);
      }
      const toTexture = (canvas: HTMLCanvasElement) => {
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.setScalar(1 / FABRIC_TILE[kind]);
        texture.channel = channel;
        texture.anisotropy = 8;
        return texture;
      };
      maps = { normal: toTexture(canvases.normal), roughness: toTexture(canvases.roughness) };
      this.fabricTextures.set(cacheKey, maps);
    }
    return maps;
  }

  private attachPrintShader(material: Three, printable: boolean, applyClothShade: boolean): Three {
    const count = () => (printable ? this.prints.length : 0);
    material.customProgramCacheKey = () => `itsme-cloth-${count()}-${applyClothShade ? 1 : 0}`;
    material.onBeforeCompile = (shader: Three) => {
      if (printable) Object.assign(shader.uniforms, this.printUniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${SHADER_VERTEX_HEAD}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${SHADER_VERTEX_BODY}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#define PRINT_COUNT ${count()}\n#include <common>${SHADER_FRAGMENT_HEAD}`)
        .replace('#include <color_fragment>', `#include <color_fragment>${shaderInk(count(), applyClothShade)}`);
    };
    return material;
  }

  private createFabricMaterial(kind: FabricKind, printable: boolean): Three {
    const { THREE } = this.kit!;
    const maps = this.fabricMaps(kind, 0);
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
    return this.attachPrintShader(material, printable, true);
  }

  private createCustomFabricMaterial(
    kind: FabricKind,
    printable: boolean,
    customMat: CustomMaterialData,
    colorMode: CustomGlbColorMode,
  ): Three {
    const { THREE } = this.kit!;
    const fallbackMaps = this.fabricMaps(kind, customMat.clothUvChannel);
    const keepFile = colorMode === 'keep-file';
    const depth = kind === 'rib' ? 0.8 : 0.34;

    const params: Record<string, any> = {
      side: THREE.DoubleSide,
      normalMap: customMat.normalMap || fallbackMaps.normal,
      normalScale: customMat.normalMap
        ? new THREE.Vector2(customMat.normalScale[0], customMat.normalScale[1])
        : new THREE.Vector2(keepFile ? 0.16 : depth, keepFile ? 0.16 : depth),
      roughnessMap: customMat.roughnessMap || fallbackMaps.roughness,
      roughness: keepFile
        ? customMat.roughness
        : customMat.roughnessMap
          ? Math.max(0.85, customMat.roughness)
          : 1,
      metalness: keepFile ? customMat.metalness : 0,
      specularIntensity: 0.3,
      sheen: keepFile ? (customMat.metalness > 0.3 ? 0 : 0.45) : 1,
      sheenRoughness: 0.8,
      alphaTest: customMat.alphaTest,
      transparent: customMat.transparent,
      opacity: customMat.opacity,
    };

    if (customMat.aoMap) {
      params.aoMap = customMat.aoMap;
      params.aoMapIntensity = customMat.aoMapIntensity;
    }

    if (keepFile) {
      params.color = new THREE.Color().setRGB(...customMat.baseColor);
      if (customMat.map) params.map = customMat.map;
      if (customMat.metalnessMap) params.metalnessMap = customMat.metalnessMap;
      if (customMat.hasVertexColor) params.vertexColors = true;
    } else if (customMat.recolorMap) {
      params.map = customMat.recolorMap;
    }

    const material = new THREE.MeshPhysicalMaterial(params);
    material.userData.keepFileColor = keepFile;
    if (keepFile) material.userData.baseColor = new THREE.Color().setRGB(...customMat.baseColor);
    return this.attachPrintShader(material, printable, !keepFile);
  }

  private async buildGarment(): Promise<void> {
    const shape = this.preset?.shapeType || 'oversize-tee';
    const info = GARMENT_MODELS[shape] || GARMENT_MODELS['oversize-tee'];
    const customUrl = this.preset?.customGlbUrl?.trim();
    const colorMode: CustomGlbColorMode = this.preset?.customGlbColorMode === 'keep-file' ? 'keep-file' : 'recolor';
    const key = customUrl ? `${customUrl}::${shape}::${colorMode}` : info.url;
    const version = ++this.buildVersion;
    if (key === this.garmentKey) return;

    const loadBuiltin = (url: string, layout: GarmentLayout): Promise<Garment> => {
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

    const loadCustom = (url: string): Promise<Garment> => {
      const cacheKey = `${url}::${shape}`;
      let garment = this.garments.get(cacheKey);
      if (!garment) {
        const { THREE, parseGltf } = this.kit!;
        garment = fetchCustomGlb(url).then(async ({ buffer, header }) => {
          const basePath = url.startsWith('blob:') ? '' : url.slice(0, url.lastIndexOf('/') + 1);
          const gltf = await parseGltf(buffer, basePath, header.usesDraco);
          const parsed = readGarment(THREE, gltf.scene, null, info.fabric, info, header);
          if (this.disposed) {
            for (const tex of parsed.ownedTextures) tex.dispose();
          } else {
            for (const tex of parsed.ownedTextures) this.ownedTextures.add(tex);
          }
          return parsed;
        });
        garment.catch(() => this.garments.delete(cacheKey));
        this.garments.set(cacheKey, garment);
      }
      return garment;
    };

    let garment: Garment;
    let fallbackUsed = false;
    let customErr: CustomGlbError | undefined;
    if (customUrl) {
      try {
        garment = await loadCustom(customUrl);
      } catch (rawErr) {
        customErr =
          rawErr instanceof CustomGlbError
            ? rawErr
            : new CustomGlbError(
                'corrupt-glb',
                'Không mở được file 3D riêng này. Hãy kiểm tra lại link hoặc file .glb.',
                'Could not open this custom 3D file. Please check the .glb link or file.',
              );
        if (this.options.strictCustomGlb) {
          if (!this.disposed && version === this.buildVersion) {
            this.options.onCustomGlbStatus?.({ url: customUrl, ok: false, fallbackUsed: false, error: customErr });
          }
          throw customErr;
        }
        console.warn('[garment-3d] custom model failed, using the built-in one:', customErr.messageVi, rawErr);
        fallbackUsed = true;
        garment = await loadBuiltin(info.url, info);
      }
    } else {
      garment = await loadBuiltin(info.url, info);
    }
    if (this.disposed || version !== this.buildVersion) return;

    if (customUrl) {
      this.options.onCustomGlbStatus?.(
        fallbackUsed
          ? { url: customUrl, ok: false, fallbackUsed: true, error: customErr }
          : { url: customUrl, ok: true, fallbackUsed: false, inspection: garment.inspection },
      );
    }

    const old = this.garment;
    this.clearGarment();
    this.garment = garment;
    this.garmentKey = key;
    const { THREE } = this.kit!;
    this.group = new THREE.Group();
    for (const { kind, geometry, customMat } of garment.parts) {
      const fabric: FabricKind = kind === 'body' ? garment.layout.fabric : 'rib';
      const material =
        garment.isCustom && customMat
          ? this.createCustomFabricMaterial(fabric, kind !== 'trim', customMat, colorMode)
          : this.createFabricMaterial(fabric, kind !== 'trim');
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
    if (old && old !== garment) {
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
      if (material.userData.keepFileColor) {
        if (material.userData.baseColor) material.color.copy(material.userData.baseColor);
        material.sheenColor.setRGB(0.09, 0.09, 0.09);
        continue;
      }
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
    if (!hit?.face?.normal) return null;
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
    const { pos, normal, outside, layout, isCustom } = this.garment!;
    const { point, facing } = layer;
    const radius = clamp(layer.width * 0.35, 0.02, 0.09);
    const limit = (radius * 2) ** 2;
    let sum: Vec3 = [facing[0] * 0.01, facing[1] * 0.01, facing[2] * 0.01];
    let matches = 0;
    for (let i = 0; i < pos.length; i += 3) {
      if (!outside[i / 3]) continue;
      const d2 = (pos[i] - point[0]) ** 2 + (pos[i + 1] - point[1]) ** 2 + (pos[i + 2] - point[2]) ** 2;
      if (d2 > limit) continue;
      const n: Vec3 = [normal[i], normal[i + 1], normal[i + 2]];
      if (dot(n, facing) > 0.1) {
        sum = plus(sum, n, Math.exp(-d2 / radius ** 2));
        matches++;
      }
    }
    // Rough scanned/custom meshes may hit a steep wrinkle triangle; fall back to wider neighborhood averaging.
    if (isCustom && matches === 0) {
      for (let i = 0; i < pos.length; i += 3) {
        if (!outside[i / 3]) continue;
        const d2 = (pos[i] - point[0]) ** 2 + (pos[i + 1] - point[1]) ** 2 + (pos[i + 2] - point[2]) ** 2;
        if (d2 > limit) continue;
        const n: Vec3 = [normal[i], normal[i + 1], normal[i + 2]];
        if (dot(n, facing) > -0.25) sum = plus(sum, n, Math.exp(-d2 / radius ** 2));
      }
    }
    layer.normal = unit(sum);
    layer.area = areaAt(layout, point, layer.normal);

    // Upright on the body (and everywhere on pants), along the arm on a shirt sleeve
    let up: Vec3 = [0, 1, 0];
    if (!layout.isPants && (layer.area === 'left-sleeve' || layer.area === 'right-sleeve')) {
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
    const onBody = (x: number, y: number, side = back ? -1 : 1) => {
      const direct = this.hitCloth([x, y, side], [0, 0, -side]);
      if (direct || (!this.garment!.isCustom && !layout.isPants)) return direct;
      // Custom .glb files or pants gaps may need nearby raycast offsets.
      for (const [dx, dy] of [
        [0, -0.04],
        [0, 0.04],
        [0.035, 0],
        [-0.035, 0],
        [0, -0.08],
        [0.06, -0.04],
        [-0.06, -0.04],
      ]) {
        const nearby = this.hitCloth([x + dx, y + dy, side], [0, 0, -side]);
        if (nearby) return nearby;
      }
      return null;
    };

    if (layout.isPants) {
      const legX = layout.legX || 0.12;
      const ps = layout.pantsSpots || {
        thighY: height * 0.52,
        midLegY: height * 0.39,
        lowerLegY: height * 0.21,
        backPocketY: height * 0.78,
      };
      const isShort = Boolean(ps.shortLeg);
      if (layer.area === 'left-sleeve' || layer.area === 'right-sleeve') {
        const side = layer.area === 'left-sleeve' ? 1 : -1;
        if (spot === 'sleeve-top') {
          fit(0.1, isShort ? 0.12 : 0.16);
          hit = this.hitCloth([side * 0.7, ps.thighY, 0], [-side, 0, 0]);
        } else if (spot === 'sleeve-cuff') {
          fit(0.09, 0.15);
          hit = this.hitCloth([side * 0.7, ps.lowerLegY, 0], [-side, 0, 0]);
        } else {
          fit(0.1, isShort ? 0.14 : 0.34);
          hit = this.hitCloth([side * 0.7, ps.midLegY, 0], [-side, 0, 0]);
        }
      } else if (back) {
        if (spot === 'nape') {
          fit(0.11, 0.11);
          hit = onBody(legX * 0.88, ps.backPocketY, -1);
        } else if (spot === 'full-back') {
          fit(chestWidth, isShort ? 0.15 : 0.26);
          hit = onBody(legX, ps.thighY, -1);
        } else {
          fit(0.11, 0.11);
          hit = onBody(-legX * 0.88, ps.backPocketY, -1);
        }
      } else {
        if (spot === 'left-chest') {
          fit(0.095, 0.095);
          hit = onBody(legX, ps.thighY + (isShort ? 0.03 : 0.04), 1);
        } else if (spot === 'right-chest') {
          fit(0.12, isShort ? 0.13 : 0.2);
          hit = onBody(-legX, ps.thighY, 1);
        } else if (spot === 'belly') {
          fit(0.11, isShort ? 0.11 : 0.18);
          hit = onBody(legX, ps.lowerLegY, 1);
        } else if (spot === 'full-front') {
          fit(chestWidth * 1.05, isShort ? 0.17 : 0.42);
          hit = onBody(legX, ps.midLegY, 1);
        } else {
          fit(chestWidth, isShort ? 0.14 : 0.22);
          hit = onBody(legX, ps.thighY, 1);
        }
      }
      if (!hit) return;
      Object.assign(layer, hit);
      this.settle(layer);
      return;
    }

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
    const switchingPants = Boolean(old?.layout.isPants) !== Boolean(this.garment?.layout.isPants);
    if (layer.spot || !old || switchingPants) {
      const spot = !switchingPants && layer.spot && this.hasSpot(layer.spot) ? layer.spot : DEFAULT_SPOT[layer.area];
      const { width } = layer;
      this.moveToSpot(layer, spot);
      if (old && !switchingPants && layer.spot === spot) layer.width = Math.min(width, layer.width * 1.4);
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
      // Far enough around the body, but not down to the cloth behind it (legs are narrower than chests)
      const reach = this.garment?.layout.isPants
        ? 0.082
        : layer.area.endsWith('sleeve')
          ? 0.09
          : layer.area === 'hood'
            ? 0.12
            : 0.17;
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
