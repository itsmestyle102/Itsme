/**
 * Xếp thử 120 kịch bản, chấm điểm, chọn lịch tốt nhất.
 * File tạo tự động từ thuật toán xếp ca ở File 2: KHÔNG sửa tay. Sửa bản .gs rồi chạy
 * Work-Calendar/tools/convert-scheduler.mjs và compare-scheduler.mjs để hai bên luôn cho kết quả giống hệt.
 */
import { boDau } from './notes';
import { xayDungHoSoDieuPhoiNhanSu_ } from './profile';
import { sapXepNhuV8_ } from './sort-v8';

export function kiemTraHopLeXepCa_(ns: any, r: any, d: any, grid: any, gioiHanCaChinhNgay?: any, boQuaMaxCa?: any) {
  if (ns._ma_nghi && ns._ma_nghi[d + "_" + r]) return false;
  if (ns._nv && ns._nv.ngayCam && ns._nv.ngayCam[d]) return false;
  if (ns._nv && ns._nv.caCamRieng && ns._nv.caCamRieng[d + "_" + r]) return false;
  if (!boQuaMaxCa && ns._nv && ns._soCa >= ns._nv.maxCa) return false;
  if (grid[r][d].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi)) return false;

  const maxNgay = gioiHanCaChinhNgay || 2;
  const caChinhTrongNgay = [0, 2, 3].filter((ca: any) => grid[ca][d].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi)).length;
  if (r !== 1 && caChinhTrongNgay >= maxNgay) return false;

  if (ns._nv) {
    if (r === 0 && ns._nv.camSang) return false;
    if (r === 1 && ns._nv.camTrua) return false;
    if (r === 2 && ns._nv.camChieu) return false;
    if (r === 3 && ns._nv.camToi) return false;
  }
  return true;
}

