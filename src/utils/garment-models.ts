/**
 * The 6 blank garments of the 3D studio: model file, author, and where things are on each garment.
 * The .glb files are in meters, hem at y = 0, front facing +Z, the wearer's left sleeve at +X. Their materials are named
 * body, rib (collar, cuffs, hem band) and trim (cords, buttons). COLOR_0 holds the baked shadow (red) and the distance to a
 * stitched edge (blue, 0..1 = 0..5 cm).
 */
import hoodieUrl from '../assets/garments/hoodie.glb?url';
import longSleeveUrl from '../assets/garments/long-sleeve.glb?url';
import oversizeUrl from '../assets/garments/oversize-tee.glb?url';
import poloUrl from '../assets/garments/polo.glb?url';
import regularUrl from '../assets/garments/regular-tee.glb?url';
import sweaterUrl from '../assets/garments/sweater.glb?url';
import type { BlankShapeType, PrintZoneId } from '../config/site';

export type FabricKind = 'jersey' | 'pique' | 'fleece' | 'rib';
/** The hood is printable too. In the settings of /admin it belongs to the back. */
export type GarmentArea = PrintZoneId | 'hood';

export interface GarmentLayout {
  fabric: FabricKind;
  /** Edge between body and sleeve as [height, distance from the middle], top to bottom */
  seam: [number, number][];
  /** Upper edge of the usual chest print */
  chestTop: number;
  /** Largest usual chest print: width, height */
  chest: [number, number];
  /** Upper edge of the usual back print */
  backTop: number;
  /** Middle of a print on the belly, or on the pocket of the hoodie */
  bellyY: number;
  /** Everything above this height is the hood */
  hoodFrom?: number;
  longSleeves?: boolean;
}

export interface GarmentModelInfo extends GarmentLayout {
  url: string;
  /** The licenses (CC BY 4.0) ask for this credit next to the model. */
  credit: { title: string; author: string; link: string };
}

export const GARMENT_MODELS: Record<BlankShapeType, GarmentModelInfo> = {
  'oversize-tee': {
    url: oversizeUrl,
    credit: {
      title: 'TShirt',
      author: 'friendswithkyle',
      link: 'https://sketchfab.com/3d-models/tshirt-295368d37851432a90488739d34cd076',
    },
    fabric: 'jersey',
    seam: [[0.6, 0.25], [0.35, 0.245], [0, 0.25]],
    chestTop: 0.57,
    chest: [0.32, 0.38],
    backTop: 0.6,
    bellyY: 0.15,
  },
  'regular-tee': {
    url: regularUrl,
    credit: {
      title: 'Tshirt',
      author: 'Tabbuso',
      link: 'https://sketchfab.com/3d-models/tshirt-5a21282b2e454d1696547148f617d3d0',
    },
    fabric: 'jersey',
    seam: [[0.62, 0.21], [0.37, 0.2], [0, 0.21]],
    chestTop: 0.59,
    chest: [0.27, 0.36],
    backTop: 0.61,
    bellyY: 0.15,
  },
  'long-sleeve': {
    url: longSleeveUrl,
    credit: {
      title: 'T-shirt - Lengan Panjang',
      author: 'Ikal.Ichwan',
      link: 'https://sketchfab.com/3d-models/none-86d4292baa6c489ab5fab374bf803106',
    },
    fabric: 'jersey',
    seam: [[0.62, 0.19], [0.4, 0.19], [0, 0.195]],
    chestTop: 0.57,
    chest: [0.26, 0.36],
    backTop: 0.6,
    bellyY: 0.15,
    longSleeves: true,
  },
  polo: {
    url: poloUrl,
    credit: {
      title: 'T-shirt Polo Lengan Pendek (Model 2)',
      author: 'Ikal.Ichwan',
      link: 'https://sketchfab.com/3d-models/t-shirt-polo-lengan-pendek-model-2-0ca5cefbaecd4ece83e8b2fe9d011225',
    },
    fabric: 'pique',
    seam: [[0.64, 0.185], [0.41, 0.19], [0, 0.195]],
    chestTop: 0.51, // below the buttons
    chest: [0.25, 0.32],
    backTop: 0.59,
    bellyY: 0.14,
  },
  hoodie: {
    url: hoodieUrl,
    credit: {
      title: 'Hoodie',
      author: 'Virtual Pandora',
      link: 'https://sketchfab.com/3d-models/hoodie-97611a53e3b846f69e0655b210f72b2f',
    },
    fabric: 'fleece',
    seam: [[0.6, 0.2], [0.4, 0.178], [0.25, 0.185], [0.1, 0.196], [0, 0.197]],
    chestTop: 0.52,
    chest: [0.24, 0.24], // between the cords and the pocket
    backTop: 0.56,
    bellyY: 0.15,
    hoodFrom: 0.665,
    longSleeves: true,
  },
  sweater: {
    url: sweaterUrl,
    credit: {
      title: 'Dragon Sweatshirt',
      author: 'M8LEY',
      link: 'https://sketchfab.com/3d-models/dragon-sweatshirt-6bca774d49b4428c9128d2eafd8407b6',
    },
    fabric: 'fleece',
    seam: [[0.61, 0.188], [0.39, 0.188], [0, 0.195]],
    chestTop: 0.55,
    chest: [0.26, 0.34],
    backTop: 0.58,
    bellyY: 0.16,
    longSleeves: true,
  },
};

/** A shop-supplied .glb: proportions of an average shirt with this height and body width */
export function guessLayout(height: number, halfWidth: number, fabric: FabricKind): GarmentLayout {
  const x = halfWidth * 0.62;
  return {
    fabric,
    seam: [[height * 0.87, x], [height * 0.55, x], [0, x]],
    chestTop: height * 0.8,
    chest: [x * 1.35, height * 0.5],
    backTop: height * 0.83,
    bellyY: height * 0.2,
  };
}
