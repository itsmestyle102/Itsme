/**
 * Full-screen brush & lasso refinement editor for customer pictures after background removal.
 * Lazily imported on demand; zero dependencies on print-library.
 */
import { bindSliderDoubleClickReset } from './dblclick-reset';

export type BrushOp =
  | { m: 'clear' }
  | { m: 'erase' | 'keep'; lasso?: boolean; r: number; pts: number[] };

export interface BrushEditorOptions {
  base: HTMLCanvasElement;
  raw: HTMLCanvasElement;
  ops?: readonly BrushOp[];
  onClose: (ops: BrushOp[], changed: boolean) => void;
}

type ToolMode = 'erase' | 'keep' | 'lasso' | 'pan';
type BgMode = 'checker' | 'white' | 'black';

const DEFAULT_BRUSH_PX = 28;
const MIN_ZOOM = 1;
const MAX_ZOOM = 8;

const isEn = () => document.documentElement.dataset.lang === 'en';
const txt = (vi: string, en: string) => (isEn() ? en : vi);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function mkCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function freeCanvas(c: HTMLCanvasElement) {
  c.width = 0;
  c.height = 0;
}

function cloneOps(ops?: readonly BrushOp[]): BrushOp[] {
  if (!ops?.length) return [];
  return ops.map((op) =>
    op.m === 'clear'
      ? { m: 'clear' }
      : { m: op.m, ...(op.lasso ? { lasso: true } : {}), r: op.r, pts: op.pts.slice() },
  );
}

function effectiveOps(ops: readonly BrushOp[]): Exclude<BrushOp, { m: 'clear' }>[] {
  let start = 0;
  for (let i = ops.length - 1; i >= 0; i--) {
    if (ops[i].m === 'clear') {
      start = i + 1;
      break;
    }
  }
  const out: Exclude<BrushOp, { m: 'clear' }>[] = [];
  for (let i = start; i < ops.length; i++) {
    const op = ops[i];
    if (op.m !== 'clear' && op.pts.length >= (op.lasso ? 6 : 2)) out.push(op);
  }
  return out;
}

