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
import varsityJacketUrl from '../assets/garments/varsity-jacket.glb?url';
import womanSweaterUrl from '../assets/garments/woman-sweater.glb?url';
import joggerPantsUrl from '../assets/garments/jogger-pants.glb?url';
import cottonShortsUrl from '../assets/garments/cotton-shorts.glb?url';
import widePantsUrl from '../assets/garments/wide-pants.glb?url';
import cargoPantsUrl from '../assets/garments/cargo-pants.glb?url';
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
  /** True for 3D pants / shorts (two legs below crotchY, leg-centered print placement). */
  isPants?: boolean;
  /** Height where the two legs separate (meters) */
  crotchY?: number;
  /** Horizontal distance of each leg centerline from x = 0 (meters) */
  legX?: number;
  /** Preferred Y coordinates for pants print spots (meters) */
  pantsSpots?: {
    thighY: number;
    midLegY: number;
    lowerLegY: number;
    backPocketY: number;
    shortLeg?: boolean;
  };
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
  'jogger-pants': {
    url: joggerPantsUrl,
    credit: {
      title: 'Jogger Sweatpants 3D',
      author: 'ITSME DTG Studio',
      link: 'https://itsme.style',
      license: 'ITSME',
    },
    fabric: 'fleece',
    seam: [[0.99, 0.24], [0.65, 0.24], [0, 0.24]],
    chestTop: 0.62,
    chest: [0.14, 0.24],
    backTop: 0.86,
    bellyY: 0.24,
    longSleeves: true,
    isPants: true,
    crotchY: 0.65,
    legX: 0.113,
    pantsSpots: { thighY: 0.51, midLegY: 0.39, lowerLegY: 0.22, backPocketY: 0.77 },
  },
  'cotton-shorts': {
    url: cottonShortsUrl,
    credit: {
      title: 'Cotton Sweat Shorts 3D',
      author: 'ITSME DTG Studio',
      link: 'https://itsme.style',
      license: 'ITSME',
    },
    fabric: 'fleece',
    seam: [[0.52, 0.26], [0.20, 0.26], [0, 0.26]],
    chestTop: 0.24,
    chest: [0.14, 0.16],
    backTop: 0.39,
    bellyY: 0.10,
    longSleeves: false,
    isPants: true,
    crotchY: 0.196,
    legX: 0.128,
    pantsSpots: { thighY: 0.12, midLegY: 0.11, lowerLegY: 0.08, backPocketY: 0.31, shortLeg: true },
  },
  'wide-pants': {
    url: widePantsUrl,
    credit: {
      title: 'Baggy Wide-Leg Pants 3D',
      author: 'ITSME DTG Studio',
      link: 'https://itsme.style',
      license: 'ITSME',
    },
    fabric: 'jersey',
    seam: [[1.04, 0.26], [0.69, 0.26], [0, 0.26]],
    chestTop: 0.66,
    chest: [0.16, 0.26],
    backTop: 0.90,
    bellyY: 0.24,
    longSleeves: true,
    isPants: true,
    crotchY: 0.69,
    legX: 0.130,
    pantsSpots: { thighY: 0.53, midLegY: 0.40, lowerLegY: 0.20, backPocketY: 0.82 },
  },
  'cargo-pants': {
    url: cargoPantsUrl,
    credit: {
      title: 'Utility Cargo Pants 3D',
      author: 'ITSME DTG Studio',
      link: 'https://itsme.style',
      license: 'ITSME',
    },
    fabric: 'pique',
    seam: [[1.03, 0.26], [0.68, 0.26], [0, 0.26]],
    chestTop: 0.65,
    chest: [0.14, 0.22],
    backTop: 0.89,
    bellyY: 0.22,
    longSleeves: true,
    isPants: true,
    crotchY: 0.68,
    legX: 0.124,
    pantsSpots: { thighY: 0.54, midLegY: 0.37, lowerLegY: 0.20, backPocketY: 0.81 },
  },
};

export const CUSTOM_GLB_MAX_BYTES = 8 * 1024 * 1024;
export const CUSTOM_GLB_RECOMMENDED_BYTES = 3 * 1024 * 1024;
export const CUSTOM_GLB_FETCH_TIMEOUT_MS = 25_000;

