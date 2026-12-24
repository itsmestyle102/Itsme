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
  driveId?: string;
  width?: number;
  height?: number;
  date?: string;
  uploadedAt?: string;
}
