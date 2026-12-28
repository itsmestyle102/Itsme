/**
 * Đọc hiểu ghi chú tiếng Việt, vai trò, dòng quy tắc và tham số mặc định.
 * File tạo tự động từ thuật toán xếp ca ở File 2: KHÔNG sửa tay. Sửa bản .gs rồi chạy
 * Work-Calendar/tools/convert-scheduler.mjs và compare-scheduler.mjs để hai bên luôn cho kết quả giống hệt.
 */

export const SO_GIO_1_NGAY_CONG = 8;

export function boDau(s: any) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

export function lamTronCong_(n: any) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function laChucDanhLanhDaoHoacQuanLy_(viTri: any) {
  const v = boDau(viTri);
  if (!v) return false;
  return (
    v.includes("quan ly") || v === "ql" ||
    v.includes("giam doc") || /\b(ceo|coo|cfo|cto)\b/.test(v) ||
    v.includes("chu so huu") || v.includes("chu cua hang") || v.includes("chu nha hang") ||
    v.includes("chu quan") || v.includes("chu shop") || v.includes("chu doanh nghiep") || v === "owner" ||
    v.includes("cua hang truong") || v.includes("cua hang pho") ||
    v.includes("truong phong") || v.includes("pho phong") ||
    v.includes("truong nhom") || /\bleader\b/.test(v) ||
    v.includes("truong ca") || v.includes("giam sat") || /\bsupervisor\b/.test(v) ||
    v.includes("dieu phoi") || v.includes("bep truong")
  );
}

export function phanLoaiVaiTro_(viTri: any) {
  const v = boDau(viTri);
  if (!v) return "TTS";
  if (laChucDanhLanhDaoHoacQuanLy_(v)) return "QL";
  if (v.includes("in an") || v === "in") return "IN_AN";
  if (
    v.includes("thuc tap") || /\btts\b/.test(v) || /\bintern\b/.test(v) || /\btrainee\b/.test(v) ||
    v.includes("part time") || v.includes("part-time") || v.includes("parttime") ||
    v.includes("cong tac vien") || /\bctv\b/.test(v) || v.includes("thu viec")
  ) {
    return "TTS";
  }
  return "NV";
}

// Tham so mac dinh khi du lieu dau vao khong co cfgCung
export function docCauHinhQuyTacCung_(_khongCoSheet?: any) {
  return {
    gioSang: 4,
    gioTrua: 2,
    gioChieu: 4,
    gioToi: 4,
    soGio1Cong: SO_GIO_1_NGAY_CONG || 8,
    gioLam1NgayQL: 8,
    ngayNghiTuanQL: 1,
    ngayNghiTuanNV: 1,
    soCaTuanTTS: 5,
    uuTienCaToiQL: "Nữ", // "Nữ" | "Nam" | "Cân bằng"
    uuTienChieuToiQL: true,
    batCaTruaTuSoQL: 3,
    coBangCauHinh: false
  };
}

// 10 dong mau mac dinh goc tai cot B sheet 'ghi chú' (so khop theo noi dung, KHONG bo qua mu quang idx < 8!)
export const MAC_DINH_QUY_TAC_COT_B_ = [
  "3 ca chinh: sang (08h-12h), chieu (14h-18h), toi (18h-22h). ca phu xuyen trua: trua (12h-14h).",
  "ql nam va ql nu luon co mat o 3 ca chinh va chia ca dong deu nhau (vd 2 ql thi moi nguoi 10-11 ca, khong don 14 ca cho 1 nguoi).",
  "mac dinh quan ly nu se uu tien phan ca toi (18h-22h) nhieu hon quan ly nam.",
  "khi du nguoi moi chen lich cac ql dang truc sang/chieu lam xuyen ca trua (12h-14h). khong xep ca trua le loi.",
  "phan bo tts du dinh muc ca & cong bang theo nguyen vong. nhan su de trong vi tri o file 1 duoc ngam hieu la tts nhung khong hien chu tts.",
  "khi chua co nguoi chuyen in an thi bo qua. khi co nhan su vi tri in an, uu tien xep ca hanh chinh ban ngay (sang + chieu).",
  "o danh dau x (hoac ky tu bat ky) o file 1 la nhan vien dang ky nghi ca do; tuyet doi khong xep vao o da xin nghi.",
  "neu khong co ai dien dang ky o file 1, van tu dong phan ca day du theo danh sach nhan su o file 1.",
  "tts chi lam 5 buoi 1 tuan, nhan su nao duoc ql note la dang ky 6 hay 7 ca thi phan truc ca nhieu hon",
  "uu tien xep quan ly lam 2 ca chieu va toi lien tuc de lam lien tiep 8 tieng"
];

