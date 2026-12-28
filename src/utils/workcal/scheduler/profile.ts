/**
 * Ghép quy tắc chung và nguyện vọng riêng thành hồ sơ điều phối từng người.
 * File tạo tự động từ thuật toán xếp ca ở File 2: KHÔNG sửa tay. Sửa bản .gs rồi chạy
 * Work-Calendar/tools/convert-scheduler.mjs và compare-scheduler.mjs để hai bên luôn cho kết quả giống hệt.
 */
import { boDau, docCauHinhQuyTacCung_, layDongQuyTacTuyChinh_, trichSoCaTuMenhDe_, giaiMaThuTrongChuoi_, giaiMaCaTrongChuoi_, trichCaCuTheTuChuoi_, kiemTraMenhDeNhacTenNS_ } from './notes';

// Doc hieu bang tham so cung (AI:AK) + ghi chu phat sinh tuy chinh (A:C)
export function phanTichQuyTacDieuPhoi_(duLieu: any) {
  const cfgCung = (duLieu && duLieu.cfgCung) || docCauHinhQuyTacCung_(null);
  const dsDong = Array.isArray(duLieu.dsDongQuyTac) ? duLieu.dsDongQuyTac : [];

  const gioCaChinh = cfgCung.gioSang || 4;
  const soCaChuanQL = Math.max(1, Math.round(((7 - cfgCung.ngayNghiTuanQL) * cfgCung.gioLam1NgayQL) / gioCaChinh));
  const soCaChuanNV = Math.max(1, Math.round(((7 - cfgCung.ngayNghiTuanNV) * cfgCung.soGio1Cong) / gioCaChinh));
  let soCaChuanTTS = cfgCung.soCaTuanTTS;
  let coGioiHanTTS = true;
  let tatCaTrua = (cfgCung.batCaTruaTuSoQL === 0);
  let batBuocCaTrua = false;
  let uuTienQLNuToi = (cfgCung.uuTienCaToiQL === "Nữ");
  let uuTienCaToiQL = cfgCung.uuTienCaToiQL; // "Nữ" | "Nam" | "Cân bằng"
  let uuTienChieuToiLienTucQL = Boolean(cfgCung.uuTienChieuToiQL);
  const ghiChuRiengTuSheetGhiChu: any = {};
  const capKhongChung: any = [];
  const capLamChung: any = [];
  const nhuCauTTSCa: any = {};
  // Co quy luat mo rong (cho cong ty quy mo lon / thu vien rule goi y)
  const flagsMoRong: any = {
    tranhToiSang: false,
    camCaGayToanBo: false,
    canBangCuoiTuan: false,
    canBangCaToi: false,
    tangCuongCuoiTuan: false,
    gioToiDaTuan: 0,
    uuTienThapTreHan: true,
    camToanTTS: false
  };

  const dsNhanSu = Array.isArray(duLieu.nhanSu) ? duLieu.nhanSu : [];
  const demTenCuoi: any = {};
  dsNhanSu.forEach((ns: any) => {
    const parts = boDau(ns.ho_ten_day_du || "").split(/\s+/).filter(Boolean);
    const tc = parts[parts.length - 1];
    if (tc) demTenCuoi[tc] = (demTenCuoi[tc] || 0) + 1;
  });

  // Doc TAT CA dong tuy chinh / da sua o cot B (so khop noi dung mau goc, KHONG bo qua idx < 8!)
  layDongQuyTacTuyChinh_(dsDong).forEach((dong: any) => {
    const rawLine = String(dong.noiDung || "") + (dong.ghiChuQL && boDau(dong.ghiChuQL) !== "mac dinh" && boDau(dong.ghiChuQL) !== "sua o cot b" ? ", " + dong.ghiChuQL : "");
    const fullText = boDau(rawLine);
    if (!fullText) return;

    // Ghi chu tuy chinh cua QL o cot B duoc uu tien ghi de tham so mac dinh
    const rawLower = rawLine.toLowerCase();
    const laTatCaTruaThuc = (/khong can truc ca trua|bo ca trua|khong xep ca trua|ngung ca trua/.test(fullText) ||
      (/tắt\s+ca\s+trưa/.test(rawLower)) ||
      (/(?:^|[\s.,;])tat\s+ca\s+trua(?=$|[\s.,;])/.test(fullText) && !/tất\s+cả\s+trưa/.test(rawLower))) &&
      !/khi du nguoi/.test(fullText);
    if (laTatCaTruaThuc) { tatCaTrua = true; batBuocCaTrua = false; }
    const phuDinhBatTrua = /khong\s+(?:can\s+|phai\s+)?(?:bat\s+buoc|bat|luon\s+truc|can\s+truc|co\s+xep)\s*ca\s+trua/.test(fullText);
    if (!phuDinhBatTrua && /luon truc ca trua|bat buoc ca trua|bat ca trua|co xep ca trua/.test(fullText)) { batBuocCaTrua = true; tatCaTrua = false; }
    if (/quan ly nam.*uu tien.*ca toi|ql nam.*uu tien.*toi/.test(fullText)) { uuTienQLNuToi = false; uuTienCaToiQL = "Nam"; }
    else if (/quan ly nu.*uu tien.*ca toi|ql nu.*uu tien.*toi/.test(fullText)) { uuTienQLNuToi = true; uuTienCaToiQL = "Nữ"; }
    else if (/ca toi.*can bang|can bang.*ca toi/.test(fullText)) { uuTienQLNuToi = false; uuTienCaToiQL = "Cân bằng"; }
    if (/(?:khong|bo|tat|ngung)\s+uu tien.*(?:2 ca|chieu.*toi).*(?:lien tuc|lien tiep|8\s*(?:h|tieng|gio))/.test(fullText)) { uuTienChieuToiLienTucQL = false; }
    else if (/uu tien.*(?:2 ca|chieu.*toi).*(?:lien tuc|lien tiep|8\s*(?:h|tieng|gio))/.test(fullText)) { uuTienChieuToiLienTucQL = true; }

    // Nhan dien cac quy luat mo rong tu thu vien rule goi y
    if (/clopening|toi hom truoc.*sang hom sau|tranh.*toi.*sang lien ke|nghi it nhat \d+\s*(?:h|gio|tieng) giua 2 ngay/.test(fullText)) flagsMoRong.tranhToiSang = true;
    if (/cam ca gay.*toan bo|khong xep ca gay.*toan bo|khong.*sang.*toi.*tat ca nhan su/.test(fullText)) flagsMoRong.camCaGayToanBo = true;
    if (/cong bang.*cuoi tuan|can bang.*cuoi tuan|xoay vong.*(?:t7|thu 7|cuoi tuan)/.test(fullText)) flagsMoRong.canBangCuoiTuan = true;
    if (/cong bang.*ca toi|can bang.*ca toi.*(?:toan bo|cung vi tri)/.test(fullText)) flagsMoRong.canBangCaToi = true;
    if (/tang cuong.*(?:cuoi tuan|cao diem)|cao diem.*t7.*cn/.test(fullText)) flagsMoRong.tangCuongCuoiTuan = true;
    if (/khong de toan tts|toi thieu 1 nhan su co kinh nghiem/.test(fullText)) flagsMoRong.camToanTTS = true;
    const mGioMax: any = fullText.match(/(?:gioi han|toi da|khong qua|<=)\s*(\d{2})\s*(?:h|gio|tieng)\s*\/\s*tuan/);
    if (mGioMax && Number(mGioMax[1]) >= 20 && Number(mGioMax[1]) <= 72) flagsMoRong.gioToiDaTuan = Number(mGioMax[1]);

    const menhDeArr = fullText.split(/[\n.;]+/).map((x: any) => x.trim()).filter(Boolean);
    menhDeArr.forEach((md: any) => {
      const laMenhDeDieuKienChung = /nhan su nao|ai duoc|ban nao|nguoi nao|neu ai|khi nhieu tts se ghi|quan ly nao|ql nao/.test(md);
      if (/quan ly dac biet|ql dac biet|khong dua vao dien truc ca|truc thay the/.test(md)) return;

      // Kiem tra nhu cau so luong TTS theo ca cu the (khong vuot qua dau phay, tranh match 'co 2 ban xin nghi'!)
      const rNeed1 = /(sang|trua|chieu|toi)\s+(thu\s*[2-7]|t[2-7]|chu\s*nhat|cn)[^,.;\n]{0,20}(?:can|it nhat|toi thieu|yeu cau)\s*(\d)\s*(?:tts|thuc tap|nguoi|ban|nv)\b/g;
      let mNeed: any;
      while ((mNeed = rNeed1.exec(md)) !== null) {
        const dN = giaiMaThuTrongChuoi_(mNeed[2]);
        const rN = giaiMaCaTrongChuoi_(mNeed[1]);
        const soN = Number(mNeed[3]);
        if (dN >= 0 && rN >= 0 && soN >= 1 && soN <= 9) nhuCauTTSCa[dN + "_" + rN] = Math.max(nhuCauTTSCa[dN + "_" + rN] || 0, soN);
      }
      const rNeed2 = /(thu\s*[2-7]|t[2-7]|chu\s*nhat|cn)\s+(?:ca\s+|buoi\s+)?(sang|trua|chieu|toi)[^,.;\n]{0,20}(?:can|it nhat|toi thieu|yeu cau)\s*(\d)\s*(?:tts|thuc tap|nguoi|ban|nv)\b/g;
      while ((mNeed = rNeed2.exec(md)) !== null) {
        const dN = giaiMaThuTrongChuoi_(mNeed[1]);
        const rN = giaiMaCaTrongChuoi_(mNeed[2]);
        const soN = Number(mNeed[3]);
        if (dN >= 0 && rN >= 0 && soN >= 1 && soN <= 9) nhuCauTTSCa[dN + "_" + rN] = Math.max(nhuCauTTSCa[dN + "_" + rN] || 0, soN);
      }

      const timTenTrongDoan_ = (doan: any) => {
        const kq: any = [];
        dsNhanSu.forEach((ns: any) => {
          if (boDau(ns.ten_hien_thi).length === 1 && !/\b(ca|buoi|sang|chieu|toi|nghi|lam|truc|uu tien|chung|tach|ghep)\b/.test(doan)) return;
          if (!laMenhDeDieuKienChung && kiemTraMenhDeNhacTenNS_(doan, ns, demTenCuoi)) {
            kq.push(boDau(ns.ten_hien_thi));
          }
        });
        return kq;
      };

      const tenTrongMd = timTenTrongDoan_(md);

      // Kiem tra cap khong lam chung / lam chung
      if (tenTrongMd.length >= 2) {
        if (/khong\s+(?:lam|truc|xep|cho|de)?\s*chung|khong\s+ghep|tach\s+|tranh\s+(?:lam|truc|xep)?\s*chung/.test(md)) {
          for (let a = 0; a < tenTrongMd.length; a++) {
            for (let b = a + 1; b < tenTrongMd.length; b++) {
              capKhongChung.push([tenTrongMd[a], tenTrongMd[b]]);
            }
          }
          return;
        }
        if (/(?:lam|truc|xep|di)\s+chung|cung\s+ca|ghep\s+/.test(md) && !/khong|tranh|tach/.test(md)) {
          for (let a = 0; a < tenTrongMd.length; a++) {
            for (let b = a + 1; b < tenTrongMd.length; b++) {
              capLamChung.push([tenTrongMd[a], tenTrongMd[b]]);
            }
          }
          return;
        }
      }

      // Neu co nhieu nguoi trong 1 menh de cach nhau bang dau phay (VD: "An nghi sang t4, Binh nghi chieu t5") -> tach theo dau phay de KHONG gan nham lan nhau!
      const subParts = (tenTrongMd.length >= 2 && md.includes(","))
        ? md.split(",").map((x: any) => x.trim()).filter(Boolean)
        : [md];
      let daGanChoCaNhan = false;
      subParts.forEach((sp: any) => {
        const names = subParts.length === 1 ? tenTrongMd : timTenTrongDoan_(sp);
        names.forEach((k: any) => {
          if (!ghiChuRiengTuSheetGhiChu[k]) ghiChuRiengTuSheetGhiChu[k] = [];
          ghiChuRiengTuSheetGhiChu[k].push(sp);
          daGanChoCaNhan = true;
        });
      });

      if (!daGanChoCaNhan && !laMenhDeDieuKienChung && /\b(tts|thuc tap)\b/.test(md)) {
        const so = trichSoCaTuMenhDe_(md);
        if (so && so >= 1 && so <= 14) soCaChuanTTS = so;
      }
    });
  });

  return {
    cfgCung: cfgCung,
    soCaChuanTTS: soCaChuanTTS,
    coGioiHanTTS: coGioiHanTTS,
    soCaChuanQL: soCaChuanQL,
    soCaToiDaQL: soCaChuanQL,
    soCaChuanNV: soCaChuanNV,
    ngayNghiTuanQL: cfgCung.ngayNghiTuanQL,
    ngayNghiTuanNV: cfgCung.ngayNghiTuanNV,
    batCaTruaTuSoQL: cfgCung.batCaTruaTuSoQL,
    tatCaTrua: tatCaTrua,
    batBuocCaTrua: batBuocCaTrua,
    uuTienQLNuToi: uuTienQLNuToi,
    uuTienCaToiQL: uuTienCaToiQL,
    uuTienChieuToiLienTucQL: uuTienChieuToiLienTucQL,
    dsTenQLDacBiet: [], // Khong hardcode ten tu ghi chu; dieu khien 100% bang cot AF!
    ghiChuRiengTuSheetGhiChu: ghiChuRiengTuSheetGhiChu,
    capKhongChung: capKhongChung,
    capLamChung: capLamChung,
    nhuCauTTSCa: nhuCauTTSCa,
    flagsMoRong: flagsMoRong
  };
}

