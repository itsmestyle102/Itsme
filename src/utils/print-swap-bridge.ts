/**
 * Shirt detail page: the shirt studio (ShirtInteractiveStudio.astro) and the print swap box (DetailPrintSwapDock.astro)
 * draw on the same canvas. This is all they know about each other. The studio also sends the window event
 * SHIRT_COLOR_EVENT after every repaint, so the box can put the chosen print back on top.
 */
import type { ShirtSourceAnalysis } from './shirt-recolor-engine';

export const SHIRT_COLOR_EVENT = 'itsme:shirt-color-changed';
export const WEAR_PRINT_EVENT = 'itsme:wear-print';
export const SWAP_PRINT_ACTIVE_EVENT = 'itsme:swap-print-active';

export interface WearPrintDetail {
  code: string;
}

export interface SwapPrintActiveDetail {
  code: string;
}

/** hex is '' for the original fabric color */
export interface ShirtColorDetail {
  hex: string;
  nameVi: string;
}

export interface ShirtSource {
  analysis: ShirtSourceAnalysis;
  /** 1 = fabric, 0 = print, including what the visitor corrected with the brushes */
  mask: Float32Array;
}

export const printSwapBridge: {
  studio?: {
    /** The shirt on the page, or null while its picture is still loading */
    currentShirt(): ShirtSource | null;
    loadShirt(): Promise<ShirtSource>;
    /** Same shirt, large enough for zoom preview (1200px) */
    loadShirtHd(): Promise<ShirtSource>;
    /** Same shirt at true 4K resolution (up to 3840-4096px) for sharp downloads */
    loadShirt4K?(): Promise<ShirtSource>;
    /** What is on the canvas now is also what zoom and camera try-on show */
    useCanvas(): void;
    /** Back to the shirt without a swapped print */
    repaint(): Promise<void>;
    download(canvas: HTMLCanvasElement, suffix: string): void;
  };
  swap?: {
    /** Large picture of the swapped design (forDownload=true uses true 4K), or null when nothing was swapped */
    exportCanvas(forDownload?: boolean): Promise<HTMLCanvasElement> | null;
    /** The chosen print alone, for the 3D model. Null = the shirt keeps its own print. */
    artwork(): HTMLImageElement | HTMLCanvasElement | null;
  };
} = {};

/** What the visitor swapped, for the Zalo message and the saved picture. */
export interface SelectedPrintSwap {
  /** '' when only the garment was changed */
  code: string;
  title: string;
  /** '' when the print sits on the shirt of the page */
  blankNameVi: string;
  /** Clean visible blank name shown on the UI menu (without trailing color notes) */
  blankLabel?: string;
  /** Clean visible print name shown on the UI menu (code or uploaded filename stem) */
  printLabel?: string;
}

export function setSelectedPrintSwap(swap: SelectedPrintSwap | null): void {
  (window as any).__ITSME_SELECTED_PRINT__ = swap;
}

/** Normalized print code currently worn inside an open print swap box ('' when closed or back to original). */
export function setActiveSwapPrintCode(code: string): void {
  const prev = String((window as any).__ITSME_ACTIVE_SWAP_PRINT__ || '');
  if (prev === code) return;
  (window as any).__ITSME_ACTIVE_SWAP_PRINT__ = code;
  window.dispatchEvent(new CustomEvent<SwapPrintActiveDetail>(SWAP_PRINT_ACTIVE_EVENT, { detail: { code } }));
}

export function getActiveSwapPrintCode(): string {
  return String((window as any).__ITSME_ACTIVE_SWAP_PRINT__ || '');
}

/** E.g. ' — Đổi hình in: PRINT-051-1 — Áo phôi: Áo Hoodie', '' when nothing was swapped. */
export function describePrintSwap(separator = ' — '): string {
  const swap: SelectedPrintSwap | null = (window as any).__ITSME_SELECTED_PRINT__ || null;
  if (!swap) return '';
  return [swap.code && `Đổi hình in: ${swap.code}`, swap.blankNameVi && `Áo phôi: ${swap.blankNameVi}`]
    .filter(Boolean)
    .map((part) => separator + part)
    .join('');
}