export function taoPrngCoDinh_(seed: any) {
  let s = (seed || 1234567) >>> 0;
  return function() {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function chamDiemLichUngVien_(grid: any, dsQLThuong: any, dsQLDacBiet: any, dsTTS: any, dsInAn: any, qtChung: any, offDaysMap: any) {
  const cfg = qtChung.cfgCung || { ngayNghiTuanQL: 1, uuTienCaToiQL: "Nữ", uuTienChieuToiQL: true, batCaTruaTuSoQL: 3, gioSang: 4, gioTrua: 2, gioChieu: 4, gioToi: 4 };
  const flags = qtChung.flagsMoRong || {};
  const gio4 = [cfg.gioSang || 4, cfg.gioTrua || 2, cfg.gioChieu || 4, cfg.gioToi || 4];
  const ngayNghiToiThieu = Math.floor(cfg.ngayNghiTuanQL || 0);
  let diem = 0;

  const demNS: any = {};
  const init_ = (ns: any) => {
    demNS[ns.ten_hien_thi] = { soCa: 0, soCaChinh: 0, soCaToi: 0, soCaCuoiTuan: 0, soGio: 0, soNgayLam: 0, caGay: 0, quaTaiNgay: 0, hopNV: 0, ngayLam: [] };
  };
  dsQLThuong.forEach(init_); dsQLDacBiet.forEach(init_); dsTTS.forEach(init_); dsInAn.forEach(init_);

  let minTTS = 999, maxTTS = 0;
  for (let d = 0; d < 7; d++) {
    const caCuaNguoi: any = {};
    [0, 1, 2, 3].forEach((r: any) => {
      const cell = grid[r][d];
      if (r !== 1) {
        if (cell.length === 0) diem -= 3000;
        if (!cell.some((x: any) => x.nhom_vai_tro === "QL")) diem -= 1200;
        const ttsCnt = cell.filter((x: any) => x.nhom_vai_tro === "TTS").length;
        if (ttsCnt < minTTS) minTTS = ttsCnt;
        if (ttsCnt > maxTTS) maxTTS = ttsCnt;
        const canTTS = (qtChung.nhuCauTTSCa && qtChung.nhuCauTTSCa[d + "_" + r]) || 0;
        if (canTTS > 0 && ttsCnt < canTTS) diem -= (canTTS - ttsCnt) * 900;
      }
      const keysInCell: any = {};
      cell.forEach((ns: any) => {
        keysInCell[boDau(ns.ten_hien_thi)] = true;
        if (ns._ma_nghi && ns._ma_nghi[d + "_" + r]) diem -= 15000;
        if (ns._nv && ns._nv.ngayCam && ns._nv.ngayCam[d]) diem -= 15000;
        if (ns._nv && ns._nv.caCamRieng && ns._nv.caCamRieng[d + "_" + r]) diem -= 15000;
        const heSoNV = ns.la_uu_tien_nghi_som ? 2.5 : (ns.la_tre_han ? 0.15 : 1); // Uu tien cao nhat cho nguoi dang ky truoc (>=2 tuan), thap nhat cho nguoi tre han!
        if (ns._nv && ns._nv.caUuTien && ns._nv.caUuTien[d + "_" + r]) diem += 120 * heSoNV;
        const st = demNS[ns.ten_hien_thi];
        if (!st) return;
        st.soCa++;
        if (r !== 1) st.soCaChinh++;
        if (r === 3) st.soCaToi++;
        if (d === 5 || d === 6) st.soCaCuoiTuan++;
        st.soGio += gio4[r];
        if (ns._nv) {
          if ((r === 0 && ns._nv.uuTienSang) || (r === 2 && ns._nv.uuTienChieu) || (r === 3 && ns._nv.uuTienToi)) st.hopNV += heSoNV;
          if ((r === 0 && ns._nv.camSang) || (r === 2 && ns._nv.camChieu) || (r === 3 && ns._nv.camToi)) diem -= 8000;
        }
        // Quy luat tranh "clopening" (lam Toi hom truoc + Sang hom sau)
        if (flags.tranhToiSang && r === 0 && d > 0 && grid[3][d - 1].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi)) {
          diem -= 280;
        }
        if (!caCuaNguoi[ns.ten_hien_thi]) caCuaNguoi[ns.ten_hien_thi] = [];
        caCuaNguoi[ns.ten_hien_thi].push(r);
      });
      (qtChung.capKhongChung || []).forEach((p: any) => {
        if (keysInCell[p[0]] && keysInCell[p[1]]) diem -= 4000;
      });
      (qtChung.capLamChung || []).forEach((p: any) => {
        if (keysInCell[p[0]] && keysInCell[p[1]]) diem += 220;
      });
    });
    Object.keys(caCuaNguoi).forEach((ten: any) => {
      const arr = caCuaNguoi[ten];
      const st = demNS[ten];
      st.soNgayLam++;
      const chinh = arr.filter((r: any) => r !== 1);
      if (chinh.length > 2) st.quaTaiNgay++;
      if (chinh.includes(0) && chinh.includes(3) && !chinh.includes(2)) st.caGay++;
      // Phat QL dac biet neu phai truc > 1 ca/ngay
      if (dsQLDacBiet.some((db: any) => db.ten_hien_thi === ten) && chinh.length > 1) diem -= 500;
    });
  }

  let qlMin = 999, qlMax = 0;
  let toiNu = 0, nNu = 0, toiNam = 0, nNam = 0;
  dsQLThuong.forEach((ql: any) => {
    const st = demNS[ql.ten_hien_thi];
    if (st.soCaChinh > ql._nv.maxCa) diem -= (st.soCaChinh - ql._nv.maxCa) * 900;
    if (st.soCaChinh < ql._nv.mucTieuCa) diem -= (ql._nv.mucTieuCa - st.soCaChinh) * 450;
    const ngayNghi = 7 - st.soNgayLam;
    if (ngayNghi < ngayNghiToiThieu) diem -= (ngayNghiToiThieu - ngayNghi) * 700;
    diem -= st.caGay * 600;
    diem -= st.quaTaiNgay * 1500;
    if (!ql.duoc_duyet_nghi_vuot_dinh_muc) {
      if (st.soCa < qlMin) qlMin = st.soCa;
      if (st.soCa > qlMax) qlMax = st.soCa;
    }
    const gt = boDau(ql.gioi_tinh);
    if (gt.includes("nu")) { toiNu += st.soCaToi; nNu++; }
    else if (gt.includes("nam")) { toiNam += st.soCaToi; nNam++; }
  });
  if (dsQLThuong.length >= 2 && qlMin <= qlMax) diem -= (qlMax - qlMin) * 40;
  if (nNu > 0 && nNam > 0) {
    const avgNu = toiNu / nNu, avgNam = toiNam / nNam;
    const utToi = qtChung.uuTienCaToiQL || cfg.uuTienCaToiQL;
    if (utToi === "Nữ") diem += (avgNu > avgNam ? 120 : (avgNu === avgNam ? -20 : -150));
    else if (utToi === "Nam") diem += (avgNam > avgNu ? 120 : (avgNam === avgNu ? -20 : -150));
  }
  if (qtChung.uuTienChieuToiLienTucQL) {
    dsQLThuong.forEach((ql: any) => {
      for (let d = 0; d < 7; d++) {
        if (grid[2][d].some((x: any) => x.ten_hien_thi === ql.ten_hien_thi) && grid[3][d].some((x: any) => x.ten_hien_thi === ql.ten_hien_thi)) {
          diem += 35;
        }
      }
    });
  }

  dsQLDacBiet.forEach((db: any) => {
    const st = demNS[db.ten_hien_thi];
    diem -= st.soCa * 30; // Uu tien QL thuong ganh truoc, QL dac biet chi phu khi thieu
  });

  dsTTS.forEach((tts: any) => {
    const st = demNS[tts.ten_hien_thi];
    if (st.soCa > tts._nv.maxCa) diem -= (st.soCa - tts._nv.maxCa) * 800;
    if (st.soCa < tts._nv.mucTieuCa) diem -= (tts._nv.mucTieuCa - st.soCa) * 350;
    diem -= st.caGay * (flags.camCaGayToanBo ? 500 : 25);
    diem -= st.quaTaiNgay * 500;
    diem += st.hopNV * 20;
    // Uu tien TTS 1 ca/ngay (it ngay lam 2 ca)
    const soNgayKep = Math.max(0, st.soCa - st.soNgayLam);
    diem -= soNgayKep * 15;
  });
  if (dsTTS.length > 0 && minTTS < 999) {
    diem -= (maxTTS - minTTS) * 140; // Chia deu TTS giua 21 ca chinh!
  }
  // Cham diem cac quy luat mo rong (cong ty quy mo lon)
  if (flags.gioToiDaTuan > 0) {
    dsQLThuong.concat(dsTTS, dsInAn).forEach((ns: any) => {
      const st = demNS[ns.ten_hien_thi];
      if (st && st.soGio > flags.gioToiDaTuan) diem -= (st.soGio - flags.gioToiDaTuan) * 180;
    });
  }
  if (flags.canBangCuoiTuan && dsQLThuong.length >= 2) {
    const ctArr = dsQLThuong.map((q: any) => demNS[q.ten_hien_thi].soCaCuoiTuan);
    diem -= (Math.max.apply(null, ctArr) - Math.min.apply(null, ctArr)) * 90;
  }
  if (flags.canBangCaToi && dsTTS.length >= 2) {
    const tArr = dsTTS.map((q: any) => demNS[q.ten_hien_thi].soCaToi);
    diem -= (Math.max.apply(null, tArr) - Math.min.apply(null, tArr)) * 55;
  }
  if (flags.tangCuongCuoiTuan) {
    [[4, 3], [5, 0], [5, 2], [5, 3], [6, 0], [6, 2], [6, 3]].forEach((pair: any) => {
      const ttsCnt = grid[pair[1]][pair[0]].filter((x: any) => x.nhom_vai_tro === "TTS").length;
      if (ttsCnt >= 2) diem += 60;
      else if (ttsCnt === 0) diem -= 80;
    });
  }
  if (flags.camToanTTS) {
    for (let d = 0; d < 7; d++) {
      [0, 2, 3].forEach((r: any) => {
        const cell = grid[r][d];
        if (cell.length > 0 && cell.every((x: any) => x.nhom_vai_tro === "TTS")) diem -= 1500;
      });
    }
  }
  dsQLThuong.concat(dsQLDacBiet, dsTTS, dsInAn).forEach((ns: any) => {
    const bb = (ns._nv && ns._nv.caBatBuoc) || {};
    Object.keys(bb).forEach((key: any) => {
      const parts = key.split("_");
      const dB = Number(parts[0]); const rB = Number(parts[1]);
      if (dB >= 0 && rB >= 0 && !grid[rB][dB].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi)) {
        diem -= 6000;
      }
    });
  });
  return diem;
}