export function phanTichNguyenVongCaNhan_(ns: any, qtChung: any, soLuongQLThuong: any) {
  const k = boDau(ns.ten_hien_thi);
  const themTuGhiChu = (qtChung.ghiChuRiengTuSheetGhiChu[k] || []).join(". ");
  const g = boDau((ns.ghi_chu_rieng || "") + (themTuGhiChu ? ". " + themTuGhiChu : ""));

  // Loai bo cum tu kem ten thu truoc khi xet cam/chi theo loai ca ca tuan (tranh "nghi sang thu 4" -> cam sang ca tuan!)
  const thuReSrc = "(?:thu\\s*[2-7]|t[2-7]|chu\\s*nhat|cn)";
  const coLoaiCaChung_ = (pattern: any) => {
    const re = new RegExp(pattern.source, "g");
    let m: any;
    while ((m = re.exec(g)) !== null) {
      const truoc = g.slice(Math.max(0, m.index - 16), m.index);
      const sau = g.slice(m.index + m[0].length, m.index + m[0].length + 16);
      if (new RegExp(thuReSrc + "\\s*(?:chi|khong|nghi|ban|em|chiu|se)?\\s*$").test(truoc)) continue;
      if (new RegExp("^\\s*(?:ngay\\s+)?" + thuReSrc + "\\b").test(sau)) continue;
      return true;
    }
    return false;
  };
  const chiSang = coLoaiCaChung_(/chi lam (?:ca |buoi )?sang|chi truc (?:ca |buoi )?sang/);
  const chiChieu = coLoaiCaChung_(/chi lam (?:ca |buoi )?chieu|chi truc (?:ca |buoi )?chieu/);
  const chiToi = coLoaiCaChung_(/chi lam (?:ca |buoi )?toi|chi truc (?:ca |buoi )?toi/);

  const camSangLe = coLoaiCaChung_(/khong lam (?:ca |buoi )?sang|khong truc (?:ca |buoi )?sang|ban (?:ca |buoi )?sang|nghi (?:ca |buoi )?sang/);
  const camChieuLe = coLoaiCaChung_(/khong lam (?:ca |buoi )?chieu|khong truc (?:ca |buoi )?chieu|ban (?:ca |buoi )?chieu|nghi (?:ca |buoi )?chieu/);
  const camToiLe = coLoaiCaChung_(/khong lam (?:ca |buoi )?toi|khong truc (?:ca |buoi )?toi|ban (?:ca |buoi )?toi|nghi (?:ca |buoi )?toi/);

  const caCamRieng: any = {};
  trichCaCuTheTuChuoi_(g, "cam").forEach((it: any) => { caCamRieng[it.key] = true; });
  const caBatBuoc: any = {};
  trichCaCuTheTuChuoi_(g, "batbuoc").forEach((it: any) => { caBatBuoc[it.key] = true; });
  const caUuTien: any = {};
  trichCaCuTheTuChuoi_(g, "uutien").forEach((it: any) => { caUuTien[it.key] = true; });

  const ngayCam: any = {};
  const mapThuRegex = [
    [/(?:nghi|ban|vang)\s+(?:ca\s+)?(?:ngay\s+)?(?:thu 2|t2)\b/, 0],
    [/(?:nghi|ban|vang)\s+(?:ca\s+)?(?:ngay\s+)?(?:thu 3|t3)\b/, 1],
    [/(?:nghi|ban|vang)\s+(?:ca\s+)?(?:ngay\s+)?(?:thu 4|t4)\b/, 2],
    [/(?:nghi|ban|vang)\s+(?:ca\s+)?(?:ngay\s+)?(?:thu 5|t5)\b/, 3],
    [/(?:nghi|ban|vang)\s+(?:ca\s+)?(?:ngay\s+)?(?:thu 6|t6)\b/, 4],
    [/(?:nghi|ban|vang)\s+(?:ca\s+)?(?:ngay\s+)?(?:thu 7|t7)\b/, 5],
    [/(?:nghi|ban|vang)\s+(?:ca\s+)?(?:ngay\s+)?(?:chu nhat|cn)\b/, 6]
  ];
  mapThuRegex.forEach((pair: any) => {
    const m: any = g.match(pair[0]);
    if (m) {
      // Neu ngay sau thu co ten ca ("nghi t4 sang") thi chi cam ca do, khong cam ca ngay
      const sau = g.slice(m.index + m[0].length, m.index + m[0].length + 14);
      if (!/^\s+(?:ca\s+|buoi\s+)?(?:sang|trua|chieu|toi)\b/.test(sau)) {
        ngayCam[pair[1]] = true;
      }
    }
  });
  if (/nghi cuoi tuan/.test(g)) {
    ngayCam[5] = true;
    ngayCam[6] = true;
  }

  let mucTieuCa = 5;
  let maxCa = 5;

  if (ns.la_ql_dac_biet) {
    mucTieuCa = 0;
    maxCa = 4; // Chi phu giup/truc thay ca khong co QL thuong (toi da 1 ca/ngay)
  } else if (ns.nhom_vai_tro === "QL") {
    mucTieuCa = qtChung.soCaChuanQL || 12;
    maxCa = qtChung.soCaToiDaQL || 12;
  } else if (ns.nhom_vai_tro === "IN_AN" || ns.nhom_vai_tro === "NV") {
    mucTieuCa = qtChung.soCaChuanNV || 12;
    maxCa = qtChung.soCaChuanNV || 12;
  } else {
    mucTieuCa = qtChung.soCaChuanTTS;
    maxCa = qtChung.soCaChuanTTS;
  }

  let soCaRieng: any = null;
  if (!ns.la_ql_dac_biet) {
    g.split(/[.;,\n]+/).forEach((md: any) => {
      const so = trichSoCaTuMenhDe_(md);
      if (so && so >= 1 && so <= 14) soCaRieng = so;
    });
    // Ho tro them truong hop viet ngan trong ghi chu File 1 nhu "2 a" / "chi lam 2"
    if (soCaRieng === null) {
      const mShort: any = g.match(/(?:chi lam|muon lam|toi da|dang ky)\s*(\d{1,2})\s*(?:ca|buoi|a)\b/);
      if (mShort) {
        const s2 = Number(mShort[1]);
        if (s2 >= 1 && s2 <= 14) soCaRieng = s2;
      }
    }
    if (soCaRieng !== null) {
      mucTieuCa = soCaRieng;
      maxCa = soCaRieng;
    }
    // Neu nhan su da duoc Quan ly duyet nghi vuot dinh muc -> ha mucTieuCa/maxCa theo so ca thuc te con ranh
    if (ns.duoc_duyet_nghi_vuot_dinh_muc) {
      let soCaRanhToiDa = 0;
      for (let d = 0; d < 7; d++) {
        if (ngayCam[d]) continue;
        const mn = ns._ma_nghi || {};
        const ranhNgay = (!mn[d + "_0"] ? 1 : 0) + (!mn[d + "_2"] ? 1 : 0) + (!mn[d + "_3"] ? 1 : 0);
        soCaRanhToiDa += Math.min(2, ranhNgay);
      }
      if (soCaRanhToiDa < mucTieuCa) mucTieuCa = soCaRanhToiDa;
      if (soCaRanhToiDa < maxCa) maxCa = soCaRanhToiDa;
    }
  }

  return {
    uuTienSang: chiSang || /uu tien (ca )?sang|thich (ca )?sang/.test(g),
    uuTienChieu: chiChieu || /uu tien (ca )?chieu|thich (ca )?chieu/.test(g),
    uuTienToi: chiToi || /uu tien (ca )?toi|thich (ca )?toi/.test(g),
    camSang: camSangLe || ((chiChieu || chiToi) && !chiSang),
    camTrua: coLoaiCaChung_(/khong lam (?:ca |buoi )?trua|khong truc (?:ca |buoi )?trua|ban (?:ca |buoi )?trua|nghi (?:ca |buoi )?trua/),
    camChieu: camChieuLe || ((chiSang || chiToi) && !chiChieu),
    camToi: camToiLe || ((chiSang || chiChieu) && !chiToi),
    ngayCam: ngayCam,
    caCamRieng: caCamRieng,
    caBatBuoc: caBatBuoc,
    caUuTien: caUuTien,
    mucTieuCa: mucTieuCa,
    maxCa: maxCa,
    coNoteSoCaRieng: soCaRieng !== null
  };
}

