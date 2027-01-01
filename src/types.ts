// src/types.ts
export interface ImageData {
  id: string;
  src: string;
  alt: string;
  title: string;
  description: string;
  categories: string[];
  keywords?: string[];
  date: string;
  uploadedAt?: string;
  photographer: string;
  photographerLink?: string;
  driveId?: string;
  r2Key?: string;
  thumbKey?: string;
  /** True 4K original shirt master on R2 (used for 4K downloads; web shows r2Key/src) */
  hdKey?: string;
  hdDriveId?: string;
  printPngUrl?: string;
  /** Main print graphic of this shirt, e.g. PRINT-051-1 (see src/data/prints.json) */
  printCode?: string;
  printR2Key?: string;
}

/** One entry of src/data/prints.json, written by Upload-Tools/upload-and-publish.mjs */
export interface PrintGraphicItem {
  id: string;
  code: string;
  /** Shirt this print belongs to, '' when it stands alone */
  parentCode: string;
  subIndex: number;
  title: string;
  categories: string[];
  keywords?: string[];
  src: string;
  r2Key?: string;
  thumbKey?: string;
  driveId?: string;
  /** True 4K original print master on R2 / Drive (used for 4K downloads; web shows r2Key/src) */
  hdKey?: string;
  hdDriveId?: string;
  hdWidth?: number;
  hdHeight?: number;
  width?: number;
  height?: number;
  date?: string;
  uploadedAt?: string;
}
