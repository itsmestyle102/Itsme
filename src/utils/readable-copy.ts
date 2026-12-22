/**
 * Formats Vietnamese / English marketing & UI copy into clean, readable lines:
 * - Breaks lines strictly AFTER a complete sentence or em/en-dash clause (never mid-phrase)
 * - Protects phone numbers, addresses, and trailing short words with non-breaking spaces
 *   so orphan words (e.g. "ý.", "bạn.") or split proper nouns ("80 Bà / Triệu") never occur.
 */

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Splits a block of prose into natural complete-thought lines without breaking
 * abbreviations ("TP. Huế", "vd.", "Tp."), URLs ("itsme.style"), or numbers ("10.000.000đ").
 */
export function splitReadableSentences(raw: string): string[] {
  const normalized = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  if (!normalized) return [];

  // Protect common Vietnamese/English abbreviations & domain dots before splitting
  const protectedText = normalized
    .replace(/\b(TP|Tp|tp|Mr|Mrs|Ms|Dr|vd|VD|St)\.\s+/g, '$1.__NBSP__')
    .replace(/(\d)\.(\d)/g, '$1__DOT__$2');

  const lines: string[] = [];
  for (const para of protectedText.split(/\n+/)) {
    const cleanPara = para.trim();
    if (!cleanPara) continue;

    // Split on em/en dash clause separators (" — " or " – ") AND sentence endings (". ", "! ", "? ")
    const parts = cleanPara
      .split(/(?:\s+[—–]\s+|(?<=[.!?])\s+(?=[A-ZÀ-Ỹ0-9🎁✨🎉🎊📩🏆📍🎨🕺]))/u)
      .map((s) =>
        s
          .replace(/__NBSP__/g, ' ')
          .replace(/__DOT__/g, '.')
          .trim(),
      )
      .filter(Boolean);

    for (const part of parts) {
      lines.push(part);
    }
  }

  return lines;
}

/**
 * Adds strategic &nbsp; inside an HTML-escaped line so phone numbers, store address,
 * and the final 2 words of each sentence stay cleanly together (zero orphan words).
 */
export function preventOrphansHtml(escapedLine: string): string {
  let out = escapedLine
    // Keep phone numbers & key brand/address phrases intact
    .replace(/(\d{3})\s+(\d{3})\s+(\d{4})/g, '$1&nbsp;$2&nbsp;$3')
    .replace(/80\s+Bà\s+Triệu/gi, '80&nbsp;Bà&nbsp;Triệu')
    .replace(/80\s+Ba\s+Trieu/gi, '80&nbsp;Ba&nbsp;Trieu')
    .replace(/TP\.\s+Huế/gi, 'TP.&nbsp;Huế')
    .replace(/Hue\s+City/gi, 'Hue&nbsp;City')
    .replace(/từ\s+(\d+)\s+(áo|chiếc|cái)/gi, 'từ&nbsp;$1&nbsp;$2')
    .replace(/(\d+)\s+(tháng|năm|months?|years?)/gi, '$1&nbsp;$2')
    .replace(/Thứ\s+6/gi, 'Thứ&nbsp;6');

  // Glue the last 2 short tokens of the line together so no single orphan word wraps alone
  const lastSpaceIdx = out.lastIndexOf(' ');
  if (lastSpaceIdx > 0) {
    const tail = out.slice(lastSpaceIdx + 1);
    if (tail.length <= 12 && !tail.includes('&nbsp;')) {
      out = out.slice(0, lastSpaceIdx) + '&nbsp;' + tail;
    }
  }
  return out;
}

/**
 * Converts plain copy into clean multi-line HTML `<span class="block">...</span>` blocks,
 * one complete sentence/clause per line.
 */
export function formatReadableCopyHtml(raw: string, lineClass = 'block'): string {
  const sentences = splitReadableSentences(raw);
  if (sentences.length === 0) return '';
  return sentences
    .map((line) => `<span class="${lineClass}">${preventOrphansHtml(escapeHtml(line))}</span>`)
    .join('');
}