export type CustomGlbErrorCode =
  | 'invalid-url'
  | 'drive-link'
  | 'wrong-extension'
  | 'network-or-cors'
  | 'timeout'
  | 'http-error'
  | 'not-glb'
  | 'too-large'
  | 'unsupported-compression'
  | 'external-assets'
  | 'corrupt-glb'
  | 'empty-mesh'
  | 'draco-load-failed';

export class CustomGlbError extends Error {
  readonly code: CustomGlbErrorCode;
  readonly messageVi: string;
  readonly messageEn: string;

  constructor(code: CustomGlbErrorCode, messageVi: string, messageEn: string) {
    super(messageVi);
    this.name = 'CustomGlbError';
    this.code = code;
    this.messageVi = messageVi;
    this.messageEn = messageEn;
  }
}

export interface CustomGlbHeaderInfo {
  bytes: number;
  usesDraco: boolean;
  usesMeshopt: boolean;
  compressionLabelVi: string;
  compressionLabelEn: string;
  meshCount: number;
}

export interface CustomGlbInspection extends CustomGlbHeaderInfo {
  triangleCount: number;
  hasColorMap: boolean;
  hasMaterialColor: boolean;
  hasVertexColor: boolean;
  warningsVi: string[];
  warningsEn: string[];
}

export interface GuessLayoutHint {
  /** Normalized garment vertices in meters (x, y, z triples) */
  positions?: Float32Array;
  /** Reference built-in layout for hood / long-sleeve hints */
  reference?: GarmentLayout;
}

const SUPPORTED_GLTF_EXTENSIONS = new Set([
  'EXT_meshopt_compression',
  'KHR_draco_mesh_compression',
  'KHR_mesh_quantization',
  'KHR_texture_transform',
  'KHR_materials_pbrSpecularGlossiness',
  'KHR_materials_unlit',
  'KHR_materials_ior',
  'KHR_materials_sheen',
  'KHR_materials_specular',
  'KHR_materials_clearcoat',
  'KHR_materials_transmission',
  'KHR_materials_volume',
  'KHR_materials_emissive_strength',
  'KHR_materials_variants',
  'KHR_materials_anisotropy',
  'KHR_materials_iridescence',
  'KHR_materials_dispersion',
  'KHR_lights_punctual',
  'EXT_texture_webp',
  'EXT_materials_bump',
]);

export function formatGlbSizeMb(bytes: number, lang: 'vi' | 'en' = 'vi'): string {
  const mb = (bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 1 : 2);
  return `${lang === 'vi' ? mb.replace('.', ',') : mb} MB`;
}

function tooLargeError(bytes: number): CustomGlbError {
  return new CustomGlbError(
    'too-large',
    `File 3D quá nặng (${formatGlbSizeMb(bytes, 'vi')}, vượt giới hạn 8 MB). Hãy giảm lưới hoặc nén Meshopt/Draco xuống dưới 3 MB rồi thử lại.`,
    `The 3D file is too large (${formatGlbSizeMb(bytes, 'en')}, over the 8 MB limit). Please simplify or compress it under 3 MB.`,
  );
}