// Tron rang buoc JSON do AI (Cloud hoac Ollama PC) trich xuat vao ho so dieu phoi truoc khi chay thuat toan toi uu
export function apDungRangBuocTuAI_(qtChung: any, dsNS: any, aiRules: any) {
  if (!aiRules || typeof aiRules !== "object") return;
  const demTenCuoiAI: any = {};
  dsNS.forEach((x: any) => {
    const parts = boDau(x.ho_ten_day_du || "").split(/\s+/).filter(Boolean);
    const tc = parts[parts.length - 1];
    if (tc) demTenCuoiAI[tc] = (demTenCuoiAI[tc] || 0) + 1;
  });
  const timNS_ = (ten: any) => {
    const q = boDau(ten || "").replace(/\s+/g, " ").trim();
    if (!q) return null;
    let f = dsNS.find((x: any) => boDau(x.ten_hien_thi) === q || boDau(x.biet_danh || "") === q || boDau(x.ho_ten_day_du || "") === q);
    if (f) return f;
    if (demTenCuoiAI[q] === 1) {
      return dsNS.find((x: any) => {
        const parts = boDau(x.ho_ten_day_du || "").split(/\s+/).filter(Boolean);
        return parts[parts.length - 1] === q;
      }) || null;
    }
    return null;
  };
  const ts = aiRules.tham_so_ghi_de;
  if (ts && typeof ts === "object") {
    if (Number(ts.soCaTuanTTS) >= 1 && Number(ts.soCaTuanTTS) <= 14) {
      qtChung.soCaChuanTTS = Number(ts.soCaTuanTTS);
      dsNS.forEach((ns: any) => {
        if (ns.nhom_vai_tro === "TTS" && ns._nv && !ns._nv.coNoteSoCaRieng) {
          ns._nv.mucTieuCa = qtChung.soCaChuanTTS;
          ns._nv.maxCa = qtChung.soCaChuanTTS;
        }
      });
    }
    if (ts.tatCaTrua === true) { qtChung.tatCaTrua = true; qtChung.batBuocCaTrua = false; }
    else if (ts.batBuocCaTrua === true) { qtChung.batBuocCaTrua = true; qtChung.tatCaTrua = false; }
    if (typeof ts.uuTienChieuToiQL === "boolean") { qtChung.uuTienChieuToiLienTucQL = ts.uuTienChieuToiQL; }
    if (typeof ts.uuTienCaToiQL === "string" && ts.uuTienCaToiQL.trim()) {
      const u = boDau(ts.uuTienCaToiQL);
      if (u.includes("nam")) { qtChung.uuTienCaToiQL = "Nam"; qtChung.uuTienQLNuToi = false; }
      else if (u.includes("nu")) { qtChung.uuTienCaToiQL = "Nữ"; qtChung.uuTienQLNuToi = true; }
      else if (u.includes("can bang")) { qtChung.uuTienCaToiQL = "Cân bằng"; qtChung.uuTienQLNuToi = false; }
    }
  }
  (Array.isArray(aiRules.cam_ngay) ? aiRules.cam_ngay : []).forEach((it: any) => {
    const ns = timNS_(it && it.ten);
    const d = giaiMaThuTrongChuoi_(it && it.thu);
    if (ns && ns._nv && d >= 0) ns._nv.ngayCam[d] = true;
  });
  (Array.isArray(aiRules.cam_ca) ? aiRules.cam_ca : []).forEach((it: any) => {
    const ns = timNS_(it && it.ten);
    const d = giaiMaThuTrongChuoi_(it && it.thu);
    const r = giaiMaCaTrongChuoi_(it && it.ca);
    if (ns && ns._nv && d >= 0 && r >= 0) ns._nv.caCamRieng[d + "_" + r] = true;
  });
  (Array.isArray(aiRules.bat_buoc_ca) ? aiRules.bat_buoc_ca : []).forEach((it: any) => {
    const ns = timNS_(it && it.ten);
    const d = giaiMaThuTrongChuoi_(it && it.thu);
    const r = giaiMaCaTrongChuoi_(it && it.ca);
    if (ns && ns._nv && d >= 0 && r >= 0) ns._nv.caBatBuoc[d + "_" + r] = true;
  });
  (Array.isArray(aiRules.uu_tien_ca) ? aiRules.uu_tien_ca : []).forEach((it: any) => {
    const ns = timNS_(it && it.ten);
    const d = giaiMaThuTrongChuoi_(it && it.thu);
    const r = giaiMaCaTrongChuoi_(it && it.ca);
    if (ns && ns._nv && d >= 0 && r >= 0) ns._nv.caUuTien[d + "_" + r] = true;
  });
  (Array.isArray(aiRules.cam_loai_ca) ? aiRules.cam_loai_ca : []).forEach((it: any) => {
    const ns = timNS_(it && it.ten);
    const r = giaiMaCaTrongChuoi_(it && it.ca);
    if (ns && ns._nv) {
      if (r === 0) ns._nv.camSang = true;
      else if (r === 1) ns._nv.camTrua = true;
      else if (r === 2) ns._nv.camChieu = true;
      else if (r === 3) ns._nv.camToi = true;
    }
  });
  (Array.isArray(aiRules.uu_tien_loai_ca) ? aiRules.uu_tien_loai_ca : []).forEach((it: any) => {
    const ns = timNS_(it && it.ten);
    const r = giaiMaCaTrongChuoi_(it && it.ca);
    if (ns && ns._nv) {
      if (r === 0) ns._nv.uuTienSang = true;
      else if (r === 1) ns._nv.uuTienTrua = true;
      else if (r === 2) ns._nv.uuTienChieu = true;
      else if (r === 3) ns._nv.uuTienToi = true;
    }
  });
  (Array.isArray(aiRules.so_ca_rieng) ? aiRules.so_ca_rieng : []).forEach((it: any) => {
    const ns = timNS_(it && it.ten);
    const rawSo = it && it.so_ca;
    if (rawSo === null || rawSo === undefined || rawSo === "" || typeof rawSo === "boolean") return;
    const so = Number(rawSo);
    if (ns && ns._nv && !ns.la_ql_dac_biet && isFinite(so) && so >= 0 && so <= 14) {
      ns._nv.mucTieuCa = so;
      ns._nv.maxCa = so;
      ns._nv.coNoteSoCaRieng = true;
    }
  });
  (Array.isArray(aiRules.khong_lam_chung) ? aiRules.khong_lam_chung : []).forEach((pair: any) => {
    if (!Array.isArray(pair) || pair.length < 2) return;
    const a = timNS_(pair[0]); const b = timNS_(pair[1]);
    if (a && b && a !== b) qtChung.capKhongChung.push([boDau(a.ten_hien_thi), boDau(b.ten_hien_thi)]);
  });
  (Array.isArray(aiRules.lam_chung) ? aiRules.lam_chung : []).forEach((pair: any) => {
    if (!Array.isArray(pair) || pair.length < 2) return;
    const a = timNS_(pair[0]); const b = timNS_(pair[1]);
    if (a && b && a !== b) qtChung.capLamChung.push([boDau(a.ten_hien_thi), boDau(b.ten_hien_thi)]);
  });
  (Array.isArray(aiRules.nhu_cau_tts) ? aiRules.nhu_cau_tts : []).forEach((it: any) => {
    const d = giaiMaThuTrongChuoi_(it && it.thu);
    const r = giaiMaCaTrongChuoi_(it && it.ca);
    const so = Number(it && it.so_nguoi);
    if (d >= 0 && r >= 0 && so >= 1 && so <= 9) {
      qtChung.nhuCauTTSCa[d + "_" + r] = Math.max(qtChung.nhuCauTTSCa[d + "_" + r] || 0, so);
    }
  });
}

