import fs from 'node:fs';
import path from 'node:path';

export const DONE_FOLDER = 'Da-dang';

/**
 * Format a date as YYYY-MM-DD using local machine time (never toISOString,
 * which shifts UTC+7 dates back a day near midnight).
 */
function formatLocalDate(input) {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed && !/[\\/]|\.\./.test(trimmed)) {
      return trimmed;
    }
  }
  const d = input instanceof Date && !Number.isNaN(input.getTime()) ? input : new Date();
  const year = String(d.getFullYear());
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getRelativeInsideRoot(rootAbs, targetAbs) {
  const rel = path.relative(rootAbs, targetAbs);
  if (!rel) return null;
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || rel.startsWith('../')) return null;
  if (path.isAbsolute(rel)) return null;
  return rel;
}

function isInDoneFolder(relFromRoot) {
  const firstSegment = relFromRoot.split(/[\\/]/)[0] || '';
  return firstSegment.toLowerCase() === DONE_FOLDER.toLowerCase();
}

function resolveUniqueDest(initialDest, reservedLower) {
  if (!fs.existsSync(initialDest) && !reservedLower.has(initialDest.toLowerCase())) {
    return initialDest;
  }
  const { dir, name, ext } = path.parse(initialDest);
  let index = 2;
  while (true) {
    const candidate = path.join(dir, `${name} (${index})${ext}`);
    if (!fs.existsSync(candidate) && !reservedLower.has(candidate.toLowerCase())) {
      return candidate;
    }
    index += 1;
  }
}

function toCount(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.trunc(num) : 0;
}

function extractDoneFolderLabel(movedList, fallbackDate) {
  if (Array.isArray(movedList)) {
    for (const item of movedList) {
      if (item && typeof item.rel === 'string' && item.rel.trim()) {
        const parts = item.rel.split(/[\\/]/).filter(Boolean);
        if (parts.length >= 2 && parts[0].toLowerCase() === DONE_FOLDER.toLowerCase()) {
          return `${DONE_FOLDER}\\${parts[1]}`;
        }
      }
    }
  }
  return `${DONE_FOLDER}\\${formatLocalDate(fallbackDate)}`;
}

/**
 * Move already-published image files into `<rootDir>/Da-dang/<YYYY-MM-DD>/<relPath>`.
 * Never deletes or overwrites files; errors are recorded in `failed` instead of thrown.
 */
export function moveToDone(rootDir, fullPaths, options = {}) {
  const moved = [];
  const failed = [];

  const opts = options && typeof options === 'object' ? options : {};
  const dryRun = Boolean(opts.dryRun);
  const dateStr = formatLocalDate(opts.date);

  if (typeof rootDir !== 'string' || !rootDir.trim()) {
    if (Array.isArray(fullPaths)) {
      for (const raw of fullPaths) {
        if (typeof raw === 'string' && raw.trim()) {
          failed.push({ from: raw, error: 'Thư mục dự án (rootDir) không hợp lệ.' });
        }
      }
    }
    return { moved, failed };
  }

  const rootAbs = path.resolve(rootDir);
  const list = Array.isArray(fullPaths) ? fullPaths : [];
  const seenLower = new Set();
  const reservedDestLower = new Set();

  for (const rawPath of list) {
    if (typeof rawPath !== 'string' || !rawPath.trim()) continue;

    let fileAbs;
    try {
      fileAbs = path.resolve(rootAbs, rawPath);
    } catch (err) {
      failed.push({
        from: rawPath,
        error: err instanceof Error ? err.message : String(err),
      });
      continue;
    }

    const dedupKey = fileAbs.toLowerCase();
    if (seenLower.has(dedupKey)) continue;
    seenLower.add(dedupKey);

    const relFromRoot = getRelativeInsideRoot(rootAbs, fileAbs);
    if (!relFromRoot) {
      failed.push({
        from: fileAbs,
        error: 'File nằm ngoài thư mục dự án, không tự động chuyển.',
      });
      continue;
    }

    if (isInDoneFolder(relFromRoot)) {
      failed.push({
        from: fileAbs,
        error: `File đã nằm sẵn trong thư mục ${DONE_FOLDER}.`,
      });
      continue;
    }

    let stat;
    try {
      stat = fs.lstatSync(fileAbs);
    } catch (err) {
      if (err && (err.code === 'ENOENT' || err.code === 'ENOTDIR')) {
        continue;
      }
      failed.push({
        from: fileAbs,
        error: err instanceof Error ? err.message : String(err),
      });
      continue;
    }

    if (stat.isDirectory()) {
      failed.push({
        from: fileAbs,
        error: 'Đường dẫn là thư mục, không phải file.',
      });
      continue;
    }

    const initialDest = path.join(rootAbs, DONE_FOLDER, dateStr, relFromRoot);
    let finalDest = resolveUniqueDest(initialDest, reservedDestLower);

    if (!dryRun) {
      try {
        fs.mkdirSync(path.dirname(finalDest), { recursive: true });
        if (fs.existsSync(finalDest)) {
          finalDest = resolveUniqueDest(initialDest, reservedDestLower);
        }
        fs.renameSync(fileAbs, finalDest);
      } catch (err) {
        failed.push({
          from: fileAbs,
          error: err instanceof Error ? err.message : String(err),
        });
        continue;
      }
    }

    reservedDestLower.add(finalDest.toLowerCase());
    moved.push({
      from: fileAbs,
      to: finalDest,
      rel: path.relative(rootAbs, finalDest),
    });
  }

  return { moved, failed };
}