export function laDongQuyTacMacDinh_(dong: any) {
  if (!dong) return true;
  const nd = boDau(dong.noiDung || "").replace(/\s+/g, " ").trim();
  const gc = boDau(dong.ghiChuQL || "").replace(/\s+/g, " ").trim();
  if (!nd && !gc) return true;
  if (nd.includes("(go yeu cau rieng tuan nay") && (!gc || gc === "sua o cot b")) return true;
  const gcLaMacDinh = !gc || gc === "mac dinh" || gc === "sua o cot b";
  if (gcLaMacDinh && !nd) return true;
  if (gcLaMacDinh && MAC_DINH_QUY_TAC_COT_B_.includes(nd)) return true;
  return false;
}

export function layDongQuyTacTuyChinh_(dsDongQuyTac: any) {
  return (Array.isArray(dsDongQuyTac) ? dsDongQuyTac : []).filter((d: any) => !laDongQuyTacMacDinh_(d));
}

export function trichSoCaTuMenhDe_(menhDeBoDau: any) {
  const s = String(menhDeBoDau || "");
  const kiemTraHopLe_ = (matchObj: any) => {
    const truoc = s.slice(Math.max(0, matchObj.index - 22), matchObj.index);
    const sau = s.slice(matchObj.index + matchObj[0].length, matchObj.index + matchObj[0].length + 20);
    if (/(?:\bkhong|\bchua|\bnghi|\bban|\bmoi\s+ngay|\b1\s+ngay|\bthu\s*[2-7]|\bt[2-7]|\bchu\s*nhat|\bcn)\s*$/.test(truoc)) return false;
    if (/^\s*(?:\/\s*ngay|moi\s+ngay|1\s+ngay|mot\s+ngay|ngay\b|lien\s+(?:tuc|tiep))/.test(sau)) return false;
    return true;
  };
  const r1 = /\b(?:chi lam|toi da|khong qua|it nhat|tang len|giam xuong|cho lam|lam|dang ky|phan|xep|du|truc|duoc|xin|muc tieu|moi\s+(?:tts|nguoi|ban|nhan vien|nv))\s+(?:duoc\s+)?(?:toi da\s+|khong qua\s+|du\s+|khoang\s+|len\s+|xuong\s+)?(\d{1,2})\s*(?:buoi|ca)\b/g;
  let m: any;
  while ((m = r1.exec(s)) !== null) {
    if (kiemTraHopLe_(m)) return Number(m[1]);
  }
  const m2: any = s.match(/\b(\d{1,2})\s*(?:buoi|ca)\s*(?:[\-\/]\s*)?(?:toi da|1 tuan|mot tuan|tuan|moi tuan)\b/);
  if (m2) return Number(m2[1]);
  return null;
}

export function giaiMaThuTrongChuoi_(s: any) {
  const k = boDau(s).replace(/\s+/g, " ").trim();
  if (!k) return -1;
  if (/^(thu\s*2|t2)$/.test(k)) return 0;
  if (/^(thu\s*3|t3)$/.test(k)) return 1;
  if (/^(thu\s*4|t4)$/.test(k)) return 2;
  if (/^(thu\s*5|t5)$/.test(k)) return 3;
  if (/^(thu\s*6|t6)$/.test(k)) return 4;
  if (/^(thu\s*7|t7)$/.test(k)) return 5;
  if (/^(chu\s*nhat|cn)$/.test(k)) return 6;
  return -1;
}

export function giaiMaCaTrongChuoi_(s: any) {
  const k = boDau(s).replace(/\s+/g, " ").trim();
  if (!k) return -1;
  if (/^(sang|s)$/.test(k)) return 0;
  if (/^(trua|tr)$/.test(k)) return 1;
  if (/^(chieu|c)$/.test(k)) return 2;
  if (/^(toi|t)$/.test(k)) return 3;
  return -1;
}