export function chayMotKichBanXepCa_(duLieu: any, seed: any) {
  const rng = taoPrngCoDinh_(seed);
  const hoSo = xayDungHoSoDieuPhoiNhanSu_(duLieu);
  const qtChung = hoSo.qtChung;
  const cfg = qtChung.cfgCung || { ngayNghiTuanQL: 1, uuTienCaToiQL: "Nữ", uuTienChieuToiQL: true, batCaTruaTuSoQL: 3 };
  const dsNS = hoSo.dsNS;
  const dsQLDacBiet = hoSo.dsQLDacBiet || [];
  const grid: any = [0, 1, 2, 3].map(() => [0, 1, 2, 3, 4, 5, 6].map(() => []));

  const ghi_ = (ns: any, r: any, d: any) => {
    if (grid[r][d].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi)) return false;
    grid[r][d].push(ns);
    ns._soCa += 1;
    ns._caTheoNgay[d] += 1;
    return true;
  };
  const hopLeQL_ = (ns: any, r: any, d: any) => {
    if (ns._ma_nghi && ns._ma_nghi[d + "_" + r]) return false;
    if (ns._nv && ns._nv.ngayCam && ns._nv.ngayCam[d]) return false;
    if (ns._nv && ns._nv.caCamRieng && ns._nv.caCamRieng[d + "_" + r]) return false;
    if (ns._nv && ((r === 0 && ns._nv.camSang) || (r === 2 && ns._nv.camChieu) || (r === 3 && ns._nv.camToi))) return false;
    return true;
  };
  const coViPhamKhongChung_ = (ns: any, r: any, d: any) => {
    const k = boDau(ns.ten_hien_thi);
    return (qtChung.capKhongChung || []).some((p: any) => {
      const other = p[0] === k ? p[1] : (p[1] === k ? p[0] : "");
      return other && grid[r][d].some((x: any) => boDau(x.ten_hien_thi) === other);
    });
  };
  const coBanLamChung_ = (ns: any, r: any, d: any) => {
    const k = boDau(ns.ten_hien_thi);
    return (qtChung.capLamChung || []).some((p: any) => {
      const other = p[0] === k ? p[1] : (p[1] === k ? p[0] : "");
      return other && grid[r][d].some((x: any) => boDau(x.ten_hien_thi) === other);
    });
  };

  // 0. Dat truoc cac ca bat buoc (tu ghi chu cot B hoac AI phan tich) neu khong vuong dau X / cam ca
  dsNS.forEach((ns: any) => {
    const bb = (ns._nv && ns._nv.caBatBuoc) || {};
    Object.keys(bb).forEach((key: any) => {
      const parts = key.split("_");
      const dB = Number(parts[0]); const rB = Number(parts[1]);
      if (dB >= 0 && dB <= 6 && rB >= 0 && rB <= 3 && hopLeQL_(ns, rB, dB) && ns._soCa < ns._nv.maxCa) {
        ghi_(ns, rB, dB);
      }
    });
  });

  const dsQLThuong = dsNS.filter((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet);
  const dsInAn = dsNS.filter((x: any) => x.nhom_vai_tro === "IN_AN");
  const dsNVThuong = dsNS.filter((x: any) => x.nhom_vai_tro === "NV");
  const dsTTS = dsNS.filter((x: any) => x.nhom_vai_tro === "TTS");

  // 1. Chon ngay nghi tron tuan cho tung QL thuong (mac dinh >= Math.floor(ngayNghiTuanQL) ngay, uu tien nguoi dang ky truoc >=2 tuan truoc!)
  const ngayNghiCan = Math.floor(cfg.ngayNghiTuanQL || 0);
  const offDaysMap: any = {};
  const demQLNghiNgay = [0, 0, 0, 0, 0, 0, 0];
  const dsQLThuongUuTien = dsQLThuong.slice().sort((a: any, b: any) => {
    const pA = a.la_uu_tien_nghi_som ? 0 : (a.la_tre_han ? 2 : 1);
    const pB = b.la_uu_tien_nghi_som ? 0 : (b.la_tre_han ? 2 : 1);
    return pA - pB;
  });
  dsQLThuongUuTien.forEach((ql: any) => {
    const off: any = {};
    let cnt = 0;
    for (let d = 0; d < 7; d++) {
      if ((ql._nv && ql._nv.ngayCam && ql._nv.ngayCam[d]) ||
          (ql._ma_nghi[d + "_0"] && ql._ma_nghi[d + "_2"] && ql._ma_nghi[d + "_3"])) {
        off[d] = true; demQLNghiNgay[d]++; cnt++;
      }
    }
    while (cnt < ngayNghiCan) {
      const cands = [0, 1, 2, 3, 4, 5, 6].filter((d: any) => !off[d] && ql._caTheoNgay[d] === 0);
      if (cands.length === 0) break;
      sapXepNhuV8_(cands, (a: any, b: any) => {
        // Uu tien ngay QL da danh dau X nhieu nhat, va ngay chua co QL khac nghi!
        const xA = (ql._ma_nghi[a + "_0"] ? 1 : 0) + (ql._ma_nghi[a + "_2"] ? 1 : 0) + (ql._ma_nghi[a + "_3"] ? 1 : 0);
        const xB = (ql._ma_nghi[b + "_0"] ? 1 : 0) + (ql._ma_nghi[b + "_2"] ? 1 : 0) + (ql._ma_nghi[b + "_3"] ? 1 : 0);
        const sA = xA * 10 - demQLNghiNgay[a] * 20 + (rng() - 0.5) * 4;
        const sB = xB * 10 - demQLNghiNgay[b] * 20 + (rng() - 0.5) * 4;
        return sB - sA;
      });
      const pick = cands[0];
      off[pick] = true; demQLNghiNgay[pick]++; cnt++;
    }
    offDaysMap[ql.ten_hien_thi] = off;
  });

  // 2. Xep QL thuong theo khoi lien mach 2 ca/ngay (= 8h/ngay: Chieu+Toi [2,3] hoac Sang+Chieu [0,2])
  const demToi_ = (ns: any) => [0, 1, 2, 3, 4, 5, 6].filter((dd: any) => grid[3][dd].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi)).length;
  const thuTuNgay = sapXepNhuV8_([0, 1, 2, 3, 4, 5, 6], (a: any, b: any) => {
    const wA = dsQLThuong.filter((q: any) => !offDaysMap[q.ten_hien_thi][a]).length;
    const wB = dsQLThuong.filter((q: any) => !offDaysMap[q.ten_hien_thi][b]).length;
    if (wA !== wB) return wA - wB; // Xu ly ngay it QL truoc
    return rng() - 0.5;
  });

  const conDuCa_ = (ql: any, need: any) => (ql._soCa + need <= ql._nv.maxCa);
  const layBlockHopLe_ = (ql: any, d: any) => {
    const okCT = hopLeQL_(ql, 2, d) && hopLeQL_(ql, 3, d);
    const okSC = hopLeQL_(ql, 0, d) && hopLeQL_(ql, 2, d);
    const okST = hopLeQL_(ql, 0, d) && hopLeQL_(ql, 3, d);
    return { okCT, okSC, okST };
  };
  const laGioiTinhUuTienToi_ = (ql: any) => {
    const gt = boDau(ql.gioi_tinh);
    const utToi = qtChung.uuTienCaToiQL || cfg.uuTienCaToiQL;
    if (utToi === "Nữ") return gt.includes("nu");
    if (utToi === "Nam") return gt.includes("nam");
    return false;
  };

  thuTuNgay.forEach((d: any) => {
    const qlLamHomNay = dsQLThuong.filter((q: any) => !offDaysMap[q.ten_hien_thi][d]);
    if (qlLamHomNay.length === 0) return;

    // Danh dau cac QL da duoc dat truoc ca bat buoc trong ngay d (buoc 2d se ghep them 1 ca lien ke neu can)
    const daXepHomNay: any = {};
    qlLamHomNay.forEach((q: any) => { if (q._caTheoNgay[d] >= 1) daXepHomNay[q.ten_hien_thi] = true; });
    const daCoQLToi = grid[3][d].some((x: any) => x.nhom_vai_tro === "QL");

    // 2a. Chon 1 QL lam Chieu+Toi (8h lien mach) - uu tien gioi tinh uu tien ca Toi & it ca Toi hon
    const uvCT = qlLamHomNay.filter((q: any) => !daXepHomNay[q.ten_hien_thi] && conDuCa_(q, 2) && layBlockHopLe_(q, d).okCT);
    if (!daCoQLToi && uvCT.length > 0 && qtChung.uuTienChieuToiLienTucQL) {
      sapXepNhuV8_(uvCT, (a: any, b: any) => {
        const sA = -demToi_(a) * 10 - a._soCa * 4 + (laGioiTinhUuTienToi_(a) ? 14 : 0) - ((coViPhamKhongChung_(a, 2, d) || coViPhamKhongChung_(a, 3, d)) ? 5000 : 0) + (rng() - 0.5) * 3;
        const sB = -demToi_(b) * 10 - b._soCa * 4 + (laGioiTinhUuTienToi_(b) ? 14 : 0) - ((coViPhamKhongChung_(b, 2, d) || coViPhamKhongChung_(b, 3, d)) ? 5000 : 0) + (rng() - 0.5) * 3;
        return sB - sA;
      });
      const qCT = uvCT[0];
      ghi_(qCT, 2, d); ghi_(qCT, 3, d);
      daXepHomNay[qCT.ten_hien_thi] = true;
    }

    // 2b. Chon 1 QL khac lam Sang+Chieu (8h lien mach -> 2 QL truc chung Chieu!)
    const uvSC = qlLamHomNay.filter((q: any) => !daXepHomNay[q.ten_hien_thi] && conDuCa_(q, 2) && layBlockHopLe_(q, d).okSC && !coViPhamKhongChung_(q, 0, d) && !coViPhamKhongChung_(q, 2, d));
    const uvSCAll = uvSC.length > 0 ? uvSC : qlLamHomNay.filter((q: any) => !daXepHomNay[q.ten_hien_thi] && conDuCa_(q, 2) && layBlockHopLe_(q, d).okSC);
    if (uvSCAll.length > 0) {
      sapXepNhuV8_(uvSCAll, (a: any, b: any) => (a._soCa - b._soCa) + (rng() - 0.5) * 2);
      const qSC = uvSCAll[0];
      ghi_(qSC, 0, d);
      if (!coViPhamKhongChung_(qSC, 2, d) || !grid[2][d].some((x: any) => x.nhom_vai_tro === "QL")) {
        ghi_(qSC, 2, d);
      } else if (hopLeQL_(qSC, 3, d) && !coViPhamKhongChung_(qSC, 3, d)) {
        ghi_(qSC, 3, d);
      }
      daXepHomNay[qSC.ten_hien_thi] = true;
    }

    // 2c. Cac QL con lai trong ngay (neu >= 3 QL hoac bi vuong X/chi con 1 ca le do nghi 1.5 ngay)
    qlLamHomNay.filter((q: any) => !daXepHomNay[q.ten_hien_thi]).forEach((q: any) => {
      const rem = q._nv.maxCa - q._soCa;
      if (rem <= 0) return;
      const blk = layBlockHopLe_(q, d);
      if (rem >= 2) {
        if (blk.okCT && grid[3][d].length === 0) { ghi_(q, 2, d); ghi_(q, 3, d); return; }
        if (blk.okSC && grid[0][d].length === 0) { ghi_(q, 0, d); ghi_(q, 2, d); return; }
        if (blk.okCT && qtChung.uuTienChieuToiLienTucQL) { ghi_(q, 2, d); ghi_(q, 3, d); return; }
        if (blk.okSC) { ghi_(q, 0, d); ghi_(q, 2, d); return; }
        if (blk.okCT) { ghi_(q, 2, d); ghi_(q, 3, d); return; }
        if (blk.okST) { ghi_(q, 0, d); ghi_(q, 3, d); return; }
      }
      // Xep 1 ca le vao ca thieu QL nhat
      const thuTu = [0, 3, 2].sort((r1: any, r2: any) => grid[r1][d].length - grid[r2][d].length);
      for (let i = 0; i < thuTu.length; i++) {
        if (hopLeQL_(q, thuTu[i], d) && q._soCa < q._nv.maxCa) {
          ghi_(q, thuTu[i], d);
          break;
        }
      }
    });
  });

  // 2d. Kiem tra neu QL nao van thieu ca so voi mucTieuCa (do vuong X) -> ghep them vao ngay dang lam 1 ca
  dsQLThuong.forEach((ql: any) => {
    for (let d = 0; d < 7 && ql._soCa < ql._nv.mucTieuCa; d++) {
      if (offDaysMap[ql.ten_hien_thi][d]) continue;
      if (ql._caTheoNgay[d] === 1) {
        const order = grid[0][d].includes(ql) ? [2, 3] : (grid[3][d].includes(ql) ? [2, 0] : [3, 0]);
        for (let i = 0; i < order.length; i++) {
          if (hopLeQL_(ql, order[i], d) && !grid[order[i]][d].some((x: any) => x.ten_hien_thi === ql.ten_hien_thi)) {
            ghi_(ql, order[i], d); break;
          }
        }
      }
    }
  });

  // 3. QL DAC BIET (cot AF co chu/so bat ky): CHI truc thay ca chinh KHONG CO QL thuong (toi da 1 ca/ngay & ton trong maxCa)
  if (dsQLDacBiet.length > 0) {
    const coDuyetVuotQL = dsQLThuong.some((q: any) => q.duoc_duyet_nghi_vuot_dinh_muc);
    [0, 3, 2].forEach((r: any) => {
      for (let d = 0; d < 7; d++) {
        if (grid[r][d].some((x: any) => x.nhom_vai_tro === "QL")) continue;
        const maxDB = coDuyetVuotQL ? 7 : 4;
        let uvDB = sapXepNhuV8_(dsQLDacBiet
          .filter((db: any) => db._caTheoNgay[d] === 0 && db._soCa < Math.max(db._nv ? db._nv.maxCa : 4, maxDB) && hopLeQL_(db, r, d) && !coViPhamKhongChung_(db, r, d)), (a: any, b: any) => (a._soCa - b._soCa) + (rng() - 0.5) * 0.5);
        if (uvDB.length === 0) {
          uvDB = sapXepNhuV8_(dsQLDacBiet
            .filter((db: any) => db._caTheoNgay[d] === 0 && hopLeQL_(db, r, d)), (a: any, b: any) => (a._soCa - b._soCa) + (rng() - 0.5) * 0.5);
        }
        if (uvDB.length > 0) ghi_(uvDB[0], r, d);
      }
    });
  }

  // 4. Ca Trua (12h-14h): CHI xep khi so QL thuong >= batCaTruaTuSoQL (mac dinh 3; 0 = luon tat), hoac QL ghi chu bat buoc
  // Luu y: Ca Trua la ca phu xuyen trua (2h), KHONG bi chan boi maxCa cua ca chinh (4h)!
  const nguongTrua = Number(cfg.batCaTruaTuSoQL || 0);
  if (!qtChung.tatCaTrua && (qtChung.batBuocCaTrua || (nguongTrua > 0 && dsQLThuong.length >= nguongTrua))) {
    const gioTrua = Number(cfg.gioTrua || 2);
    const gioChinh = Number(cfg.gioSang || 4);
    for (let d = 0; d < 7; d++) {
      const qlXT = dsQLThuong.filter((q: any) => {
        if (offDaysMap[q.ten_hien_thi][d]) return false;
        if (q._ma_nghi && q._ma_nghi[d + "_1"]) return false;
        if (q._nv && q._nv.caCamRieng && q._nv.caCamRieng[d + "_1"]) return false;
        if (q._nv && q._nv.camTrua) return false;
        if (coViPhamKhongChung_(q, 1, d)) return false;
        const noiSC = grid[0][d].some((x: any) => x.ten_hien_thi === q.ten_hien_thi) || grid[2][d].some((x: any) => x.ten_hien_thi === q.ten_hien_thi);
        if (!noiSC) return false;
        const soCaChinhNgay = [0, 2, 3].filter((ca: any) => grid[ca][d].some((x: any) => x.ten_hien_thi === q.ten_hien_thi)).length;
        return (soCaChinhNgay * gioChinh + gioTrua) <= 10;
      }).sort((a: any, b: any) => a._soCa - b._soCa);
      if (qlXT.length > 0) ghi_(qlXT[0], 1, d);
    }
  }

  // 5. In an: uu tien ca hanh chinh ban ngay (Sang + Chieu), nghi chu nhat neu duoc (uu tien nguoi dang ky som truoc!)
  const dsInAnUuTien = dsInAn.slice().sort((a: any, b: any) => {
    const pA = a.la_uu_tien_nghi_som ? 0 : (a.la_tre_han ? 2 : 1);
    const pB = b.la_uu_tien_nghi_som ? 0 : (b.la_tre_han ? 2 : 1);
    return pA - pB;
  });
  dsInAnUuTien.forEach((ns: any) => {
    const ngayThuTu = [0, 1, 2, 3, 4, 5, 6];
    for (let i = 0; i < ngayThuTu.length && ns._soCa < ns._nv.maxCa; i++) {
      const d = ngayThuTu[i];
      if (d === 6 && ns._soCa >= ns._nv.mucTieuCa) break;
      if (kiemTraHopLeXepCa_(ns, 0, d, grid, 2, false) && !coViPhamKhongChung_(ns, 0, d)) ghi_(ns, 0, d);
      if (kiemTraHopLeXepCa_(ns, 2, d, grid, 2, false) && !coViPhamKhongChung_(ns, 2, d)) ghi_(ns, 2, d);
    }
  });

  // 5b. Nhan vien chinh thuc (NV): dung dinh muc NGAY_NGHI_TUAN_NV (uu tien nguoi dang ky som truoc!)
  const dsNVUuTien = dsNVThuong.slice().sort((a: any, b: any) => {
    const pA = a.la_uu_tien_nghi_som ? 0 : (a.la_tre_han ? 2 : 1);
    const pB = b.la_uu_tien_nghi_som ? 0 : (b.la_tre_han ? 2 : 1);
    return pA - pB;
  });
  dsNVUuTien.forEach((ns: any) => {
    const nghiNV = Math.floor(cfg.ngayNghiTuanNV || 1);
    const offNV: any = {};
    let cntOff = 0;
    for (let d = 0; d < 7; d++) {
      if ((ns._nv && ns._nv.ngayCam && ns._nv.ngayCam[d]) || (ns._ma_nghi[d + "_0"] && ns._ma_nghi[d + "_2"] && ns._ma_nghi[d + "_3"])) {
        offNV[d] = true; cntOff++;
      }
    }
    while (cntOff < nghiNV) {
      const cands = sapXepNhuV8_([0, 1, 2, 3, 4, 5, 6].filter((d: any) => !offNV[d] && ns._caTheoNgay[d] === 0), (a: any, b: any) => ((ns._ma_nghi[b + "_0"] ? 1 : 0) + (ns._ma_nghi[b + "_2"] ? 1 : 0) + (ns._ma_nghi[b + "_3"] ? 1 : 0)) - ((ns._ma_nghi[a + "_0"] ? 1 : 0) + (ns._ma_nghi[a + "_2"] ? 1 : 0) + (ns._ma_nghi[a + "_3"] ? 1 : 0)) + (rng() - 0.5) * 2);
      if (!cands.length) break;
      offNV[cands[0]] = true; cntOff++;
    }
    for (let d = 0; d < 7 && ns._soCa < ns._nv.maxCa; d++) {
      if (offNV[d]) continue;
      const blocks = sapXepNhuV8_([[0, 2], [2, 3], [0, 3]], (b1: any, b2: any) => {
        const l1 = grid[b1[0]][d].length + grid[b1[1]][d].length;
        const l2 = grid[b2[0]][d].length + grid[b2[1]][d].length;
        return (l1 - l2) + (rng() - 0.5) * 2;
      });
      let placed = false;
      for (let bi = 0; bi < blocks.length; bi++) {
        const rA = blocks[bi][0], rB = blocks[bi][1];
        if (ns._soCa + 2 <= ns._nv.maxCa && kiemTraHopLeXepCa_(ns, rA, d, grid, 2, false) && kiemTraHopLeXepCa_(ns, rB, d, grid, 2, false) && !coViPhamKhongChung_(ns, rA, d) && !coViPhamKhongChung_(ns, rB, d)) {
          ghi_(ns, rA, d); ghi_(ns, rB, d);
          placed = true;
          break;
        }
      }
      if (!placed) {
        [0, 2, 3].forEach((r: any) => {
          if (ns._soCa < ns._nv.maxCa && ns._caTheoNgay[d] < 2 && kiemTraHopLeXepCa_(ns, r, d, grid, 2, false) && !coViPhamKhongChung_(ns, r, d)) {
            ghi_(ns, r, d);
          }
        });
      }
    }
  });

  // 6. TTS: phan DU mucTieuCa (mac dinh tu SO_CA_TUAN_TTS hoac note rieng), chia CUC DEU giua 21 ca chinh!
  [1, 2].forEach((gioiHanNgay: any) => {
    let coTheThem = true;
    let guard = 0;
    while (coTheThem && guard < 400) {
      guard++;
      coTheThem = false;
      const thieu = dsTTS.filter((ns: any) => ns._soCa < ns._nv.mucTieuCa && ns._soCa < ns._nv.maxCa);
      if (thieu.length === 0) break;

      sapXepNhuV8_(thieu, (a: any, b: any) => {
        const pA = a.la_uu_tien_nghi_som ? 0 : (a.la_tre_han ? 2 : 1);
        const pB = b.la_uu_tien_nghi_som ? 0 : (b.la_tre_han ? 2 : 1);
        if (pA !== pB) return pA - pB;
        if (a._soCa !== b._soCa) return a._soCa - b._soCa;
        const hA = Object.keys(a._ma_nghi).length + (a._nv.camSang ? 7 : 0) + (a._nv.camChieu ? 7 : 0) + (a._nv.camToi ? 7 : 0);
        const hB = Object.keys(b._ma_nghi).length + (b._nv.camSang ? 7 : 0) + (b._nv.camChieu ? 7 : 0) + (b._nv.camToi ? 7 : 0);
        return (hB - hA) + (rng() - 0.5) * 1.5;
      });

      for (let i = 0; i < thieu.length; i++) {
        const ns = thieu[i];
        let best: any = null;
        let bestScore = -999999;
        [0, 2, 3].forEach((r: any) => {
          for (let d = 0; d < 7; d++) {
            if (!kiemTraHopLeXepCa_(ns, r, d, grid, gioiHanNgay, false)) continue;
            const soTTS = grid[r][d].filter((x: any) => x.nhom_vai_tro === "TTS").length;
            const tongNg = grid[r][d].length;
            const coChieu = grid[2][d].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi);
            const coSang = grid[0][d].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi);
            const coToi = grid[3][d].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi);
            const lienKe = (r === 2 && (coSang || coToi)) || ((r === 0 || r === 3) && coChieu) ? 1 : 0;
            const gay = ((r === 0 && coToi) || (r === 3 && coSang)) && !coChieu ? 1 : 0;
            const heSoNV = ns.la_uu_tien_nghi_som ? 2.5 : (ns.la_tre_han ? 0.1 : 1);
            const diemNV = ((r === 0 && ns._nv.uuTienSang ? 12 : 0) + (r === 2 && ns._nv.uuTienChieu ? 12 : 0) + (r === 3 && ns._nv.uuTienToi ? 12 : 0) + ((ns._nv.caUuTien && ns._nv.caUuTien[d + "_" + r]) ? 30 : 0)) * heSoNV;
            const canTTS = (qtChung.nhuCauTTSCa && qtChung.nhuCauTTSCa[d + "_" + r]) || 0;
            const bonusNeed = (canTTS > 0 && soTTS < canTTS) ? 60 : 0;
            const phatKhongChung = coViPhamKhongChung_(ns, r, d) ? -5000 : 0;
            const thuongLamChung = coBanLamChung_(ns, r, d) ? 35 : 0;
            const score = -(soTTS * 45) - (tongNg * 4) - (ns._caTheoNgay[d] * 10) + (lienKe * 8) - (gay * 15) + diemNV + bonusNeed + phatKhongChung + thuongLamChung + (rng() - 0.5) * 2;
            if (score > bestScore) { bestScore = score; best = { r, d }; }
          }
        });
        if (best) {
          ghi_(ns, best.r, best.d);
          coTheThem = true;
          break;
        }
      }
    }
  });

  const diem = chamDiemLichUngVien_(grid, dsQLThuong, dsQLDacBiet, dsTTS, dsInAn.concat(dsNVThuong), qtChung, offDaysMap);
  return { grid, diem, hoSo, qtChung };
}