function drawMaskOp(
  ctx: CanvasRenderingContext2D,
  op: Exclude<BrushOp, { m: 'clear' }>,
  gco: GlobalCompositeOperation,
) {
  const { pts } = op;
  ctx.save();
  ctx.globalCompositeOperation = gco;
  ctx.fillStyle = '#000';
  ctx.strokeStyle = '#000';
  if (op.lasso) {
    if (pts.length >= 6) {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pts.length >= 2) {
    const r = Math.max(1, op.r);
    if (pts.length === 2) {
      ctx.beginPath();
      ctx.arc(pts[0], pts[1], r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = r * 2;
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function applyOpToMasks(
  eraseCtx: CanvasRenderingContext2D,
  keepCtx: CanvasRenderingContext2D,
  op: Exclude<BrushOp, { m: 'clear' }>,
) {
  if (op.m === 'erase') {
    drawMaskOp(eraseCtx, op, 'source-over');
    drawMaskOp(keepCtx, op, 'destination-out');
  } else {
    drawMaskOp(keepCtx, op, 'source-over');
    drawMaskOp(eraseCtx, op, 'destination-out');
  }
}

function compositeMasks(
  outCtx: CanvasRenderingContext2D,
  tmpCanvas: HTMLCanvasElement,
  tmpCtx: CanvasRenderingContext2D,
  base: HTMLCanvasElement,
  raw: HTMLCanvasElement,
  eraseMask: HTMLCanvasElement,
  keepMask: HTMLCanvasElement,
  w: number,
  h: number,
) {
  outCtx.globalCompositeOperation = 'source-over';
  outCtx.clearRect(0, 0, w, h);
  outCtx.drawImage(base, 0, 0, w, h);
  outCtx.globalCompositeOperation = 'destination-out';
  outCtx.drawImage(eraseMask, 0, 0);
  outCtx.drawImage(keepMask, 0, 0);

  tmpCtx.globalCompositeOperation = 'source-over';
  tmpCtx.clearRect(0, 0, w, h);
  tmpCtx.drawImage(keepMask, 0, 0);
  tmpCtx.globalCompositeOperation = 'source-in';
  tmpCtx.drawImage(raw, 0, 0, w, h);

  outCtx.globalCompositeOperation = 'source-over';
  outCtx.drawImage(tmpCanvas, 0, 0);
}

/** Replays effective brush/lasso ops onto a fresh canvas (or returns `base` if none). */
export function applyBrushOps(
  base: HTMLCanvasElement,
  raw: HTMLCanvasElement,
  ops: readonly BrushOp[],
): HTMLCanvasElement {
  const eff = effectiveOps(ops);
  if (!eff.length) return base;
  const w = Math.max(1, raw.width);
  const h = Math.max(1, raw.height);
  const out = mkCanvas(w, h);
  const eraseMask = mkCanvas(w, h);
  const keepMask = mkCanvas(w, h);
  const tmp = mkCanvas(w, h);
  try {
    const eraseCtx = eraseMask.getContext('2d')!;
    const keepCtx = keepMask.getContext('2d')!;
    for (const op of eff) applyOpToMasks(eraseCtx, keepCtx, op);
    compositeMasks(out.getContext('2d')!, tmp, tmp.getContext('2d')!, base, raw, eraseMask, keepMask, w, h);
    return out;
  } finally {
    freeCanvas(eraseMask);
    freeCanvas(keepMask);
    freeCanvas(tmp);
  }
}

const STYLE_CSS = `
dialog.bbe-dlg{position:fixed;inset:0;width:100dvw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;display:flex;flex-direction:column}
dialog.bbe-dlg::backdrop{background:rgb(0 0 0 / 0.72)}
.bbe-btn{display:inline-flex;align-items:center;justify-content:center;gap:.25rem;min-height:44px;min-width:44px;padding:.35rem .55rem;border:1px solid var(--color-rule);border-radius:.65rem;background:var(--color-paper);color:var(--color-ink);font-size:.75rem;font-weight:600;line-height:1.15;cursor:pointer;white-space:nowrap;user-select:none;-webkit-tap-highlight-color:transparent}
.bbe-btn:hover{border-color:var(--color-accent)}
.bbe-btn.is-on{border-color:var(--color-accent);background:var(--color-accent);color:var(--color-on-accent)}
.bbe-btn.is-done{border-color:var(--color-accent);background:var(--color-accent);color:var(--color-on-accent);padding-inline:.9rem}
.bbe-btn:disabled{opacity:.42;cursor:not-allowed}
@media (max-width:479px){.bbe-tool{flex-direction:column;gap:.1rem;padding:.25rem .2rem;font-size:.6875rem;min-width:0}}
.bbe-stage{position:relative;flex:1;min-height:0;overflow:hidden;background:#1e293b;touch-action:none}
.bbe-canvas{display:block;width:100%;height:100%;touch-action:none;user-select:none}
.bbe-range{width:100%;height:1.75rem;cursor:pointer;accent-color:var(--color-accent)}
`;

/** Opens the full-screen brush/lasso editor modal and returns a close() handle. */
export function openBrushEditor(options: BrushEditorOptions): () => void {
  const { base, raw, onClose } = options;
  const imgW = Math.max(1, raw.width);
  const imgH = Math.max(1, raw.height);
  const curOps = cloneOps(options.ops);
  const initialJson = JSON.stringify(curOps);

  const committed = mkCanvas(imgW, imgH);
  const eraseMask = mkCanvas(imgW, imgH);
  const keepMask = mkCanvas(imgW, imgH);
  const strokeMask = mkCanvas(imgW, imgH);
  const preview = mkCanvas(imgW, imgH);
  const keepTmp = mkCanvas(imgW, imgH);
  const cCtx = committed.getContext('2d')!;
  const eCtx = eraseMask.getContext('2d')!;
  const kCtx = keepMask.getContext('2d')!;
  const sCtx = strokeMask.getContext('2d')!;
  const pCtx = preview.getContext('2d')!;
  const tCtx = keepTmp.getContext('2d')!;

  const checkerTile = mkCanvas(16, 16);
  const ckCtx = checkerTile.getContext('2d')!;
  ckCtx.fillStyle = '#e2e8f0';
  ckCtx.fillRect(0, 0, 16, 16);
  ckCtx.fillStyle = '#cbd5e1';
  ckCtx.fillRect(0, 0, 8, 8);
  ckCtx.fillRect(8, 8, 8, 8);

  const dlg = document.createElement('dialog');
  dlg.className = 'bbe-dlg bg-paper text-ink';
  dlg.dataset.bbe = '';
  dlg.setAttribute('aria-label', txt('Sửa ảnh bằng bút', 'Brush refine'));
  dlg.innerHTML = `<style>${STYLE_CSS}</style>
  <header class="w-full border-b border-rule bg-paper px-2.5 py-1.5">
    <div class="mx-auto flex w-full max-w-4xl items-center justify-between gap-2">
      <span class="truncate text-sm font-bold text-ink">${txt('Sửa nét tách nền', 'Refine cutout')}</span>
      <button type="button" data-act="done" class="bbe-btn is-done">✓ ${txt('Xong', 'Done')}</button>
    </div>
  </header>
  <div data-stage class="bbe-stage"><canvas data-view class="bbe-canvas"></canvas></div>
  <footer class="w-full border-t border-rule bg-paper px-2 py-1.5">
    <div class="mx-auto flex w-full max-w-4xl flex-col gap-1.5">
      <div data-lasso-sub class="hidden grid-cols-2 gap-1.5">
        <button type="button" data-lasso="erase" class="bbe-btn is-on">${txt('Xóa trong vòng', 'Erase inside')}</button>
        <button type="button" data-lasso="keep" class="bbe-btn">${txt('Giữ trong vòng', 'Keep inside')}</button>
      </div>
      <div class="grid grid-cols-4 gap-1.5">
        <button type="button" data-tool="erase" class="bbe-btn bbe-tool is-on"><span>🧽</span><span>${txt('Xóa', 'Erase')}</span></button>
        <button type="button" data-tool="keep" class="bbe-btn bbe-tool"><span>🖌️</span><span>${txt('Giữ lại', 'Keep')}</span></button>
        <button type="button" data-tool="lasso" class="bbe-btn bbe-tool"><span>⭕</span><span>${txt('Khoanh vùng', 'Lasso')}</span></button>
        <button type="button" data-tool="pan" class="bbe-btn bbe-tool"><span>✋</span><span>${txt('Kéo', 'Pan')}</span></button>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <label data-size-wrap class="flex min-w-[140px] flex-1 items-center gap-1.5 text-xs font-medium">
          <span class="shrink-0">${txt('Cỡ bút', 'Size')}</span>
          <input data-size type="range" min="8" max="96" step="1" value="${DEFAULT_BRUSH_PX}" aria-label="${txt('Cỡ bút', 'Brush size')}" class="bbe-range" />
          <output data-size-out class="w-7 shrink-0 text-right tabular-nums text-muted">${DEFAULT_BRUSH_PX}</output>
        </label>
        <div class="flex flex-wrap items-center gap-1">
          <button type="button" data-act="undo" class="bbe-btn" title="${txt('Hoàn tác (Ctrl+Z)', 'Undo (Ctrl+Z)')}">↶ ${txt('Hoàn tác', 'Undo')}</button>
          <button type="button" data-act="reset" class="bbe-btn" title="${txt('Làm lại từ đầu', 'Reset all')}">⟲ ${txt('Làm lại', 'Reset')}</button>
          <button type="button" data-act="bg" class="bbe-btn"></button>
          <button type="button" data-act="zout" class="bbe-btn" aria-label="${txt('Thu nhỏ', 'Zoom out')}">−</button>
          <button type="button" data-act="zin" class="bbe-btn" aria-label="${txt('Phóng to', 'Zoom in')}">+</button>
          <button type="button" data-act="fit" class="bbe-btn">${txt('Vừa khung', 'Fit')}</button>
        </div>
      </div>
      <p class="text-center text-[11px] leading-tight text-muted">${txt('1 ngón vẽ, 2 ngón phóng to', '1 finger draw, 2 fingers zoom')}</p>
    </div>
  </footer>`;

  const stageEl = dlg.querySelector<HTMLElement>('[data-stage]')!;
  const viewCanvas = dlg.querySelector<HTMLCanvasElement>('[data-view]')!;
  const vCtx = viewCanvas.getContext('2d')!;
  const lassoSubEl = dlg.querySelector<HTMLElement>('[data-lasso-sub]')!;
  const sizeInput = dlg.querySelector<HTMLInputElement>('[data-size]')!;
  const sizeOut = dlg.querySelector<HTMLOutputElement>('[data-size-out]')!;
  const undoBtn = dlg.querySelector<HTMLButtonElement>('[data-act="undo"]')!;
  const resetBtn = dlg.querySelector<HTMLButtonElement>('[data-act="reset"]')!;
  const bgBtn = dlg.querySelector<HTMLButtonElement>('[data-act="bg"]')!;
  const toolBtns = Array.from(dlg.querySelectorAll<HTMLButtonElement>('[data-tool]'));
  const lassoBtns = Array.from(dlg.querySelectorAll<HTMLButtonElement>('[data-lasso]'));

  let tool: ToolMode = 'erase';
  let lassoMode: 'erase' | 'keep' = 'erase';
  let bgMode: BgMode = 'checker';
  let brushScreenPx = DEFAULT_BRUSH_PX;
  let viewW = 360;
  let viewH = 360;
  let dpr = Math.min(3, window.devicePixelRatio || 1);
  let fitScale = 1;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let rafId = 0;
  let closed = false;

  const activePointers = new Map<number, { x: number; y: number }>();
  let modeState: 'idle' | 'draw' | 'pan' | 'pinch' | 'waitRelease' = 'idle';
  let activeStroke: Exclude<BrushOp, { m: 'clear' }> | null = null;
  let panStart = { x: 0, y: 0, panX: 0, panY: 0 };
  let pinchStart = { dist: 1, zoom: 1, imgX: 0, imgY: 0 };
  const cursor = { x: 0, y: 0, visible: false };

  const curScale = () => fitScale * zoom;
  const imgOrigin = () => {
    const s = curScale();
    return { x: viewW / 2 + panX - (imgW * s) / 2, y: viewH / 2 + panY - (imgH * s) / 2, s };
  };
  const clampPan = () => {
    const s = curScale();
    const limX = Math.max(0, (imgW * s) / 2 + viewW * 0.35);
    const limY = Math.max(0, (imgH * s) / 2 + viewH * 0.35);
    panX = clamp(panX, -limX, limX);
    panY = clamp(panY, -limY, limY);
  };
  const toImg = (cx: number, cy: number) => {
    const o = imgOrigin();
    return { x: (cx - o.x) / o.s, y: (cy - o.y) / o.s };
  };
  const zoomAt = (nextZoom: number, fx: number, fy: number) => {
    const z = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
    const pt = toImg(fx, fy);
    zoom = z;
    const s = curScale();
    panX = fx - viewW / 2 + (imgW / 2 - pt.x) * s;
    panY = fy - viewH / 2 + (imgH / 2 - pt.y) * s;
    if (zoom <= 1.001) {
      zoom = 1;
      panX = 0;
      panY = 0;
    } else {
      clampPan();
    }
    scheduleDraw();
  };

  function rebuildCommitted() {
    eCtx.clearRect(0, 0, imgW, imgH);
    kCtx.clearRect(0, 0, imgW, imgH);
    for (const op of effectiveOps(curOps)) applyOpToMasks(eCtx, kCtx, op);
    compositeMasks(cCtx, keepTmp, tCtx, base, raw, eraseMask, keepMask, imgW, imgH);
  }

  function syncUi() {
    for (const b of toolBtns) {
      const on = b.dataset.tool === tool;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    lassoSubEl.classList.toggle('hidden', tool !== 'lasso');
    lassoSubEl.classList.toggle('grid', tool === 'lasso');
    for (const b of lassoBtns) {
      const on = b.dataset.lasso === lassoMode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    undoBtn.disabled = curOps.length === 0;
    resetBtn.disabled = effectiveOps(curOps).length === 0;
    bgBtn.textContent =
      bgMode === 'checker'
        ? `▦ ${txt('Caro', 'Grid')}`
        : bgMode === 'white'
          ? `⬜ ${txt('Trắng', 'White')}`
          : `⬛ ${txt('Đen', 'Black')}`;
    viewCanvas.style.cursor = tool === 'pan' ? 'grab' : tool === 'lasso' ? 'crosshair' : 'none';
  }

  function scheduleDraw() {
    if (closed || rafId) return;
    rafId = requestAnimationFrame(render);
  }

  function render() {
    rafId = 0;
    if (closed) return;
    vCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    vCtx.clearRect(0, 0, viewW, viewH);
    const o = imgOrigin();
    const drawW = imgW * o.s;
    const drawH = imgH * o.s;

    vCtx.save();
    vCtx.beginPath();
    vCtx.rect(o.x, o.y, drawW, drawH);
    vCtx.clip();
    if (bgMode === 'checker') {
      const pat = vCtx.createPattern(checkerTile, 'repeat');
      if (pat) {
        vCtx.fillStyle = pat;
        vCtx.fillRect(o.x, o.y, drawW, drawH);
      }
    } else {
      vCtx.fillStyle = bgMode === 'white' ? '#ffffff' : '#0f172a';
      vCtx.fillRect(o.x, o.y, drawW, drawH);
    }

    const showRawGhost = tool === 'keep' || (tool === 'lasso' && lassoMode === 'keep');
    if (showRawGhost) {
      vCtx.globalAlpha = 0.3;
      vCtx.drawImage(raw, o.x, o.y, drawW, drawH);
      vCtx.globalAlpha = 1;
    }

    let imgToDraw = committed;
    if (activeStroke && !activeStroke.lasso) {
      pCtx.globalCompositeOperation = 'source-over';
      pCtx.clearRect(0, 0, imgW, imgH);
      pCtx.drawImage(committed, 0, 0);
      pCtx.globalCompositeOperation = 'destination-out';
      pCtx.drawImage(strokeMask, 0, 0);
      if (activeStroke.m === 'keep') {
        tCtx.globalCompositeOperation = 'source-over';
        tCtx.clearRect(0, 0, imgW, imgH);
        tCtx.drawImage(strokeMask, 0, 0);
        tCtx.globalCompositeOperation = 'source-in';
        tCtx.drawImage(raw, 0, 0, imgW, imgH);
        pCtx.globalCompositeOperation = 'source-over';
        pCtx.drawImage(keepTmp, 0, 0);
      }
      imgToDraw = preview;
    }
    vCtx.imageSmoothingEnabled = o.s < 3;
    vCtx.drawImage(imgToDraw, o.x, o.y, drawW, drawH);
    vCtx.restore();

    vCtx.strokeStyle = 'rgb(255 255 255 / 0.35)';
    vCtx.lineWidth = 1;
    vCtx.strokeRect(o.x + 0.5, o.y + 0.5, drawW - 1, drawH - 1);

    if (activeStroke?.lasso && activeStroke.pts.length >= 4) {
      const pts = activeStroke.pts;
      vCtx.save();
      vCtx.beginPath();
      vCtx.moveTo(o.x + pts[0] * o.s, o.y + pts[1] * o.s);
      for (let i = 2; i < pts.length; i += 2) vCtx.lineTo(o.x + pts[i] * o.s, o.y + pts[i + 1] * o.s);
      vCtx.closePath();
      vCtx.fillStyle = activeStroke.m === 'erase' ? 'rgb(239 68 68 / 0.18)' : 'rgb(16 185 129 / 0.18)';
      vCtx.fill();
      vCtx.setLineDash([6, 4]);
      vCtx.lineWidth = 2;
      vCtx.strokeStyle = '#ffffff';
      vCtx.stroke();
      vCtx.lineDashOffset = 5;
      vCtx.strokeStyle = activeStroke.m === 'erase' ? '#ef4444' : '#10b981';
      vCtx.stroke();
      vCtx.restore();
    }

    if (cursor.visible && (tool === 'erase' || tool === 'keep')) {
      const r = brushScreenPx / 2;
      vCtx.save();
      vCtx.beginPath();
      vCtx.arc(cursor.x, cursor.y, r, 0, Math.PI * 2);
      vCtx.lineWidth = 2.5;
      vCtx.strokeStyle = 'rgb(255 255 255 / 0.9)';
      vCtx.stroke();
      vCtx.lineWidth = 1.25;
      vCtx.strokeStyle = tool === 'erase' ? '#ef4444' : '#10b981';
      vCtx.stroke();
      vCtx.restore();
    }
  }

  function resizeView() {
    const rect = stageEl.getBoundingClientRect();
    viewW = Math.max(1, rect.width);
    viewH = Math.max(1, rect.height);
    dpr = Math.min(3, window.devicePixelRatio || 1);
    viewCanvas.width = Math.round(viewW * dpr);
    viewCanvas.height = Math.round(viewH * dpr);
    fitScale = Math.max(0.05, Math.min((viewW - 20) / imgW, (viewH - 20) / imgH));
    clampPan();
    scheduleDraw();
  }

  function undo() {
    if (!curOps.length) return;
    curOps.pop();
    rebuildCommitted();
    syncUi();
    scheduleDraw();
  }

  function resetAll() {
    if (!effectiveOps(curOps).length) return;
    curOps.push({ m: 'clear' });
    rebuildCommitted();
    syncUi();
    scheduleDraw();
  }

  const localPt = (ev: { clientX: number; clientY: number }) => {
    const r = viewCanvas.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };

  viewCanvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  viewCanvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    try {
      viewCanvas.setPointerCapture(ev.pointerId);
    } catch {}
    const pt = localPt(ev);
    activePointers.set(ev.pointerId, pt);
    cursor.x = pt.x;
    cursor.y = pt.y;
    cursor.visible = true;

    if (activePointers.size >= 2) {
      activeStroke = null;
      modeState = 'pinch';
      cursor.visible = false;
      const [p1, p2] = Array.from(activePointers.values());
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const imgMid = toImg(midX, midY);
      pinchStart = { dist: Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y)), zoom, imgX: imgMid.x, imgY: imgMid.y };
      scheduleDraw();
      return;
    }

    if (modeState === 'waitRelease') return;
    if (ev.button === 1 || ev.button === 2 || tool === 'pan') {
      modeState = 'pan';
      panStart = { x: pt.x, y: pt.y, panX, panY };
      return;
    }
    if (ev.button !== 0) return;

    modeState = 'draw';
    const ip = toImg(pt.x, pt.y);
    if (tool === 'lasso') {
      activeStroke = { m: lassoMode, lasso: true, r: 0, pts: [ip.x, ip.y] };
    } else {
      const rImg = Math.max(1, brushScreenPx / 2 / curScale());
      activeStroke = { m: tool, r: rImg, pts: [ip.x, ip.y] };
      sCtx.clearRect(0, 0, imgW, imgH);
      drawMaskOp(sCtx, activeStroke, 'source-over');
    }
    scheduleDraw();
  });

  viewCanvas.addEventListener('pointermove', (ev) => {
    const pt = localPt(ev);
    cursor.x = pt.x;
    cursor.y = pt.y;
    if (!activePointers.has(ev.pointerId)) {
      cursor.visible = ev.pointerType !== 'touch';
      if (tool === 'erase' || tool === 'keep') scheduleDraw();
      return;
    }
    activePointers.set(ev.pointerId, pt);

    if (modeState === 'pinch' && activePointers.size >= 2) {
      const [p1, p2] = Array.from(activePointers.values());
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      zoom = clamp(pinchStart.zoom * (dist / pinchStart.dist), MIN_ZOOM, MAX_ZOOM);
      const s = curScale();
      panX = midX - viewW / 2 + (imgW / 2 - pinchStart.imgX) * s;
      panY = midY - viewH / 2 + (imgH / 2 - pinchStart.imgY) * s;
      clampPan();
      scheduleDraw();
      return;
    }
    if (modeState === 'pan') {
      panX = panStart.panX + (pt.x - panStart.x);
      panY = panStart.panY + (pt.y - panStart.y);
      clampPan();
      scheduleDraw();
      return;
    }
    if (modeState === 'draw' && activeStroke) {
      const ip = toImg(pt.x, pt.y);
      const pts = activeStroke.pts;
      const lx = pts[pts.length - 2];
      const ly = pts[pts.length - 1];
      const minStep = activeStroke.lasso ? Math.max(1.5, 2 / curScale()) : Math.max(0.75, activeStroke.r * 0.12);
      if (Math.hypot(ip.x - lx, ip.y - ly) >= minStep) {
        pts.push(ip.x, ip.y);
        if (!activeStroke.lasso) {
          sCtx.save();
          sCtx.globalCompositeOperation = 'source-over';
          sCtx.strokeStyle = '#000';
          sCtx.lineCap = 'round';
          sCtx.lineJoin = 'round';
          sCtx.lineWidth = activeStroke.r * 2;
          sCtx.beginPath();
          sCtx.moveTo(lx, ly);
          sCtx.lineTo(ip.x, ip.y);
          sCtx.stroke();
          sCtx.restore();
        }
        scheduleDraw();
      } else if (!activeStroke.lasso) {
        scheduleDraw();
      }
    }
  });

  const endPointer = (ev: PointerEvent, cancelled: boolean) => {
    activePointers.delete(ev.pointerId);
    try {
      viewCanvas.releasePointerCapture(ev.pointerId);
    } catch {}
    if (cancelled) {
      activeStroke = null;
      modeState = activePointers.size > 0 ? 'waitRelease' : 'idle';
      cursor.visible = false;
      scheduleDraw();
      return;
    }
    if (modeState === 'draw') {
      const st = activeStroke;
      activeStroke = null;
      modeState = 'idle';
      if (ev.pointerType === 'touch') cursor.visible = false;
      if (st && st.pts.length >= (st.lasso ? 6 : 2)) {
        curOps.push(st);
        applyOpToMasks(eCtx, kCtx, st);
        compositeMasks(cCtx, keepTmp, tCtx, base, raw, eraseMask, keepMask, imgW, imgH);
        syncUi();
      }
      scheduleDraw();
      return;
    }
    if (modeState === 'pinch') {
      modeState = activePointers.size > 0 ? 'waitRelease' : 'idle';
    } else if (activePointers.size === 0) {
      modeState = 'idle';
    }
  };

  viewCanvas.addEventListener('pointerup', (ev) => endPointer(ev, false));
  viewCanvas.addEventListener('pointercancel', (ev) => endPointer(ev, true));
  viewCanvas.addEventListener('pointerleave', () => {
    if (!activePointers.size) {
      cursor.visible = false;
      scheduleDraw();
    }
  });
  viewCanvas.addEventListener(
    'wheel',
    (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const pt = localPt(ev);
      zoomAt(zoom * (ev.deltaY < 0 ? 1.18 : 1 / 1.18), pt.x, pt.y);
    },
    { passive: false },
  );

  for (const b of toolBtns) {
    b.addEventListener('click', () => {
      tool = b.dataset.tool as ToolMode;
      syncUi();
      scheduleDraw();
    });
  }
  for (const b of lassoBtns) {
    b.addEventListener('click', () => {
      lassoMode = b.dataset.lasso as 'erase' | 'keep';
      syncUi();
      scheduleDraw();
    });
  }
  sizeInput.addEventListener('input', () => {
    brushScreenPx = clamp(Number(sizeInput.value) || DEFAULT_BRUSH_PX, 8, 96);
    sizeOut.textContent = String(brushScreenPx);
    scheduleDraw();
  });
  bindSliderDoubleClickReset(sizeInput, () => DEFAULT_BRUSH_PX, { labelVi: 'Cỡ bút', labelEn: 'Brush size' });

  undoBtn.addEventListener('click', undo);
  resetBtn.addEventListener('click', resetAll);
  bgBtn.addEventListener('click', () => {
    bgMode = bgMode === 'checker' ? 'white' : bgMode === 'white' ? 'black' : 'checker';
    syncUi();
    scheduleDraw();
  });
  dlg.querySelector('[data-act="zout"]')?.addEventListener('click', () => zoomAt(zoom / 1.35, viewW / 2, viewH / 2));
  dlg.querySelector('[data-act="zin"]')?.addEventListener('click', () => zoomAt(zoom * 1.35, viewW / 2, viewH / 2));
  dlg.querySelector('[data-act="fit"]')?.addEventListener('click', () => {
    zoom = 1;
    panX = 0;
    panY = 0;
    scheduleDraw();
  });
  dlg.querySelector('[data-act="done"]')?.addEventListener('click', () => close());

  const stopBubble = (ev: Event) => ev.stopPropagation();
  for (const type of ['click', 'pointerdown', 'touchstart', 'touchmove', 'wheel'] as const) {
    dlg.addEventListener(type, stopBubble);
  }
  dlg.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    close();
  });

  const onWindowKey = (ev: KeyboardEvent) => {
    ev.stopPropagation();
    if (ev.key === 'Escape') {
      ev.preventDefault();
      close();
    } else if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === 'z') {
      ev.preventDefault();
      undo();
    }
  };
  const onSwap = () => close();
  window.addEventListener('keydown', onWindowKey, true);
  window.addEventListener('resize', resizeView);
  window.addEventListener('orientationchange', resizeView);
  document.addEventListener('astro:before-swap', onSwap);
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resizeView) : null;
  ro?.observe(stageEl);

  function close() {
    if (closed) return;
    closed = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    window.removeEventListener('keydown', onWindowKey, true);
    window.removeEventListener('resize', resizeView);
    window.removeEventListener('orientationchange', resizeView);
    document.removeEventListener('astro:before-swap', onSwap);
    ro?.disconnect();
    try {
      if (dlg.open) dlg.close();
    } catch {}
    dlg.remove();
    freeCanvas(committed);
    freeCanvas(eraseMask);
    freeCanvas(keepMask);
    freeCanvas(strokeMask);
    freeCanvas(preview);
    freeCanvas(keepTmp);
    freeCanvas(checkerTile);
    freeCanvas(viewCanvas);
    onClose(curOps, JSON.stringify(curOps) !== initialJson);
  }

  document.body.append(dlg);
  dlg.showModal();
  rebuildCommitted();
  syncUi();
  resizeView();
  return close;
}
