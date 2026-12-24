/**
 * The 32 blank garments of the 3D studio: model file, author, and where things are on each garment.
 * The .glb files are in meters, hem at y = 0, front facing +Z, the wearer's left sleeve at +X. Their materials are named
 * body, rib (collar, cuffs, hem band) and trim (cords, buttons, zippers). COLOR_0 holds the baked shadow (red) and the
 * distance to a stitched edge (blue, 0..1 = 0..5 cm).
 */
import hoodieUrl from '../assets/garments/hoodie.glb?url';
import longSleeveUrl from '../assets/garments/long-sleeve.glb?url';
import oversizeUrl from '../assets/garments/oversize-tee.glb?url';
import poloUrl from '../assets/garments/polo.glb?url';
import regularUrl from '../assets/garments/regular-tee.glb?url';
import sweaterUrl from '../assets/garments/sweater.glb?url';

import athleticTeeUrl from '../assets/garments/athletic-tee.glb?url';
import baseballJerseyUrl from '../assets/garments/baseball-jersey.glb?url';
import bomberJacketUrl from '../assets/garments/bomber-jacket.glb?url';
import boxyTeeUrl from '../assets/garments/boxy-tee.glb?url';
import crewneckRelaxedUrl from '../assets/garments/crewneck-relaxed.glb?url';
import cropTopUrl from '../assets/garments/crop-top.glb?url';
import denimJacketUrl from '../assets/garments/denim-jacket.glb?url';
import halfZipUrl from '../assets/garments/half-zip.glb?url';
import heavyHoodieUrl from '../assets/garments/heavy-hoodie.glb?url';
import hoodUpHoodieUrl from '../assets/garments/hood-up-hoodie.glb?url';
import midiDressUrl from '../assets/garments/midi-dress.glb?url';
import mockNeckUrl from '../assets/garments/mock-neck.glb?url';
import pocketTankUrl from '../assets/garments/pocket-tank.glb?url';
import poloLongUrl from '../assets/garments/polo-long.glb?url';
import poloProUrl from '../assets/garments/polo-pro.glb?url';
import raglanTeeUrl from '../assets/garments/raglan-tee.glb?url';
import relaxedTeeUrl from '../assets/garments/relaxed-tee.glb?url';
import shirtLongUrl from '../assets/garments/shirt-long.glb?url';
import shirtShortUrl from '../assets/garments/shirt-short.glb?url';
import slimTeeUrl from '../assets/garments/slim-tee.glb?url';
import streetHoodieUrl from '../assets/garments/street-hoodie.glb?url';
import sweaterVestUrl from '../assets/garments/sweater-vest.glb?url';
import tankTopUrl from '../assets/garments/tank-top.glb?url';
import toteBagUrl from '../assets/garments/tote-bag.glb?url';
import varsityJacketUrl from '../assets/garments/varsity-jacket.glb?url';
import womanSweaterUrl from '../assets/garments/woman-sweater.glb?url';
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
  /** Creative Commons licenses ask for this credit next to the model. */
  credit: { title: string; author: string; link: string; license?: string; licenseUrl?: string };
}