export function xayDungHoSoDieuPhoiNhanSu_(duLieu: any) {
  const qtChung = phanTichQuyTacDieuPhoi_(duLieu);

  // Loai bo hoan toan KHONG_TRUC (VD: Chu cua hang khi o AF de trong)
  // QL_DAC_BIET duoc xac dinh 100% bang cot AF ("Xac dinh co truc ca hay khong") - khong can chu "Quan ly", khong hardcode ten!
  const dsCoPhanLoai = (duLieu.nhanSu || [])
    .filter((ns: any) => ns.che_do_truc_ca !== "KHONG_TRUC")
    .map((ns: any) => {
      const laDB = Boolean(ns.che_do_truc_ca === "QL_DAC_BIET" || ns.la_ql_dac_biet);
      return Object.assign({}, ns, {
        la_ql_dac_biet: laDB,
        nhom_vai_tro: laDB ? "QL" : ns.nhom_vai_tro,
        vi_tri_tat: laDB ? "QL" : ns.vi_tri_tat,
        tu_file_1: true
      });
    });

  const soLuongQLThuong = dsCoPhanLoai.filter((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet).length;
  const dsNS = dsCoPhanLoai.map((ns: any) => Object.assign({}, ns, {
    _nv: phanTichNguyenVongCaNhan_(ns, qtChung, soLuongQLThuong),
    _soCa: 0,
    _caTheoNgay: [0, 0, 0, 0, 0, 0, 0]
  }));
  if (duLieu && duLieu._aiRules) {
    apDungRangBuocTuAI_(qtChung, dsNS, duLieu._aiRules);
  }
  const dsQLDacBietFull = dsNS.filter((x: any) => x.la_ql_dac_biet);

  return { qtChung: qtChung, dsNS: dsNS, dsQLDacBiet: dsQLDacBietFull };
}

// Tinh chinh xac ngay nao DUOC PHEP dieu Quan ly dac biet truc thay 1 ca:
// QUY TAC CUNG: Moi QL thuong chi duoc nghi tron toi da 1 ngay/tuan! Neu xin nghi tron >=2 ngay -> Chi duyet thay 1 ngay, KHONG dieu GD/QL dac biet di lam thay nhieu ngay!
export function tinhKeHoachThayTheQLDacBiet_(dsQLThuong: any, dsQLDacBiet: any) {
  const tenThu = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const ngayDuocQLDBThay: any = {};
  const canhBaoVuotNghi: any = [];
  const tenDB = (dsQLDacBiet || []).map((x: any) => x.ten_hien_thi).join("/") || "Quản lý đặc biệt";

  (dsQLThuong || []).forEach((ql: any) => {
    const dsNgayNghiTron: any = [];
    for (let d = 0; d < 7; d++) {
      const nghiCa3 = Boolean(ql._ma_nghi && ql._ma_nghi[d + "_0"] && ql._ma_nghi[d + "_2"] && ql._ma_nghi[d + "_3"]);
      const camCaNgay = Boolean(ql._nv && ql._nv.ngayCam && ql._nv.ngayCam[d]);
      if (nghiCa3 || camCaNgay) dsNgayNghiTron.push(d);
    }
    if (dsNgayNghiTron.length >= 1) {
      ngayDuocQLDBThay[dsNgayNghiTron[0]] = true;
    }
    if (dsNgayNghiTron.length >= 2) {
      if (ql.duoc_duyet_nghi_vuot_dinh_muc) {
        // Da duoc Quan ly duyet CO -> cho phep QL dac biet truc thay tat ca cac ngay nghi tron da duyet!
        dsNgayNghiTron.forEach((d: any) => { ngayDuocQLDBThay[d] = true; });
      } else {
        const ngayBiTuChoi = dsNgayNghiTron.slice(1).map((x: any) => tenThu[x]).join(", ");
        canhBaoVuotNghi.push(
          "Quy định QL nghỉ trọn tối đa 1 ngày/tuần: " + ql.ten_hien_thi + " xin nghỉ trọn " + dsNgayNghiTron.length +
          " ngày (" + dsNgayNghiTron.map((x: any) => tenThu[x]).join(", ") + ")" +
          (ql.dang_cho_duyet_vuot_dinh_muc ? " [CHƯA DUYỆT CÓ trong sheet 'ghi chú']" : "") +
          " -> Chỉ bố trí " + tenDB + " trực thay 1 ca ngày " + tenThu[dsNgayNghiTron[0]] + ", KHÔNG điều trực thay ngày " + ngayBiTuChoi
        );
      }
    }
  });

  return { ngayDuocQLDBThay: ngayDuocQLDBThay, canhBaoVuotNghi: canhBaoVuotNghi };
}