export function trichCaCuTheTuChuoi_(g: any, loai: any) {
  const s = String(g || "");
  const out: any = [];
  const seen: any = {};
  const add_ = (d: any, r: any) => {
    if (d < 0 || d > 6 || r < 0 || r > 3) return;
    const key = d + "_" + r;
    if (!seen[key]) { seen[key] = true; out.push({ d: d, r: r, key: key }); }
  };
  const CA_RE = "(sang|trua|chieu|toi)";
  const THU_RE = "(thu\\s*[2-7]|t[2-7]|chu\\s*nhat|cn)";

  if (loai === "cam") {
    // "nghi sang thu 4", "ban chieu cn", "khong lam toi t6", "tranh sang t2"
    const r1 = new RegExp("(?:nghi|ban|khong\\s+lam|khong\\s+truc|khong\\s+xep|khong\\s+di|tranh)\\s+(?:ca\\s+|buoi\\s+)?" + CA_RE + "\\s+(?:ngay\\s+)?" + THU_RE + "\\b", "g");
    let m: any;
    while ((m = r1.exec(s)) !== null) add_(giaiMaThuTrongChuoi_(m[2]), giaiMaCaTrongChuoi_(m[1]));

    // "thu 4 nghi sang", "t6 ban toi", "cn khong lam chieu"
    const r2 = new RegExp("\\b" + THU_RE + "\\s+(?:nghi|ban|khong\\s+lam|khong\\s+truc|khong\\s+xep|tranh)\\s+(?:ca\\s+|buoi\\s+)?" + CA_RE + "\\b", "g");
    while ((m = r2.exec(s)) !== null) add_(giaiMaThuTrongChuoi_(m[1]), giaiMaCaTrongChuoi_(m[2]));

    // "nghi t4 sang", "ban cn chieu"
    const r3 = new RegExp("(?:nghi|ban|khong\\s+lam|khong\\s+truc)\\s+(?:ngay\\s+)?" + THU_RE + "\\s+(?:ca\\s+|buoi\\s+)?" + CA_RE + "\\b", "g");
    while ((m = r3.exec(s)) !== null) add_(giaiMaThuTrongChuoi_(m[1]), giaiMaCaTrongChuoi_(m[2]));

    // "nghi tu thu 5 den chu nhat", "ban tu t3 den t5"
    const rRange = new RegExp("(?:nghi|ban|vang)\\s+tu\\s+(?:ngay\\s+)?" + THU_RE + "\\s+(?:den|toi|\\-)\\s+(?:ngay\\s+)?" + THU_RE + "\\b", "g");
    while ((m = rRange.exec(s)) !== null) {
      const d1 = giaiMaThuTrongChuoi_(m[1]);
      const d2 = giaiMaThuTrongChuoi_(m[2]);
      if (d1 >= 0 && d2 >= 0) {
        const stepEnd = d2 >= d1 ? d2 : d2 + 7;
        for (let x = d1; x <= stepEnd && x - d1 < 7; x++) {
          const dd = x % 7;
          add_(dd, 0); add_(dd, 1); add_(dd, 2); add_(dd, 3);
        }
      }
    }
  } else if (loai === "batbuoc") {
    // "co dinh toi thu 2", "bat buoc sang t6", "xep chieu t4", "truc sang cn"
    const negRe = /(?:khong|chua|nghi|ban|tranh|uu\s+tien|thich|muon)(?:\s+(?:phai|can|duoc))?\s*$/;
    const r1 = new RegExp("\\b(?:(?:co\\s+dinh|bat\\s+buoc|chac\\s+chan|phai\\s+(?:lam|truc)|xep(?:\\s+vao)?|truc|lam)\\s+)(?:ca\\s+|buoi\\s+)?" + CA_RE + "\\s+(?:ngay\\s+)?" + THU_RE + "\\b", "g");
    let m: any;
    while ((m = r1.exec(s)) !== null) {
      const truoc = s.slice(Math.max(0, m.index - 22), m.index);
      if (negRe.test(truoc)) continue;
      add_(giaiMaThuTrongChuoi_(m[2]), giaiMaCaTrongChuoi_(m[1]));
    }
    const r2 = new RegExp("\\b(?:(?:co\\s+dinh|bat\\s+buoc|chac\\s+chan|phai\\s+(?:lam|truc)|xep|truc)\\s+)" + THU_RE + "\\s+(?:ca\\s+|buoi\\s+)?" + CA_RE + "\\b", "g");
    while ((m = r2.exec(s)) !== null) {
      const truoc = s.slice(Math.max(0, m.index - 22), m.index);
      if (negRe.test(truoc)) continue;
      add_(giaiMaThuTrongChuoi_(m[1]), giaiMaCaTrongChuoi_(m[2]));
    }
  } else if (loai === "uutien") {
    const r1 = new RegExp("(?:uu\\s+tien|thich|muon\\s+(?:lam|truc))\\s+(?:ca\\s+|buoi\\s+)?" + CA_RE + "\\s+(?:ngay\\s+)?" + THU_RE + "\\b", "g");
    let m: any;
    while ((m = r1.exec(s)) !== null) add_(giaiMaThuTrongChuoi_(m[2]), giaiMaCaTrongChuoi_(m[1]));
  }
  return out;
}

export function kiemTraMenhDeNhacTenNS_(menhDeBoDau: any, ns: any, demTenCuoiOpt?: any) {
  const s = " " + String(menhDeBoDau || "") + " ";
  const escapeRe_ = (str: any) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const kTen = boDau(ns.ten_hien_thi);
  const kBD = boDau(ns.biet_danh || "");
  const kHoTen = boDau(ns.ho_ten_day_du);

  if (kTen && new RegExp("(^|[^a-z0-9])" + escapeRe_(kTen) + "([^a-z0-9]|$)").test(s)) return true;
  if (kBD && kBD !== kTen && new RegExp("(^|[^a-z0-9])" + escapeRe_(kBD) + "([^a-z0-9]|$)").test(s)) return true;
  if (kHoTen && kHoTen !== kTen && new RegExp("(^|[^a-z0-9])" + escapeRe_(kHoTen) + "([^a-z0-9]|$)").test(s)) return true;
  if (kHoTen && demTenCuoiOpt) {
    const parts = kHoTen.split(/\s+/);
    const tc = parts[parts.length - 1];
    if (tc && tc.length >= 2 && demTenCuoiOpt[tc] === 1 && new RegExp("(^|[^a-z0-9])" + escapeRe_(tc) + "([^a-z0-9]|$)").test(s)) return true;
  }
  return false;
}