/** Fast syntax check before fetching or saving a custom .glb URL. Returns null when valid or empty. */
export function checkCustomGlbUrlSyntax(raw: string, opts?: { allowBlob?: boolean }): CustomGlbError | null {
  const url = String(raw || '').trim();
  if (!url) return null;
  if (opts?.allowBlob && url.startsWith('blob:')) return null;
  if (!/^https:\/\//i.test(url)) {
    return new CustomGlbError(
      'invalid-url',
      'Link file 3D phải bắt đầu bằng https://.',
      'Custom 3D file link must start with https://.',
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return new CustomGlbError(
      'invalid-url',
      'Đường dẫn file 3D không hợp lệ, vui lòng kiểm tra lại.',
      'The 3D file URL is not valid.',
    );
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'drive.google.com' ||
    host === 'docs.google.com' ||
    host.endsWith('.googleusercontent.com') ||
    host === 'googleusercontent.com'
  ) {
    return new CustomGlbError(
      'drive-link',
      'Link Google Drive không tải trực tiếp file 3D .glb lên web được (bị chặn CORS). Hãy đưa file .glb lên Cloudflare R2 rồi dán link https://...glb vào đây.',
      'Google Drive links cannot stream .glb files directly to the browser (CORS blocked). Please host the .glb on Cloudflare R2.',
    );
  }
  const pathLower = parsed.pathname.toLowerCase();
  if (!pathLower.endsWith('.glb')) {
    const extMatch = pathLower.match(/\.([a-z0-9]{1,8})$/);
    const extText = extMatch ? ` (đang là .${extMatch[1]})` : '';
    const extTextEn = extMatch ? ` (found .${extMatch[1]})` : '';
    return new CustomGlbError(
      'wrong-extension',
      `Link file 3D cần có đuôi .glb${extText}. Hãy xuất trọn bộ thành 1 file .glb duy nhất.`,
      `Custom 3D file link must end with .glb${extTextEn}. Export as a single self-contained .glb file.`,
    );
  }
  return null;
}

/** Validates a binary .glb buffer (size, magic header, JSON chunk, compression support, embedded assets). */
export function inspectGlbBuffer(buffer: ArrayBuffer): CustomGlbHeaderInfo {
  const bytes = buffer.byteLength;
  if (bytes > CUSTOM_GLB_MAX_BYTES) throw tooLargeError(bytes);
  if (bytes < 20) {
    throw new CustomGlbError(
      'corrupt-glb',
      'File 3D bị trống hoặc bị hỏng (dung lượng quá nhỏ, không đọc được).',
      'The 3D file is empty or corrupted.',
    );
  }

  const headBytes = new Uint8Array(buffer, 0, Math.min(bytes, 32));
  const headText = new TextDecoder('utf-8', { fatal: false }).decode(headBytes).trimStart();
  if (headText.startsWith('<')) {
    throw new CustomGlbError(
      'not-glb',
      'Link này đang trả về trang web (HTML) thay vì file 3D .glb. Hãy dùng link tải trực tiếp tới file .glb.',
      'This URL returned an HTML page instead of a .glb 3D file.',
    );
  }
  if (headText.startsWith('{')) {
    throw new CustomGlbError(
      'not-glb',
      'Đây là file .gltf dạng chữ, không phải .glb nhị phân. Hãy xuất lại thành 1 file .glb đóng gói trọn bộ.',
      'This is a plain-text .gltf file. Please export as a single binary .glb file.',
    );
  }

  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) {
    throw new CustomGlbError(
      'corrupt-glb',
      'File không phải định dạng 3D .glb hợp lệ hoặc đã bị hỏng.',
      'This file is not a valid .glb 3D file or is corrupted.',
    );
  }
  const version = view.getUint32(4, true);
  if (version !== 2) {
    throw new CustomGlbError(
      'unsupported-compression',
      `File 3D dùng phiên bản glTF ${version} cũ chưa hỗ trợ. Hãy xuất lại định dạng glTF 2.0 (.glb).`,
      `glTF version ${version} is not supported. Please export as glTF 2.0 (.glb).`,
    );
  }
  const declaredLen = view.getUint32(8, true);
  const chunkLen = view.getUint32(12, true);
  const chunkType = view.getUint32(16, true);
  if (declaredLen > bytes || chunkType !== 0x4e4f534a || 20 + chunkLen > bytes) {
    throw new CustomGlbError(
      'corrupt-glb',
      'File 3D .glb bị cắt dở hoặc hỏng cấu trúc bên trong.',
      'The .glb file is truncated or has a corrupted header.',
    );
  }

  let json: any;
  try {
    const jsonText = new TextDecoder('utf-8').decode(new Uint8Array(buffer, 20, chunkLen));
    json = JSON.parse(jsonText);
  } catch {
    throw new CustomGlbError(
      'corrupt-glb',
      'Không đọc được dữ liệu mô tả bên trong file .glb (file bị hỏng).',
      'Could not parse the JSON chunk inside this .glb file.',
    );
  }

  const required: string[] = Array.isArray(json?.extensionsRequired) ? json.extensionsRequired.map(String) : [];
  const used: string[] = Array.isArray(json?.extensionsUsed) ? json.extensionsUsed.map(String) : [];

  const unsupported = required.filter((ext) => !SUPPORTED_GLTF_EXTENSIONS.has(ext));
  if (unsupported.length) {
    if (unsupported.includes('KHR_texture_basisu')) {
      throw new CustomGlbError(
        'unsupported-compression',
        'File 3D đang nén ảnh vải kiểu KTX2 (KHR_texture_basisu) chưa hỗ trợ. Hãy xuất lại .glb dùng ảnh PNG, JPG hoặc WebP (có thể nén lưới Meshopt hoặc Draco).',
        'This .glb uses unsupported KTX2 texture compression (KHR_texture_basisu). Re-export with PNG, JPG or WebP textures.',
      );
    }
    throw new CustomGlbError(
      'unsupported-compression',
      `File 3D dùng kiểu nén / mở rộng chưa hỗ trợ (${unsupported.join(', ')}). Hãy xuất lại .glb chuẩn (không nén, Meshopt hoặc Draco; ảnh PNG/JPG/WebP).`,
      `Unsupported .glb compression or extension (${unsupported.join(', ')}). Re-export using Meshopt, Draco, or uncompressed glTF 2.0.`,
    );
  }

  const checkExternalUri = (items: unknown): string => {
    if (!Array.isArray(items)) return '';
    for (const item of items) {
      const uri = typeof item?.uri === 'string' ? item.uri.trim() : '';
      if (uri && !uri.startsWith('data:') && !/^https:\/\//i.test(uri)) return uri;
    }
    return '';
  };
  const externalUri = checkExternalUri(json?.buffers) || checkExternalUri(json?.images);
  if (externalUri) {
    throw new CustomGlbError(
      'external-assets',
      `File .glb còn tham chiếu file rời bên ngoài (${externalUri}). Hãy xuất dạng gộp toàn bộ ảnh và lưới vào 1 file .glb duy nhất.`,
      `This .glb references an external file (${externalUri}). Export as a single self-contained .glb file.`,
    );
  }

  const meshCount = Array.isArray(json?.meshes) ? json.meshes.length : 0;
  if (!meshCount) {
    throw new CustomGlbError(
      'empty-mesh',
      'File 3D không chứa bề mặt áo nào (mesh trống).',
      'This 3D file contains no garment mesh.',
    );
  }

  const usesDraco = required.includes('KHR_draco_mesh_compression') || used.includes('KHR_draco_mesh_compression');
  const usesMeshopt = required.includes('EXT_meshopt_compression') || used.includes('EXT_meshopt_compression');
  const compressionLabelVi =
    usesMeshopt && usesDraco
      ? 'Nén Meshopt + Draco'
      : usesMeshopt
        ? 'Nén Meshopt'
        : usesDraco
          ? 'Nén Draco'
          : 'Không nén';
  const compressionLabelEn =
    usesMeshopt && usesDraco
      ? 'Meshopt + Draco'
      : usesMeshopt
        ? 'Meshopt'
        : usesDraco
          ? 'Draco'
          : 'Uncompressed';

  return { bytes, usesDraco, usesMeshopt, compressionLabelVi, compressionLabelEn, meshCount };
}

/** Downloads and validates a custom .glb with a strict 8 MB streaming ceiling and clear bilingual errors. */
export async function fetchCustomGlb(url: string): Promise<{ buffer: ArrayBuffer; header: CustomGlbHeaderInfo }> {
  const cleanUrl = String(url || '').trim();
  const syntaxErr = checkCustomGlbUrlSyntax(cleanUrl, { allowBlob: true });
  if (syntaxErr) throw syntaxErr;

  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), CUSTOM_GLB_FETCH_TIMEOUT_MS);
  let abortedForSize = false;
  let observedBytes = 0;

  try {
    let res: Response;
    try {
      res = await fetch(cleanUrl, { mode: 'cors', signal: controller.signal });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new CustomGlbError(
          'timeout',
          'Tải file 3D quá lâu (quá 25 giây). Hãy kiểm tra mạng hoặc nén file nhẹ dưới 3 MB.',
          'Loading the 3D file timed out (over 25s). Check the link or compress under 3 MB.',
        );
      }
      throw new CustomGlbError(
        'network-or-cors',
        'Không tải được file 3D (sai link, mất mạng, hoặc nơi lưu file đang chặn CORS — nên đặt file trên Cloudflare R2).',
        'Could not download the 3D file (network error or CORS blocked — host on Cloudflare R2).',
      );
    }

    if (!res.ok) {
      throw new CustomGlbError(
        'http-error',
        `Không mở được link file 3D (mã lỗi ${res.status}). Hãy kiểm tra file đã công khai và đúng đường dẫn chưa.`,
        `Could not open the 3D file URL (HTTP ${res.status}).`,
      );
    }

    const contentType = res.headers.get('content-type') || '';
    if (/text\/html|application\/xhtml/i.test(contentType)) {
      controller.abort();
      throw new CustomGlbError(
        'not-glb',
        'Link này trả về trang web (HTML), không phải file 3D .glb.',
        'This URL returned an HTML page instead of a .glb file.',
      );
    }

    const declaredHeaderLen = Number(res.headers.get('content-length') || 0);
    if (Number.isFinite(declaredHeaderLen) && declaredHeaderLen > CUSTOM_GLB_MAX_BYTES) {
      controller.abort();
      throw tooLargeError(declaredHeaderLen);
    }

    let buffer: ArrayBuffer;
    if (res.body?.getReader) {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        total += value.byteLength;
        observedBytes = total;
        if (total > CUSTOM_GLB_MAX_BYTES) {
          abortedForSize = true;
          controller.abort();
          try {
            await reader.cancel();
          } catch {}
          throw tooLargeError(total);
        }
        chunks.push(value);
      }
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      buffer = merged.buffer;
    } else {
      buffer = await res.arrayBuffer();
      if (buffer.byteLength > CUSTOM_GLB_MAX_BYTES) throw tooLargeError(buffer.byteLength);
    }

    const header = inspectGlbBuffer(buffer);
    return { buffer, header };
  } catch (err: any) {
    if (err instanceof CustomGlbError) throw err;
    if (abortedForSize) throw tooLargeError(observedBytes);
    if (err?.name === 'AbortError') {
      throw new CustomGlbError(
        'timeout',
        'Tải file 3D quá lâu (quá 25 giây). Hãy kiểm tra mạng hoặc nén file nhẹ dưới 3 MB.',
        'Loading the 3D file timed out (over 25s).',
      );
    }
    throw new CustomGlbError(
      'network-or-cors',
      'Không tải được file 3D. Kiểm tra đường dẫn và quyền truy cập công khai của file .glb.',
      'Could not load the custom 3D file.',
    );
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/** A shop-supplied .glb: estimates torso seam & print bounds from actual vertices when available (resilient to rough scans or hangers). */
export function guessLayout(
  height: number,
  halfWidth: number,
  fabric: FabricKind,
  hint?: GuessLayoutHint,
): GarmentLayout {
  const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
  const scaleRef = Math.max(0.4, height / 0.72);
  let effectiveTop = height;
  let torsoHalfX = clamp(halfWidth * 0.62, 0.14 * scaleRef, 0.3 * scaleRef);
  let detectedLongSleeves = false;

  const pos = hint?.positions;
  if (pos && pos.length >= 9) {
    const count = pos.length / 3;
    const bands = 24;
    const bandCounts = new Int32Array(bands);
    const bandMinX = new Float32Array(bands).fill(Infinity);
    const bandMaxX = new Float32Array(bands).fill(-Infinity);

    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i];
      const y = pos[i + 1];
      const b = clamp(Math.floor((y / Math.max(height, 1e-4)) * bands), 0, bands - 1);
      bandCounts[b]++;
      if (x < bandMinX[b]) bandMinX[b] = x;
      if (x > bandMaxX[b]) bandMaxX[b] = x;
    }

    const midSpans: number[] = [];
    for (let b = 4; b <= 18; b++) {
      if (bandCounts[b] > 0 && bandMaxX[b] > bandMinX[b]) midSpans.push(bandMaxX[b] - bandMinX[b]);
    }
    midSpans.sort((a, b) => a - b);
    const medianSpan = midSpans.length ? midSpans[Math.floor(midSpans.length / 2)] : halfWidth * 1.4;

    // Trim narrow top artifacts (e.g. a hanger hook) from print-height estimation
    let topBand = bands - 1;
    while (topBand > Math.floor(bands * 0.7)) {
      const span = bandCounts[topBand] > 0 ? bandMaxX[topBand] - bandMinX[topBand] : 0;
      const sparse = bandCounts[topBand] < count * 0.006;
      if (bandCounts[topBand] === 0 || (sparse && span < medianSpan * 0.24)) {
        topBand--;
      } else {
        break;
      }
    }
    effectiveTop = clamp(((topBand + 1) / bands) * height, height * 0.72, height);

    // Measure torso width from lower-mid body slices, separating hanging long sleeves if there is an X gap
    const binSize = 0.015 * scaleRef;
    const binCount = Math.max(12, Math.min(80, Math.ceil(halfWidth / binSize) + 1));
    const midBins = new Int32Array(binCount);
    const hemAbsX: number[] = [];
    const yLo = effectiveTop * 0.12;
    const yHi = effectiveTop * 0.48;
    const hemLo = effectiveTop * 0.08;
    const hemHi = effectiveTop * 0.3;

    for (let i = 0; i < pos.length; i += 3) {
      const ax = Math.abs(pos[i]);
      const y = pos[i + 1];
      if (y >= yLo && y <= yHi) {
        const idx = Math.min(binCount - 1, Math.floor(ax / binSize));
        midBins[idx]++;
      }
      if (y >= hemLo && y <= hemHi) {
        hemAbsX.push(ax);
      }
    }

    const coreEnd = Math.min(binCount, Math.ceil((0.2 * scaleRef) / binSize));
    let corePeak = 0;
    for (let i = 0; i < coreEnd; i++) if (midBins[i] > corePeak) corePeak = midBins[i];

    let gapEdge = 0;
    if (corePeak > 0) {
      const startBin = Math.max(2, Math.floor((0.12 * scaleRef) / binSize));
      const maxTorsoBin = Math.min(binCount - 3, Math.ceil((0.32 * scaleRef) / binSize));
      const valley = Math.max(1, Math.floor(corePeak * 0.06));
      for (let i = startBin; i <= maxTorsoBin; i++) {
        if (midBins[i] <= valley && midBins[i + 1] <= valley) {
          let outerCount = 0;
          for (let j = i + 2; j < binCount; j++) outerCount += midBins[j];
          if (outerCount > corePeak * 0.4) {
            gapEdge = i * binSize;
            detectedLongSleeves = true;
            break;
          }
        }
      }
    }

    if (gapEdge > 0) {
      torsoHalfX = clamp(gapEdge, 0.15 * scaleRef, 0.31 * scaleRef);
    } else if (hemAbsX.length >= 16) {
      hemAbsX.sort((a, b) => a - b);
      const p95 = hemAbsX[Math.min(hemAbsX.length - 1, Math.floor(hemAbsX.length * 0.95))];
      torsoHalfX = clamp(p95, 0.14 * scaleRef, Math.min(halfWidth * 0.96, 0.31 * scaleRef));
    }
  }

  const ref = hint?.reference;
  const hasHood = Boolean(ref?.hoodFrom);
  const hoodFrom = hasHood ? effectiveTop * 0.76 : undefined;
  const bodyCap = hoodFrom ?? effectiveTop;
  const chestTop = bodyCap * (hasHood ? 0.84 : 0.8);
  const backTop = bodyCap * (hasHood ? 0.88 : 0.83);
  const longSleeves = Boolean(ref?.longSleeves || detectedLongSleeves);

  return {
    fabric,
    seam: [
      [bodyCap * 0.87, torsoHalfX],
      [bodyCap * 0.55, torsoHalfX * 0.97],
      [0, torsoHalfX],
    ],
    chestTop,
    chest: [torsoHalfX * 1.32, bodyCap * (hasHood ? 0.42 : 0.5)],
    backTop,
    bellyY: bodyCap * 0.21,
    ...(hoodFrom ? { hoodFrom } : {}),
    ...(longSleeves ? { longSleeves: true } : {}),
  };
}