export const GARMENT_MODELS: Record<BlankShapeType, GarmentModelInfo> = {
  // ==================== Original 6 built-in garments (unchanged) ====================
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

  // ==================== Extended 3D garment library ====================
  'boxy-tee': {
    url: boxyTeeUrl,
    credit: {
      title: 'RalphTShirt',
      author: 'friendswithkyle',
      link: 'https://sketchfab.com/3d-models/ralphtshirt-2eef013f7a1a470dba931020bf46e41f',
    },
    fabric: 'jersey',
    seam: [[0.62, 0.24], [0.38, 0.235], [0, 0.24]],
    chestTop: 0.59,
    chest: [0.31, 0.38],
    backTop: 0.62,
    bellyY: 0.16,
  },
  'athletic-tee': {
    url: athleticTeeUrl,
    credit: {
      title: "Realistic 3D model of Men's T-Shirt",
      author: 'Shift4cube',
      link: 'https://sketchfab.com/3d-models/realistic-3d-model-of-mens-t-shirt-875f77cefe7246c8951e2a46f4201066',
    },
    fabric: 'jersey',
    seam: [[0.62, 0.19], [0.4, 0.175], [0, 0.185]],
    chestTop: 0.59,
    chest: [0.25, 0.36],
    backTop: 0.62,
    bellyY: 0.16,
  },
  'relaxed-tee': {
    url: relaxedTeeUrl,
    credit: {
      title: 't-shirt with stripes 4k textures',
      author: 'Rouker',
      link: 'https://sketchfab.com/3d-models/t-shirt-with-stripes-4k-textures-644f965d96904b109aa441609fcdc1c6',
    },
    fabric: 'jersey',
    seam: [[0.62, 0.21], [0.4, 0.205], [0, 0.215]],
    chestTop: 0.59,
    chest: [0.27, 0.36],
    backTop: 0.62,
    bellyY: 0.16,
  },
  'slim-tee': {
    url: slimTeeUrl,
    credit: {
      title: 'TShirt Basic Marvelous',
      author: 'NairoDraw',
      link: 'https://sketchfab.com/3d-models/tshirt-basic-marvelous-61ac2653467c4ac688a4a05af7844a55',
    },
    fabric: 'jersey',
    seam: [[0.61, 0.195], [0.39, 0.185], [0, 0.195]],
    chestTop: 0.58,
    chest: [0.25, 0.35],
    backTop: 0.61,
    bellyY: 0.16,
  },
  'raglan-tee': {
    url: raglanTeeUrl,
    credit: {
      title: 'T-shirt Lengan Pendek (Model 2)',
      author: 'Ikal.Ichwan',
      link: 'https://sketchfab.com/3d-models/t-shirt-lengan-pendek-model-2-bb9737f44ab042a6aff8f974f7b44947',
    },
    fabric: 'jersey',
    seam: [[0.61, 0.21], [0.39, 0.205], [0, 0.2]],
    chestTop: 0.59,
    chest: [0.26, 0.35],
    backTop: 0.61,
    bellyY: 0.16,
  },
  'tank-top': {
    url: tankTopUrl,
    credit: {
      title: 'Tank Top',
      author: 'Shift4cube',
      link: 'https://sketchfab.com/3d-models/tank-top-d6b2561de39f423f9c7a2e7944485beb',
    },
    fabric: 'jersey',
    seam: [[0.6, 0.22], [0.36, 0.22], [0, 0.22]],
    chestTop: 0.52,
    chest: [0.24, 0.34],
    backTop: 0.56,
    bellyY: 0.15,
  },
  'pocket-tank': {
    url: pocketTankUrl,
    credit: {
      title: 'nycfashion Sleeveless Shirt',
      author: 'mweisburgh',
      link: 'https://sketchfab.com/3d-models/nycfashion-sleeveless-shirt-7f3c463c314848e0a01bc4a77b664f49',
    },
    fabric: 'jersey',
    seam: [[0.6, 0.21], [0.36, 0.21], [0, 0.21]],
    chestTop: 0.5,
    chest: [0.23, 0.32],
    backTop: 0.58,
    bellyY: 0.15,
  },
  'midi-dress': {
    url: midiDressUrl,
    credit: {
      title: 'Marvelous Designer 11 | Midi Dress',
      author: 'Shift4cube',
      link: 'https://sketchfab.com/3d-models/marvelous-designer-11-midi-dress-clo3d-e8c089a085884d2aa4cdf2a567f4e206',
    },
    fabric: 'jersey',
    seam: [[1.08, 0.27], [0.68, 0.27], [0, 0.27]],
    chestTop: 1.0,
    chest: [0.22, 0.3],
    backTop: 1.04,
    bellyY: 0.62,
  },
  'baseball-jersey': {
    url: baseballJerseyUrl,
    credit: {
      title: 'Jersey Baseball',
      author: 'Tommy',
      link: 'https://sketchfab.com/3d-models/jersey-baseball-5a0e3420c7b74f0a9ad80e6e9625d460',
    },
    fabric: 'pique',
    seam: [[0.62, 0.195], [0.4, 0.185], [0, 0.195]],
    chestTop: 0.58,
    chest: [0.26, 0.34],
    backTop: 0.62,
    bellyY: 0.18,
  },
  'street-hoodie': {
    url: streetHoodieUrl,
    credit: {
      title: 'Hoodie',
      author: 'Alexander Kurmanin',
      link: 'https://sketchfab.com/3d-models/hoodie-d51e89bfa33646ba8771ddf972dc1af2',
    },
    fabric: 'fleece',
    seam: [[0.64, 0.215], [0.44, 0.195], [0.24, 0.198], [0, 0.202]],
    chestTop: 0.56,
    chest: [0.25, 0.26],
    backTop: 0.58,
    bellyY: 0.16,
    hoodFrom: 0.68,
    longSleeves: true,
  },
  'heavy-hoodie': {
    url: heavyHoodieUrl,
    credit: {
      title: 'Gray Hoodie',
      author: 'macriciox',
      link: 'https://sketchfab.com/3d-models/gray-hoodie-e8915554fc484a0caf11ae021ac11e55',
    },
    fabric: 'fleece',
    seam: [[0.64, 0.22], [0.44, 0.21], [0.22, 0.215], [0, 0.22]],
    chestTop: 0.56,
    chest: [0.26, 0.25],
    backTop: 0.58,
    bellyY: 0.17,
    hoodFrom: 0.68,
    longSleeves: true,
  },
  'hood-up-hoodie': {
    url: hoodUpHoodieUrl,
    credit: {
      title: 'Hoodie v2',
      author: 'Pieter Ferreira',
      link: 'https://sketchfab.com/3d-models/hoodie-v2-ff380035a5924707a12e16fb9f423756',
    },
    fabric: 'fleece',
    seam: [[0.62, 0.19], [0.42, 0.178], [0, 0.182]],
    chestTop: 0.58,
    chest: [0.24, 0.32],
    backTop: 0.6,
    bellyY: 0.16,
    hoodFrom: 0.66,
    longSleeves: true,
  },
  'crewneck-relaxed': {
    url: crewneckRelaxedUrl,
    credit: {
      title: 'sweater',
      author: 'Rouker',
      link: 'https://sketchfab.com/3d-models/sweater-456a99a28554409fadc0a7a14a9e25cd',
    },
    fabric: 'fleece',
    seam: [[0.62, 0.205], [0.4, 0.195], [0.2, 0.2], [0, 0.205]],
    chestTop: 0.59,
    chest: [0.26, 0.35],
    backTop: 0.62,
    bellyY: 0.16,
    longSleeves: true,
  },
  'woman-sweater': {
    url: womanSweaterUrl,
    credit: {
      title: 'sweater woman',
      author: 'Rouker',
      link: 'https://sketchfab.com/3d-models/sweater-woman-abb2916c07214d9d95cd70bd2dafa8fc',
    },
    fabric: 'fleece',
    seam: [[0.58, 0.175], [0.38, 0.168], [0.18, 0.172], [0, 0.175]],
    chestTop: 0.55,
    chest: [0.22, 0.32],
    backTop: 0.58,
    bellyY: 0.15,
    longSleeves: true,
  },
  'crop-top': {
    url: cropTopUrl,
    credit: {
      title: 'Croptop',
      author: 'Jasper',
      link: 'https://sketchfab.com/3d-models/croptop-753e0a4d13e444598ebcf65dae7e10ff',
    },
    fabric: 'fleece',
    seam: [[0.42, 0.22], [0.26, 0.22], [0, 0.215]],
    chestTop: 0.39,
    chest: [0.26, 0.24],
    backTop: 0.41,
    bellyY: 0.12,
    longSleeves: true,
  },
  'sweater-vest': {
    url: sweaterVestUrl,
    credit: {
      title: 'SLEEVELESS SWEATER BY SWEATERS MAKERS',
      author: 'sweatersmakers',
      link: 'https://sketchfab.com/3d-models/sleeveless-sweater-by-sweaters-makers-a0fd1d0b47e14015bf7490dda26605cf',
      license: 'CC BY-NC-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    },
    fabric: 'rib',
    seam: [[0.58, 0.22], [0.35, 0.22], [0, 0.22]],
    chestTop: 0.51,
    chest: [0.24, 0.32],
    backTop: 0.57,
    bellyY: 0.15,
  },
  'half-zip': {
    url: halfZipUrl,
    credit: {
      title: 'Zip Pullover',
      author: 'philliprodriguez',
      link: 'https://sketchfab.com/3d-models/zip-pullover-4a7b2ead63c34ba1a0799907181bfc7e',
    },
    fabric: 'fleece',
    seam: [[0.58, 0.185], [0.38, 0.175], [0, 0.175]],
    chestTop: 0.5,
    chest: [0.23, 0.3],
    backTop: 0.6,
    bellyY: 0.15,
    longSleeves: true,
  },
  'mock-neck': {
    url: mockNeckUrl,
    credit: {
      title: 'Polo',
      author: 'yalman',
      link: 'https://sketchfab.com/3d-models/polo-c145ad80740f4f90aebf1f63d301ac73',
    },
    fabric: 'jersey',
    seam: [[0.58, 0.185], [0.38, 0.175], [0, 0.185]],
    chestTop: 0.57,
    chest: [0.24, 0.26],
    backTop: 0.6,
    bellyY: 0.16,
    longSleeves: true,
  },
  'polo-pro': {
    url: poloProUrl,
    credit: {
      title: 'Mans Polo',
      author: 'mrarrt95',
      link: 'https://sketchfab.com/3d-models/mans-polo-8d8ffad8f85746f39b68f58629a8ce68',
    },
    fabric: 'pique',
    seam: [[0.62, 0.185], [0.4, 0.175], [0, 0.175]],
    chestTop: 0.52,
    chest: [0.23, 0.32],
    backTop: 0.62,
    bellyY: 0.15,
  },
  'polo-long': {
    url: poloLongUrl,
    credit: {
      title: 'T-shirt Polo Lengan Panjang',
      author: 'Ikal.Ichwan',
      link: 'https://sketchfab.com/3d-models/t-shirt-polo-lengan-panjang-a627549afa71416590085ee4f9285563',
    },
    fabric: 'pique',
    seam: [[0.62, 0.2], [0.4, 0.195], [0, 0.198]],
    chestTop: 0.52,
    chest: [0.25, 0.32],
    backTop: 0.62,
    bellyY: 0.15,
    longSleeves: true,
  },
  'varsity-jacket': {
    url: varsityJacketUrl,
    credit: {
      title: 'Varsity Jacket',
      author: 'Sev',
      link: 'https://sketchfab.com/3d-models/varsity-jacket-40ee5970950b48b4a38d657dc671f007',
    },
    fabric: 'fleece',
    seam: [[0.62, 0.2], [0.4, 0.192], [0.2, 0.195], [0, 0.2]],
    chestTop: 0.57,
    chest: [0.26, 0.34],
    backTop: 0.62,
    bellyY: 0.17,
    longSleeves: true,
  },
  'bomber-jacket': {
    url: bomberJacketUrl,
    credit: {
      title: 'Bomber',
      author: 'Virtual Pandora',
      link: 'https://sketchfab.com/3d-models/bomber-4fc3943282854b628712d1cb6255856a',
    },
    fabric: 'fleece',
    seam: [[0.6, 0.205], [0.39, 0.198], [0, 0.205]],
    chestTop: 0.56,
    chest: [0.26, 0.32],
    backTop: 0.6,
    bellyY: 0.16,
    longSleeves: true,
  },
  'denim-jacket': {
    url: denimJacketUrl,
    credit: {
      title: 'Denim Jacket',
      author: 'k_Helferty99',
      link: 'https://sketchfab.com/3d-models/denim-jacket-1f11ec52bd8c4421abc18f45197c198e',
    },
    fabric: 'pique',
    seam: [[0.58, 0.195], [0.38, 0.19], [0, 0.195]],
    chestTop: 0.52,
    chest: [0.24, 0.3],
    backTop: 0.59,
    bellyY: 0.15,
    longSleeves: true,
  },
  'shirt-short': {
    url: shirtShortUrl,
    credit: {
      title: 'Kemeja Lengan Pendek (short sleeve shirt) Batik',
      author: 'Ikal.Ichwan',
      link: 'https://sketchfab.com/3d-models/kemeja-lengan-pendek-short-sleeve-shirt-batik-6ed4c3ba94794e819084aa09a836f015',
    },
    fabric: 'jersey',
    seam: [[0.63, 0.2], [0.41, 0.195], [0, 0.195]],
    chestTop: 0.56,
    chest: [0.25, 0.34],
    backTop: 0.63,
    bellyY: 0.16,
  },
  'shirt-long': {
    url: shirtLongUrl,
    credit: {
      title: 'Male shirt',
      author: 'Virtual Pandora',
      link: 'https://sketchfab.com/3d-models/male-shirt-be31fcbad6314b53abb31974be828dda',
    },
    fabric: 'jersey',
    seam: [[0.64, 0.195], [0.42, 0.19], [0.2, 0.19], [0, 0.195]],
    chestTop: 0.58,
    chest: [0.25, 0.35],
    backTop: 0.65,
    bellyY: 0.16,
    longSleeves: true,
  },
  'tote-bag': {
    url: toteBagUrl,
    credit: {
      title: 'Tote Bag Batik 01',
      author: 'eeelabvisual',
      link: 'https://sketchfab.com/3d-models/tote-bag-batik-01-7245acbcd9404a10ae0e595705805d02',
    },
    fabric: 'pique',
    seam: [[0.58, 0.21], [0.22, 0.21], [0, 0.21]],
    chestTop: 0.29,
    chest: [0.24, 0.22],
    backTop: 0.29,
    bellyY: 0.15,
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
