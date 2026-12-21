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
}