/**
 * Plain-Vietnamese summary lines describing what will be uploaded, skipped, or held.
 */
export function planSummaryLines({
  found = 0,
  newShirts = 0,
  replacedShirts = 0,
  newPrints = 0,
  replacedPrints = 0,
  subPics = 0,
  alreadyOnWeb = 0,
  held = 0,
} = {}) {
  const nFound = toCount(found);
  const nNewShirts = toCount(newShirts);
  const nReplacedShirts = toCount(replacedShirts);
  const nNewPrints = toCount(newPrints);
  const nReplacedPrints = toCount(replacedPrints);
  const nSubPics = toCount(subPics);
  const nAlreadyOnWeb = toCount(alreadyOnWeb);
  const nHeld = toCount(held);

  const totalUpload = nNewShirts + nReplacedShirts + nNewPrints + nReplacedPrints + nSubPics;
  const lines = [`Tìm thấy tổng cộng ${nFound} file trong thư mục chờ đăng.`];

  if (totalUpload === 0) {
    lines.push('SẼ ĐĂNG: 0 ảnh — Không có ảnh nào mới để đăng.');
  } else {
    const parts = [];
    if (nNewShirts > 0) parts.push(`${nNewShirts} áo mới`);
    if (nReplacedShirts > 0) parts.push(`${nReplacedShirts} ảnh áo thay mới`);
    if (nNewPrints > 0) parts.push(`${nNewPrints} hình in mới`);
    if (nReplacedPrints > 0) parts.push(`${nReplacedPrints} hình in thay mới`);
    if (nSubPics > 0) parts.push(`tối đa ${nSubPics} ảnh phụ`);
    lines.push(`SẼ ĐĂNG: ${totalUpload} ảnh (${parts.join(', ')}).`);
  }

  if (nAlreadyOnWeb > 0) {
    lines.push(
      `Đã có trên web: ${nAlreadyOnWeb} file (sẽ chuyển sang ${DONE_FOLDER}, không đăng lại).`,
    );
  }

  if (nHeld > 0) {
    lines.push(`Giữ nguyên tại chỗ cần xem lại: ${nHeld} file.`);
  }

  return lines;
}

/**
 * Plain-Vietnamese report lines after moving published files into Da-dang.
 */
export function doneReportLines({ moved = [], failed = [] } = {}) {
  const movedList = Array.isArray(moved) ? moved : [];
  const failedList = Array.isArray(failed) ? failed : [];
  const folderLabel = extractDoneFolderLabel(movedList);
  const lines = [];

  if (movedList.length > 0) {
    lines.push(
      `Đã chuyển ${movedList.length} file sang ${folderLabel} (ảnh không bị xóa, vẫn được giữ nguyên trong thư mục này).`,
    );
  } else if (failedList.length === 0) {
    lines.push(`Không có file nào cần chuyển sang ${DONE_FOLDER}.`);
  } else {
    lines.push(
      `Chưa chuyển được file nào sang ${folderLabel} (ảnh gốc vẫn giữ nguyên tại chỗ, không bị xóa).`,
    );
  }

  if (failedList.length > 0) {
    lines.push(
      `Có ${failedList.length} file chưa chuyển được, bạn cần tự chuyển tay sang ${folderLabel}:`,
    );
    for (const item of failedList) {
      const fromText = item && item.from ? String(item.from) : '(không rõ file)';
      const errText = item && item.error ? ` (${item.error})` : '';
      lines.push(`  - ${fromText}${errText}`);
    }
  }

  return lines;
}
