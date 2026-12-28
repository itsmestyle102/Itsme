/**
 * Tạo file Excel (.xlsx) thật ngay trong trình duyệt, không cần thư viện.
 * Mọi chữ được ghi là CHỮ: tên bắt đầu bằng = + - @ không thành công thức, số 0 đầu SĐT và tiếng Việt giữ nguyên.
 * Muốn Excel cộng được thì truyền kiểu number.
 */
export type ExcelCell = string | number | null | undefined;

export interface ExcelSheet {
  /** Tối đa 31 ký tự, không dùng [ ] : * ? / \ */
  name: string;
  /** Dòng đầu trang: tuần, tháng, giờ lấy dữ liệu. */
  title: string;
  head: string[];
  rows: ExcelCell[][];
  /** Bề rộng từng cột, tính theo số ký tự. */
  widths: number[];
}

const xml = (text: unknown) =>
  String(text ?? '')
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

/** Kiểu ô: 0 mặc định (số), 1 chữ có xuống dòng, 2 tiêu đề cột, 3 dòng đầu trang. Định dạng 49 là "Text" của Excel. */
const STYLES = `${HEAD}<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE8A3"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf applyAlignment="1"><alignment vertical="top"/></xf><xf numFmtId="49" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="49" fontId="1" fillId="2" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="49" fontId="1" applyNumberFormat="1" applyFont="1"/></cellXfs></styleSheet>`;

const column = (i: number): string => (i >= 26 ? column(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));

function sheetXml({ title, head, rows, widths }: ExcelSheet): string {
  const cell = (value: ExcelCell, row: number, col: number, style: number) => {
    const at = `${column(col)}${row}`;
    if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${at}"><v>${value}</v></c>`;
    if (value === null || value === undefined || value === '') return '';
    return `<c r="${at}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
  };
  const line = (cells: ExcelCell[], row: number, style: number) => `<row r="${row}">${cells.map((c, i) => cell(c, row, i, style)).join('')}</row>`;
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  return `${HEAD}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${line([title], 1, 3)}${line(head, 2, 2)}${rows.map((r, i) => line(r, i + 3, 1)).join('')}</sheetData></worksheet>`;
}

function crc32(bytes: Uint8Array): number {
  let crc = -1;
  for (const b of bytes) {
    crc ^= b;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

/** File .xlsx là một file zip chứa XML. Ghi không nén: vài chục dòng công chỉ khoảng 10 KB. */
function zip(files: [path: string, text: string][]): Blob {
  const encode = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const index: Uint8Array<ArrayBuffer>[] = [];
  const sizeOf = (list: Uint8Array[]) => list.reduce((sum, p) => sum + p.length, 0);
  /** [giá trị, số byte], ghi theo thứ tự byte thấp trước. */
  const pack = (...fields: [value: number, size: number][]) => new Uint8Array(fields.flatMap(([value, size]) => Array.from({ length: size }, (_, i) => (value >>> (8 * i)) & 255)));
  for (const [path, text] of files) {
    const name = encode.encode(path);
    const body = encode.encode(text);
    const at = sizeOf(parts);
    // Phiên bản, cờ tên UTF-8, không nén, giờ 0, ngày 01/01/1980, mã kiểm tra, 2 lần cỡ file, độ dài tên, phần thêm
    const info: [number, number][] = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [crc32(body), 4], [body.length, 4], [body.length, 4], [name.length, 2], [0, 2]];
    parts.push(pack([0x04034b50, 4], ...info), name, body);
    index.push(pack([0x02014b50, 4], [20, 2], ...info, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), name);
  }
  const end = pack([0x06054b50, 4], [0, 4], [files.length, 2], [files.length, 2], [sizeOf(index), 4], [sizeOf(parts), 4], [0, 2]);
  return new Blob([...parts, ...index, end], { type: `${TYPE}.sheet` });
}

export function buildExcel(sheets: ExcelSheet[]): Blob {
  const each = (fn: (n: number, sheet: ExcelSheet) => string) => sheets.map((s, i) => fn(i + 1, s)).join('');
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/>${each((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${TYPE}.worksheet+xml"/>`)}</Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${HEAD}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${each((n, s) => `<sheet name="${xml(s.name)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="${PKG}/relationships">${each((n) => `<Relationship Id="rId${n}" Type="${REL}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ]);
}

export function downloadExcel(fileName: string, sheets: ExcelSheet[]): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(buildExcel(sheets));
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