// Thuat toan xep lich toi uu: chay 120 kich ban da khoi tao & chon lich diem cao nhat theo bang tham so cung + ghi chu cot B + AI rules!
export function xepLichThuatToanThongMinh_(duLieu: any, aiRulesOpt?: any) {
  const dlRun = aiRulesOpt ? Object.assign({}, duLieu, { _aiRules: aiRulesOpt }) : duLieu;
  let best: any = null;
  for (let k = 1; k <= 120; k++) {
    const cand = chayMotKichBanXepCa_(dlRun, 202612 + k * 7919);
    if (!best || cand.diem > best.diem) best = cand;
  }
  const lichText = best.grid.map((row: any) =>
    row.map((cell: any) => cell.map((ns: any) => "• " + ns.ten_hien_thi + (ns.vi_tri_tat ? " (" + ns.vi_tri_tat + ")" : "")).join("\n"))
  );
  const cfg = best.qtChung.cfgCung || { gioLam1NgayQL: 8, ngayNghiTuanQL: 1, soCaTuanTTS: 5 };
  return {
    daToiUuNoiBo: true,
    canh_bao: "Đã tối ưu 120 kịch bản theo bảng tham số cứng & ghi chú cột B (QL " + cfg.gioLam1NgayQL + "h/ngày, nghỉ " + cfg.ngayNghiTuanQL + " ngày/tuần; TTS " + best.qtChung.soCaChuanTTS + " ca/tuần).",
    lich: lichText,
    thong_ke: []
  };
}
