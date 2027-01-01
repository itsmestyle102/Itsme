import { normalizePrintCode } from './print-code.mjs';
import { normalizeCode } from './sub-pics.mjs';

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
}

function getEntry(collection, key) {
  if (!collection || !key) return undefined;
  if (collection instanceof Map) return collection.get(key);
  if (typeof collection === 'object') return collection[key];
  return undefined;
}

function hasHiddenCode(hidden, ...codes) {
  if (!hidden) return false;
  if (hidden instanceof Set) {
    return codes.some((c) => c && hidden.has(c));
  }
  if (Array.isArray(hidden)) {
    const upperSet = new Set(hidden.map((c) => cleanStr(c).toUpperCase()).filter(Boolean));
    return codes.some((c) => c && upperSet.has(c));
  }
  return false;
}

async function runWithTimeout(task, timeoutMs) {
  const controller = new AbortController();
  const hasTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0;
  let timer;

  const work = Promise.resolve().then(() => task(controller.signal));
  if (!hasTimeout) return work;

  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('timeout'));
    }, timeoutMs);
  });

  // Tránh lỗi Promise chưa được bắt nếu fetch tự báo lỗi sau khi đã quá giờ
  work.catch(() => {});

  try {
    return await Promise.race([work, timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
}

function getContentType(res) {
  const headers = res?.headers;
  if (!headers) return '';
  if (typeof headers.get === 'function') {
    return cleanStr(headers.get('content-type'));
  }
  if (typeof headers === 'object') {
    for (const [k, v] of Object.entries(headers)) {
      if (k.toLowerCase() === 'content-type') return cleanStr(v);
    }
  }
  return '';
}

function is2xx(res) {
  if (!res) return false;
  if (typeof res.status === 'number') {
    return res.status >= 200 && res.status < 300;
  }
  return Boolean(res.ok);
}

async function cancelBody(res) {
  try {
    await res?.body?.cancel?.();
  } catch {
    // bỏ qua lỗi khi hủy phần thân trả về
  }
}

/**
 * Đọc trạng thái hình đang hiện thật trên web (ảnh thay trên /admin, ảnh đã ẩn, kho 3 nền tảng).
 * Lỗi mạng, quá giờ hoặc máy chủ trả ok khác true đều trả `{ ok: false }`, không ném lỗi.
 */
export async function fetchLiveState(webhookUrl, options = {}) {
  const { fetchImpl = fetch, timeoutMs = 20000 } =
    options && typeof options === 'object' ? options : {};

  const base = cleanStr(webhookUrl);
  if (!base || typeof fetchImpl !== 'function') {
    return { ok: false };
  }

  const sep = base.includes('?') ? '&' : '?';
  const url = `${base}${sep}action=getConfig&fresh=1&fullMap=1&_t=${Date.now()}`;

  try {
    const data = await runWithTimeout(async (signal) => {
      const res = await fetchImpl(url, { redirect: 'follow', signal });
      if (!is2xx(res)) return null;
      return await res.json();
    }, timeoutMs);

    if (!data || typeof data !== 'object' || data.ok !== true) {
      return { ok: false };
    }

    const prints = {};
    const rawOverrides = data.customPrintStudio?.printOverrides;
    if (rawOverrides && typeof rawOverrides === 'object' && !Array.isArray(rawOverrides)) {
      for (const [key, meta] of Object.entries(rawOverrides)) {
        if (!meta || typeof meta !== 'object') continue;
        const code = normalizePrintCode(meta.code || key);
        if (!code) continue;
        prints[code] = meta;
      }
    }

    const rawMedia = data.storage?.mediaMap;
    const media =
      rawMedia && typeof rawMedia === 'object' && !Array.isArray(rawMedia) ? { ...rawMedia } : {};

    const hidden = new Set();
    if (Array.isArray(data.hiddenDesigns)) {
      for (const raw of data.hiddenDesigns) {
        const code = cleanStr(raw).toUpperCase();
        if (code) hidden.add(code);
      }
    }

    return { ok: true, prints, media, hidden };
  } catch {
    return { ok: false };
  }
}

/**
 * Kiểm tra hình in trong prints.json có còn đúng là hình khách đang thấy trên web không.
 * Theo đúng luật của mergePrintsWithLiveOverrides trong Itsme/src/utils/prints.ts.
 * Trả null nếu chưa đọc được trạng thái từ web (live.ok khác true).
 */
export function printStillShown(print, live) {
  if (!live || live.ok !== true) return null;
  if (!print || typeof print !== 'object') return false;

  const rawCode = cleanStr(print.code).toUpperCase();
  const code = normalizePrintCode(print.code) || rawCode;
  if (!code) return false;

  if (hasHiddenCode(live.hidden, code, rawCode)) return false;

  const meta = getEntry(live.prints, code) ?? (rawCode !== code ? getEntry(live.prints, rawCode) : undefined);
  if (!meta || typeof meta !== 'object') return true;
  if (meta.hidden) return false;

  const metaR2 = cleanStr(meta.r2Key);
  const metaSrc = cleanStr(meta.src);
  const metaDrive = cleanStr(meta.driveId);
  const hasOverridePic = Boolean(metaR2 || metaSrc || metaDrive);

  if (hasOverridePic && cleanStr(meta.uploadedAt) >= cleanStr(print.uploadedAt)) {
    const printR2 = cleanStr(print.r2Key);
    if (metaR2 && printR2 && metaR2 === printR2) {
      return true;
    }
    return false;
  }

  return true;
}

/**
 * Kiểm tra mẫu áo trong gallery.json có còn đúng là hình khách đang thấy trên web không.
 * Trả null nếu chưa đọc được trạng thái từ web (live.ok khác true).
 */
export function shirtStillShown(item, live) {
  if (!live || live.ok !== true) return null;
  if (!item || typeof item !== 'object') return false;

  const rawCode = cleanStr(item.title).toUpperCase();
  if (!rawCode) return false;
  const normCode = normalizeCode(rawCode);

  if (hasHiddenCode(live.hidden, rawCode, normCode)) return false;

  const entry =
    getEntry(live.media, rawCode) ??
    (normCode && normCode !== rawCode ? getEntry(live.media, normCode) : undefined) ??
    getEntry(live.media, item.title);

  if (!entry || typeof entry !== 'object') return true;
  if (cleanStr(entry.o)) return false;

  const liveR2 = cleanStr(entry.r);
  const itemR2 = cleanStr(item.r2Key);
  if (liveR2 && itemR2 && liveR2 !== itemR2) return false;

  return true;
}

/**
 * Kiểm tra từng đường dẫn ảnh đã mở được thật trên web chưa (HEAD, gặp 405/501 thì thử GET rồi hủy body).
 * Trả Set các đường dẫn trả 2xx và đúng kiểu ảnh (image/*). Không ném lỗi.
 */
export async function confirmOnWeb(urls, options = {}) {
  const confirmed = new Set();
  const { fetchImpl = fetch, concurrency = 6, timeoutMs = 15000 } =
    options && typeof options === 'object' ? options : {};

  if (typeof fetchImpl !== 'function') return confirmed;

  const unique = [];
  const seen = new Set();
  if (urls && typeof urls !== 'string' && typeof urls[Symbol.iterator] === 'function') {
    for (const raw of urls) {
      if (typeof raw !== 'string') continue;
      const url = raw.trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      unique.push(url);
    }
  }

  if (unique.length === 0) return confirmed;

  const workerCount = Math.max(
    1,
    Math.min(unique.length, Number.isFinite(concurrency) && concurrency > 0 ? Math.trunc(concurrency) : 6),
  );

  async function checkOne(url) {
    try {
      return await runWithTimeout(async (signal) => {
        let res = await fetchImpl(url, { method: 'HEAD', redirect: 'follow', signal });
        if (res && (res.status === 405 || res.status === 501)) {
          await cancelBody(res);
          res = await fetchImpl(url, { method: 'GET', redirect: 'follow', signal });
        }
        const ok = is2xx(res) && getContentType(res).toLowerCase().startsWith('image/');
        await cancelBody(res);
        return ok;
      }, timeoutMs);
    } catch {
      return false;
    }
  }

  let cursor = 0;
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (cursor < unique.length) {
        const url = unique[cursor++];
        if (await checkOne(url)) {
          confirmed.add(url);
        }
      }
    }),
  );

  return confirmed;
}
