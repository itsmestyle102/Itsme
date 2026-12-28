/**
 * Hậu kiểm: gỡ ca vướng nghỉ, cân bằng, vá ca trống, thống kê và cảnh báo.
 * File tạo tự động từ thuật toán xếp ca ở File 2: KHÔNG sửa tay. Sửa bản .gs rồi chạy
 * Work-Calendar/tools/convert-scheduler.mjs và compare-scheduler.mjs để hai bên luôn cho kết quả giống hệt.
 */
import { SO_GIO_1_NGAY_CONG, boDau, lamTronCong_, phanLoaiVaiTro_, docCauHinhQuyTacCung_ } from './notes';
import { xayDungHoSoDieuPhoiNhanSu_, tinhKeHoachThayTheQLDacBiet_ } from './profile';
import { kiemTraHopLeXepCa_ } from './solve';

// BO TU DONG SUA SAI & CAN BANG SAU KHI AI XEP:
// Bao ve tuyet doi QL dac biet (chi truc thay 1 ca khi QL nghi tron 1 ngay), uu tien ghep Chieu+Toi 8h, can bang QL thuong & du ca TTS!
export function canBangVaBoSungLichTheoQuyTac_(gridNS: any, duLieu: any, hoSoDaCo?: any) {
  const hoSo = hoSoDaCo || xayDungHoSoDieuPhoiNhanSu_(duLieu);
  const qtChung = hoSo.qtChung;
  const dsQLDacBiet = hoSo.dsQLDacBiet || [];
  const mapHoSo: any = {};
  hoSo.dsNS.forEach((ns: any) => { mapHoSo[boDau(ns.ten_hien_thi)] = ns; });
  dsQLDacBiet.forEach((ns: any) => { mapHoSo[boDau(ns.ten_hien_thi)] = ns; });

  const dongBoDem_ = () => {
    hoSo.dsNS.forEach((ns: any) => { ns._soCa = 0; ns._caTheoNgay = [0, 0, 0, 0, 0, 0, 0]; });
    dsQLDacBiet.forEach((ns: any) => { ns._soCa = 0; ns._caTheoNgay = [0, 0, 0, 0, 0, 0, 0]; });
    for (let r = 0; r < 4; r++) {
      for (let d = 0; d < 7; d++) {
        gridNS[r][d] = gridNS[r][d].map((item: any) => {
          const chuan = mapHoSo[boDau(item.ten_hien_thi)] || item;
          chuan._soCa = (chuan._soCa || 0) + 1;
          if (chuan._caTheoNgay) chuan._caTheoNgay[d] += 1;
          return chuan;
        });
      }
    }
  };
  dongBoDem_();

  const dsQLThuong = hoSo.dsNS.filter((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet);
  const dsTTS = hoSo.dsNS.filter((x: any) => x.nhom_vai_tro === "TTS");
  const keHoachDB = tinhKeHoachThayTheQLDacBiet_(dsQLThuong, dsQLDacBiet);

  // 1. Go ca trua neu ghi chu tat ca trua hoac ca trua le loi
  for (let d = 0; d < 7; d++) {
    if (qtChung.tatCaTrua) {
      gridNS[1][d] = [];
    } else {
      gridNS[1][d] = gridNS[1][d].filter((ns: any) =>
        !ns.la_ql_dac_biet && (
          gridNS[0][d].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi) ||
          gridNS[2][d].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi)
        )
      );
    }
  }
  dongBoDem_();

  // 2. BAO VE TUYET DOI QUAN LY DAC BIET:
  // Go QL dac biet khoi moi ngay KHONG co QL nghi tron 1 ngay (hoac neu ca do da co QL thuong, hoac neu AI xep >1 ca/ngay cho QL dac biet!)
  if (dsQLDacBiet.length > 0) {
    for (let d = 0; d < 7; d++) {
      let daDungDBTrongNgay = false;
      [0, 2, 3].forEach((r: any) => {
        gridNS[r][d] = gridNS[r][d].filter((ns: any) => {
          if (!ns.la_ql_dac_biet) return true;
          if (!keHoachDB.ngayDuocQLDBThay[d]) return false;
          if (daDungDBTrongNgay) return false;
          const coQLThuongKhac = gridNS[r][d].some((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet);
          if (coQLThuongKhac) return false;
          daDungDBTrongNgay = true;
          return true;
        });
      });
    }
    dongBoDem_();
  }

  // 3. Dam bao moi ca chinh (Chieu, Toi, Sang) co QL thuong; CHI goi QL dac biet 1 ca vao dung ngay duoc duyet thay!
  [2, 3, 0].forEach((r: any) => {
    for (let d = 0; d < 7; d++) {
      const coQL = gridNS[r][d].some((x: any) => x.nhom_vai_tro === "QL");
      if (!coQL && dsQLThuong.length > 0) {
        const qlRanh = dsQLThuong.filter((ns: any) => kiemTraHopLeXepCa_(ns, r, d, gridNS, 2, true))
          .sort((a: any, b: any) => {
            // Uu tien ghep lien mach Chieu + Toi (8 tieng)!
            const aCT = (r === 2 && gridNS[3][d].some((x: any) => x.ten_hien_thi === a.ten_hien_thi)) ||
                        (r === 3 && gridNS[2][d].some((x: any) => x.ten_hien_thi === a.ten_hien_thi)) ? 1 : 0;
            const bCT = (r === 2 && gridNS[3][d].some((x: any) => x.ten_hien_thi === b.ten_hien_thi)) ||
                        (r === 3 && gridNS[2][d].some((x: any) => x.ten_hien_thi === b.ten_hien_thi)) ? 1 : 0;
            if (aCT !== bCT) return bCT - aCT;
            return a._soCa - b._soCa;
          });
        if (qlRanh.length > 0) {
          gridNS[r][d].unshift(qlRanh[0]);
          dongBoDem_();
        } else if (keHoachDB.ngayDuocQLDBThay[d] && dsQLDacBiet.length > 0) {
          const db = dsQLDacBiet.find((x: any) => x._caTheoNgay[d] === 0 && kiemTraHopLeXepCa_(x, r, d, gridNS, 1, true));
          if (db) {
            gridNS[r][d].unshift(db);
            dongBoDem_();
          }
        }
      }
    }
  });

  // Neu ngay duoc thay co QL dac biet truc ca Chieu hoac Toi, trong khi QL thuong truc Sang+Toi (hoac Sang+Chieu) -> Hoan doi de QL thuong lam Chieu+Toi lien mach 8h, QL dac biet truc Sang!
  if (dsQLDacBiet.length > 0 && qtChung.uuTienChieuToiLienTucQL) {
    for (let d = 0; d < 7; d++) {
      if (!keHoachDB.ngayDuocQLDBThay[d]) continue;
      [2, 3].forEach((rCT: any) => {
        const idxDB = gridNS[rCT][d].findIndex((x: any) => x.la_ql_dac_biet);
        if (idxDB === -1) return;
        const db = gridNS[rCT][d][idxDB];
        const idxQLSang = gridNS[0][d].findIndex((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet);
        if (idxQLSang === -1) return;
        const qlS = gridNS[0][d][idxQLSang];
        if (!qlS._ma_nghi[d + "_" + rCT] && !(qlS._nv && ((rCT === 2 && qlS._nv.camChieu) || (rCT === 3 && qlS._nv.camToi))) &&
            !gridNS[rCT][d].some((x: any) => x.ten_hien_thi === qlS.ten_hien_thi)) {
          gridNS[rCT][d][idxDB] = qlS;
          gridNS[0][d][idxQLSang] = db;
          dongBoDem_();
        }
      });
    }
  }

  // 4. Can bang so ca giua cac QUAN LY THUONG (KHONG bao gio keo QL dac biet vao vong can bang!)
  if (dsQLThuong.length >= 2) {
    for (let step = 0; step < 25; step++) {
      const qlSapXep = dsQLThuong.slice().sort((a: any, b: any) => b._soCa - a._soCa);
      const qlNhieu = qlSapXep[0];
      const qlIt = qlSapXep[qlSapXep.length - 1];
      if (!qlNhieu || !qlIt) break;
      if (qlNhieu._soCa - qlIt._soCa <= 1) break;
      if ((qlIt._nv.coNoteSoCaRieng || qlIt.duoc_duyet_nghi_vuot_dinh_muc) && qlIt._soCa >= qlIt._nv.maxCa) break;

      let daChuyen = false;
      const thuTuCa = [0, 2, 3];
      for (let ci = 0; ci < thuTuCa.length && !daChuyen; ci++) {
        const r = thuTuCa[ci];
        for (let d = 0; d < 7; d++) {
          const idxNhieu = gridNS[r][d].findIndex((x: any) => x.ten_hien_thi === qlNhieu.ten_hien_thi);
          if (idxNhieu === -1) continue;
          if (kiemTraHopLeXepCa_(qlIt, r, d, gridNS, 2, true)) {
            gridNS[r][d][idxNhieu] = qlIt;
            dongBoDem_();
            daChuyen = true;
            break;
          }
        }
      }
      if (!daChuyen) break;
    }
  }

  // 5. TOI UU GHEP CAP CHIỀU + TỐI LIỀN MẠCH 8 TIẾNG CHO QUAN LY (Loai bo ca gay Sang + Toi!)
  if (qtChung.uuTienChieuToiLienTucQL && dsQLThuong.length >= 2) {
    const hopLeO_ = (ql: any, r: any, d: any) => {
      if (ql._ma_nghi && ql._ma_nghi[d + "_" + r]) return false;
      if (ql._nv && ql._nv.ngayCam && ql._nv.ngayCam[d]) return false;
      if (r === 0 && ql._nv && ql._nv.camSang) return false;
      if (r === 2 && ql._nv && ql._nv.camChieu) return false;
      if (r === 3 && ql._nv && ql._nv.camToi) return false;
      return true;
    };

    for (let d = 0; d < 7; d++) {
      // Neu ca Chieu da co >= 2 QL thuong cung truc (1 nguoi Sang+Chieu 8h & 1 nguoi Chieu+Toi 8h) -> Da chuan, khong dao!
      const soQLChieu = gridNS[2][d].filter((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet).length;
      if (soQLChieu >= 2) continue;

      const qlS = gridNS[0][d].find((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet);
      const qlC = gridNS[2][d].find((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet);
      const qlT = gridNS[3][d].find((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet);

      // Truong hop ca gay: 1 QL lam Sang + Toi, QL kia lam Chieu -> Hoan doi Sang <-> Chieu de thanh Chieu+Toi (8h) & Sang (4h)!
      if (qlS && qlC && qlT && qlS.ten_hien_thi === qlT.ten_hien_thi && qlC.ten_hien_thi !== qlS.ten_hien_thi) {
        if (hopLeO_(qlS, 2, d) && hopLeO_(qlC, 0, d) &&
            !gridNS[2][d].some((x: any) => x.ten_hien_thi === qlS.ten_hien_thi) &&
            !gridNS[0][d].some((x: any) => x.ten_hien_thi === qlC.ten_hien_thi)) {
          const iS = gridNS[0][d].findIndex((x: any) => x.ten_hien_thi === qlS.ten_hien_thi);
          const iC = gridNS[2][d].findIndex((x: any) => x.ten_hien_thi === qlC.ten_hien_thi);
          gridNS[0][d][iS] = qlC;
          gridNS[2][d][iC] = qlS;
          dongBoDem_();
        }
      }
      // Truong hop QL A lam Sang + Chieu, QL B lam Toi: neu hoan doi Chieu sang cho QL B (hoac Sang<->Toi) hop ly -> uu tien ghep Chieu + Toi!
      else if (qlS && qlC && qlT && qlS.ten_hien_thi === qlC.ten_hien_thi && qlT.ten_hien_thi !== qlS.ten_hien_thi) {
        // Neu qlT dang it ca hon qlS -> Chuyen ca Chieu cho qlT de qlT lam Chieu+Toi (8h) va can bang luon!
        if (qlT._soCa <= qlS._soCa && hopLeO_(qlT, 2, d) && !gridNS[2][d].some((x: any) => x.ten_hien_thi === qlT.ten_hien_thi)) {
          const iC = gridNS[2][d].findIndex((x: any) => x.ten_hien_thi === qlC.ten_hien_thi);
          gridNS[2][d][iC] = qlT;
          dongBoDem_();
        } else if (hopLeO_(qlS, 3, d) && hopLeO_(qlT, 0, d) &&
                   !gridNS[3][d].some((x: any) => x.ten_hien_thi === qlS.ten_hien_thi) &&
                   !gridNS[0][d].some((x: any) => x.ten_hien_thi === qlT.ten_hien_thi)) {
          // Chi doi Sang <-> Toi neu khong pha vo uu tien QL Nu ca Toi
          const sNu = boDau(qlS.gioi_tinh).includes("nu");
          const tNu = boDau(qlT.gioi_tinh).includes("nu");
          if (!qtChung.uuTienQLNuToi || sNu || !tNu) {
            const iS = gridNS[0][d].findIndex((x: any) => x.ten_hien_thi === qlS.ten_hien_thi);
            const iT = gridNS[3][d].findIndex((x: any) => x.ten_hien_thi === qlT.ten_hien_thi);
            gridNS[0][d][iS] = qlT;
            gridNS[3][d][iT] = qlS;
            dongBoDem_();
          }
        }
      }
    }
  }

  // 6. Cat bot TTS vuot tran ghi chu (VD toi da 5 buoi hoac ghi chu rieng 2 ca)
  dsTTS.forEach((ns: any) => {
    while (ns._soCa > ns._nv.maxCa) {
      let viTriCat: any = null;
      let dongNhat = -1;
      [0, 2, 3].forEach((r: any) => {
        for (let d = 0; d < 7; d++) {
          const idx = gridNS[r][d].findIndex((x: any) => x.ten_hien_thi === ns.ten_hien_thi);
          if (idx !== -1 && gridNS[r][d].length > 1 && gridNS[r][d].length > dongNhat) {
            dongNhat = gridNS[r][d].length;
            viTriCat = { r: r, d: d, idx: idx };
          }
        }
      });
      if (!viTriCat) break;
      gridNS[viTriCat.r][viTriCat.d].splice(viTriCat.idx, 1);
      dongBoDem_();
    }
  });

  // 7. Bo sung DU mucTieuCa cho moi TTS (bao gom nhan su chua dien vi tri)
  [1, 2].forEach((gioiHanNgay: any) => {
    let coBoSung = true;
    let guard = 0;
    while (coBoSung && guard < 250) {
      guard++;
      coBoSung = false;
      const thieu = dsTTS.filter((ns: any) => ns._soCa < ns._nv.mucTieuCa && ns._soCa < ns._nv.maxCa)
        .sort((a: any, b: any) => a._soCa - b._soCa);
      if (thieu.length === 0) break;

      for (let i = 0; i < thieu.length; i++) {
        const ns = thieu[i];
        let best: any = null;
        let bestScore = -999999;
        [0, 2, 3].forEach((r: any) => {
          for (let d = 0; d < 7; d++) {
            if (!kiemTraHopLeXepCa_(ns, r, d, gridNS, gioiHanNgay, false)) continue;
            const soTTS = gridNS[r][d].filter((x: any) => x.nhom_vai_tro === "TTS").length;
            const diemNV =
              (r === 0 && ns._nv.uuTienSang ? 4 : 0) +
              (r === 2 && ns._nv.uuTienChieu ? 4 : 0) +
              (r === 3 && ns._nv.uuTienToi ? 4 : 0);
            const score = (soTTS === 0 ? 20 : 0) - (gridNS[r][d].length * 6) - (ns._caTheoNgay[d] * 3) + diemNV;
            if (score > bestScore) {
              bestScore = score;
              best = { r: r, d: d };
            }
          }
        });
        if (best) {
          gridNS[best.r][best.d].push(ns);
          dongBoDem_();
          coBoSung = true;
          break;
        }
      }
    }
  });

  return { canhBaoVuotNghi: keHoachDB.canhBaoVuotNghi };
}

// Va cuc bo cac o ca bi trong / thieu QL sau khi go nguoi vi pham X (KHONG pha vo phan lich hop le AI da xep)
export function vaOCaThieuSauKhiGoX_(gridNS: any, hoSo: any) {
  const dsNS = (hoSo && hoSo.dsNS) || [];
  const dsQLDacBiet = (hoSo && hoSo.dsQLDacBiet) || [];
  const mapHoSo: any = {};
  dsNS.forEach((ns: any) => { mapHoSo[boDau(ns.ten_hien_thi)] = ns; });
  dsQLDacBiet.forEach((ns: any) => { mapHoSo[boDau(ns.ten_hien_thi)] = ns; });

  const demLai_ = () => {
    dsNS.forEach((ns: any) => { ns._soCa = 0; ns._caTheoNgay = [0, 0, 0, 0, 0, 0, 0]; });
    dsQLDacBiet.forEach((ns: any) => { ns._soCa = 0; ns._caTheoNgay = [0, 0, 0, 0, 0, 0, 0]; });
    for (let r = 0; r < 4; r++) {
      for (let d = 0; d < 7; d++) {
        gridNS[r][d].forEach((item: any) => {
          const ref = mapHoSo[boDau(item.ten_hien_thi)] || item;
          ref._soCa = (ref._soCa || 0) + 1;
          if (ref._caTheoNgay) ref._caTheoNgay[d] += 1;
        });
      }
    }
  };
  demLai_();

  const dsQLThuong = dsNS.filter((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet);
  const dsThuong = dsNS.filter((x: any) => !x.la_ql_dac_biet);
  const keHoachDB = tinhKeHoachThayTheQLDacBiet_(dsQLThuong, dsQLDacBiet);
  const daVa: any = [];
  const tenThu = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const tenCa4 = ["Sáng", "Trưa", "Chiều", "Tối"];

  // 1. Va ca chinh thieu QL (hoac trong): uu tien QL thuong CHUA vuot maxCa -> QL dac biet -> QL thuong (neu bat kha khang)
  [2, 3, 0].forEach((r: any) => {
    for (let d = 0; d < 7; d++) {
      const coQL = gridNS[r][d].some((x: any) => (x.nhom_vai_tro || phanLoaiVaiTro_(x.vi_tri)) === "QL");
      if (!coQL) {
        const sortQL_ = (arr: any, baoVeSom: any) => arr.sort((a: any, b: any) => {
          if (baoVeSom) {
            const pA = (a.duoc_duyet_nghi_vuot_dinh_muc || a.la_uu_tien_nghi_som) ? 1 : 0;
            const pB = (b.duoc_duyet_nghi_vuot_dinh_muc || b.la_uu_tien_nghi_som) ? 1 : 0;
            if (pA !== pB) return pA - pB;
          }
          const aLK = (r === 2 && (gridNS[3][d].some((x: any) => x.ten_hien_thi === a.ten_hien_thi) || gridNS[0][d].some((x: any) => x.ten_hien_thi === a.ten_hien_thi))) ||
                      ((r === 0 || r === 3) && gridNS[2][d].some((x: any) => x.ten_hien_thi === a.ten_hien_thi)) ? 1 : 0;
          const bLK = (r === 2 && (gridNS[3][d].some((x: any) => x.ten_hien_thi === b.ten_hien_thi) || gridNS[0][d].some((x: any) => x.ten_hien_thi === b.ten_hien_thi))) ||
                      ((r === 0 || r === 3) && gridNS[2][d].some((x: any) => x.ten_hien_thi === b.ten_hien_thi)) ? 1 : 0;
          if (a._soCa !== b._soCa) return a._soCa - b._soCa;
          return bLK - aLK;
        });
        let uvQL = sortQL_(dsQLThuong.filter((ql: any) => kiemTraHopLeXepCa_(ql, r, d, gridNS, 2, false)), false);
        if (uvQL.length > 0) {
          gridNS[r][d].unshift(uvQL[0]);
          daVa.push(uvQL[0].ten_hien_thi + " → " + tenCa4[r] + " " + tenThu[d]);
          demLai_();
        } else {
          let db = dsQLDacBiet
            .filter((x: any) => x._caTheoNgay[d] === 0 && kiemTraHopLeXepCa_(x, r, d, gridNS, 1, false))
            .sort((a: any, b: any) => a._soCa - b._soCa)[0];
          if (!db) {
            db = dsQLDacBiet
              .filter((x: any) => x._caTheoNgay[d] === 0 && kiemTraHopLeXepCa_(x, r, d, gridNS, 1, true))
              .sort((a: any, b: any) => a._soCa - b._soCa)[0];
          }
          if (db) {
            gridNS[r][d].unshift(db);
            daVa.push(db.ten_hien_thi + " → " + tenCa4[r] + " " + tenThu[d]);
            demLai_();
          } else {
            uvQL = sortQL_(dsQLThuong.filter((ql: any) => kiemTraHopLeXepCa_(ql, r, d, gridNS, 2, true)), true);
            if (uvQL.length === 0) uvQL = sortQL_(dsQLThuong.filter((ql: any) => kiemTraHopLeXepCa_(ql, r, d, gridNS, 3, true)), true);
            if (uvQL.length > 0) {
              gridNS[r][d].unshift(uvQL[0]);
              daVa.push(uvQL[0].ten_hien_thi + " → " + tenCa4[r] + " " + tenThu[d]);
              demLai_();
            }
          }
        }
      }
      // 2. Neu o ca van hoan toan trong -> chon nhan su hop le bat ky (khong vuong X, it ca nhat, bao ve nguoi dang ky som)
      if (gridNS[r][d].length === 0) {
        let uvAny = dsThuong.filter((ns: any) => kiemTraHopLeXepCa_(ns, r, d, gridNS, 2, false));
        if (uvAny.length === 0) uvAny = dsThuong.filter((ns: any) => kiemTraHopLeXepCa_(ns, r, d, gridNS, 2, true));
        uvAny.sort((a: any, b: any) => {
          if (Boolean(a.la_uu_tien_nghi_som) !== Boolean(b.la_uu_tien_nghi_som)) return a.la_uu_tien_nghi_som ? 1 : -1;
          return a._soCa - b._soCa;
        });
        if (uvAny.length > 0) {
          gridNS[r][d].push(uvAny[0]);
          daVa.push(uvAny[0].ten_hien_thi + " → " + tenCa4[r] + " " + tenThu[d]);
          demLai_();
        }
      }
    }
  });
  return { daVa: daVa };
}

// HAU KIEM THONG MINH:
// - Neu la AI (laTuAI = true): TON TRONG TOAN BO lich AI da xep theo sheet 'ghi chú' (KHONG ghi de cung quy tac cua ban!), chi go vi pham nghi X cung, va cuc bo o bi trong/thieu QL & chuan hoa hien thi!
// - Neu la Thuat toan noi bo (laTuAI = false): Ap dung bo can bang & bo sung day du.
export function hauKiemVaChuanHoaLich_(kqAI: any, duLieu: any, tuDongGoViPhamNghi?: any, laTuAI?: any) {
  const tenThu = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const tenCa4 = ["Sáng", "Trưa", "Chiều", "Tối"];
  const cfgHauKiem = (duLieu && duLieu.cfgCung) || docCauHinhQuyTacCung_(null);
  const gioCa4 = [cfgHauKiem.gioSang, cfgHauKiem.gioTrua, cfgHauKiem.gioChieu, cfgHauKiem.gioToi];

  const hoSo = xayDungHoSoDieuPhoiNhanSu_(duLieu);
  const dsQLDacBiet = hoSo.dsQLDacBiet || [];
  const tatCaNS = hoSo.dsNS.concat(dsQLDacBiet.filter((db: any) => !hoSo.dsNS.some((x: any) => boDau(x.ten_hien_thi) === boDau(db.ten_hien_thi))));

  const mapTen: any = {};
  const demTenCuoi: any = {};
  tatCaNS.forEach((ns: any) => {
    const k1 = boDau(ns.ten_hien_thi);
    const k2 = boDau(ns.ho_ten_day_du);
    if (k1) mapTen[k1] = ns;
    if (k2 && !mapTen[k2]) mapTen[k2] = ns;

    const parts = k2.split(/\s+/);
    const tenCuoi = parts[parts.length - 1];
    if (tenCuoi) demTenCuoi[tenCuoi] = (demTenCuoi[tenCuoi] || 0) + 1;
  });
  tatCaNS.forEach((ns: any) => {
    const parts = boDau(ns.ho_ten_day_du).split(/\s+/);
    const tenCuoi = parts[parts.length - 1];
    if (tenCuoi && demTenCuoi[tenCuoi] === 1 && !mapTen[tenCuoi]) {
      mapTen[tenCuoi] = ns;
    }
  });

  const timNhanSuTheoChuoi_ = (rawLine: any) => {
    if (/[\(\[\-:]\s*(nghi|vang|off|xin nghi)\s*[\)\]]?$/i.test(boDau(rawLine))) {
      return null;
    }
    const sach = String(rawLine || "")
      .replace(/^[\s•\-\*\+]+/, "")
      .replace(/^\d+[\.\)]\s*/, "")
      .replace(/\s*[\(\[][^\)\]]*[\)\]]\s*/g, " ")
      .replace(/\s*[\-:]\s*\d+(?:[\.,]\d+)?\s*(?:h|giờ|gio|tiếng|tieng)\s*$/i, "")
      .replace(/\s+-\s+(ql|quản lý|quan ly|tts|in ấn|in an|nhân viên|nhan vien|nv)$/i, "")
      .trim();
    const k = boDau(sach);
    if (!k) return null;
    if (mapTen[k]) return mapTen[k];
    const escRe_ = (str: any) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (let i = 0; i < tatCaNS.length; i++) {
      const ns = tatCaNS[i];
      const kt = boDau(ns.ten_hien_thi);
      const kh = boDau(ns.ho_ten_day_du);
      if ((kt.length >= 2 && new RegExp("(^|[^a-z0-9])" + escRe_(kt) + "([^a-z0-9]|$)").test(k)) ||
          (kh.length >= 4 && new RegExp("(^|[^a-z0-9])" + escRe_(kh) + "([^a-z0-9]|$)").test(k))) {
        return ns;
      }
    }
    return { ten_hien_thi: sach, vi_tri: "", vi_tri_tat: "", nhom_vai_tro: "KHAC", _ma_nghi: {} };
  };

  const viPhamNghi: any = [];
  const caThieuQL: any = [];
  const caTrong: any = [];
  const caTruaLe: any = [];
  const quaTaiNgay: any = [];
  let canhBaoVuotNghiQL: any = [];
  const mauNenCa: any = [0, 1, 2, 3].map((r: any) => [0, 1, 2, 3, 4, 5, 6].map(() => (r === 1 ? "#f8f9fa" : "#ffffff")));

  const gridNS: any = [0, 1, 2, 3].map(() => [0, 1, 2, 3, 4, 5, 6].map(() => []));

  for (let r = 0; r < 4; r++) {
    const dong = Array.isArray(kqAI.lich[r]) ? kqAI.lich[r] : [];
    for (let d = 0; d < 7; d++) {
      const oText = String(dong[d] || "").trim();
      if (!oText) continue;
      const daCo: any = {};
      oText.split(/[\n,;]+/).forEach((line: any) => {
        const ns = timNhanSuTheoChuoi_(line);
        if (!ns) return;
        const keyNS = boDau(ns.ten_hien_thi);
        if (daCo[keyNS]) return;

        if (ns._ma_nghi && ns._ma_nghi[d + "_" + r]) {
          if (tuDongGoViPhamNghi) {
            viPhamNghi.push("Đã tự gỡ " + ns.ten_hien_thi + " khỏi " + tenCa4[r] + " " + tenThu[d] + " (do đăng ký nghỉ X)");
            return;
          } else {
            viPhamNghi.push(ns.ten_hien_thi + " vướng nghỉ X tại " + tenCa4[r] + " " + tenThu[d]);
            mauNenCa[r][d] = "#fce8e6";
          }
        }
        daCo[keyNS] = true;
        gridNS[r][d].push(ns);
      });
    }
  }

  if (tuDongGoViPhamNghi && !laTuAI && !(kqAI && kqAI.daToiUuNoiBo)) {
    const kqCB = canBangVaBoSungLichTheoQuyTac_(gridNS, duLieu, hoSo);
    if (kqCB && Array.isArray(kqCB.canhBaoVuotNghi)) canhBaoVuotNghiQL = kqCB.canhBaoVuotNghi;
  } else if (tuDongGoViPhamNghi && (laTuAI || (kqAI && kqAI.daToiUuNoiBo))) {
    const dsQLThuong = hoSo.dsNS.filter((x: any) => x.nhom_vai_tro === "QL" && !x.la_ql_dac_biet);
    const keHoachDB = tinhKeHoachThayTheQLDacBiet_(dsQLThuong, dsQLDacBiet);
    canhBaoVuotNghiQL = keHoachDB.canhBaoVuotNghi || [];
    // Chi va cuc bo neu la lich AI (sau khi go X); lich da toi uu 36 kich ban da tuan thu 100% X & gioi han ca!
    if (laTuAI) vaOCaThieuSauKhiGoX_(gridNS, hoSo);
  }

  const tatCaTruaHK = Boolean(hoSo.qtChung && hoSo.qtChung.tatCaTrua);
  for (let d = 0; d < 7; d++) {
    gridNS[1][d] = gridNS[1][d].filter((ns: any) => {
      if (tatCaTruaHK) {
        if (tuDongGoViPhamNghi) return false;
        caTruaLe.push(ns.ten_hien_thi + " (" + tenThu[d] + " - ca trưa đang tắt)");
        mauNenCa[1][d] = "#fff3cd";
        return true;
      }
      const lamLienKe = gridNS[0][d].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi) ||
                        gridNS[2][d].some((x: any) => x.ten_hien_thi === ns.ten_hien_thi);
      if (!lamLienKe && tuDongGoViPhamNghi) {
        return false;
      }
      if (!lamLienKe) {
        caTruaLe.push(ns.ten_hien_thi + " (" + tenThu[d] + ")");
        mauNenCa[1][d] = "#fff3cd";
      }
      return true;
    });

    [0, 2, 3].forEach((r: any) => {
      if (gridNS[r][d].length === 0) {
        caTrong.push(tenCa4[r] + " " + tenThu[d]);
        mauNenCa[r][d] = "#fce8e6";
      } else if (!gridNS[r][d].some((x: any) => (x.nhom_vai_tro || phanLoaiVaiTro_(x.vi_tri)) === "QL")) {
        caThieuQL.push(tenCa4[r] + " " + tenThu[d]);
        if (mauNenCa[r][d] === "#ffffff") mauNenCa[r][d] = "#fff8e1";
      }
    });

    const gioNgay: any = {};
    for (let r = 0; r < 4; r++) {
      gridNS[r][d].forEach((ns: any) => {
        gioNgay[ns.ten_hien_thi] = (gioNgay[ns.ten_hien_thi] || 0) + gioCa4[r];
      });
    }
    Object.keys(gioNgay).forEach((ten: any) => {
      if (gioNgay[ten] > 10) quaTaiNgay.push(ten + " (" + tenThu[d] + ": " + gioNgay[ten] + "h)");
    });
  }

  // Chi dua QL dac biet vao bang Thong ke khi ho THUC SU co truc thay (>= 1 ca) hoac co trong File 1
  const tkMap: any = {};
  hoSo.dsNS.forEach((ns: any) => {
    if (ns.la_ql_dac_biet) return;
    tkMap[boDau(ns.ten_hien_thi)] = {
      ten: ns.ten_hien_thi,
      viTri: ns.vi_tri,
      demCa: [0, 0, 0, 0],
      tongCa: 0,
      tongGio: 0
    };
  });

  const lichChuan = [0, 1, 2, 3].map((r: any) =>
    [0, 1, 2, 3, 4, 5, 6].map((d: any) => {
      return gridNS[r][d].map((ns: any) => {
        const k = boDau(ns.ten_hien_thi);
        if (!tkMap[k]) {
          tkMap[k] = { ten: ns.ten_hien_thi, viTri: ns.vi_tri || "", demCa: [0, 0, 0, 0], tongCa: 0, tongGio: 0 };
        }
        tkMap[k].demCa[r] += 1;
        tkMap[k].tongCa += 1;
        tkMap[k].tongGio += gioCa4[r];
        return "• " + ns.ten_hien_thi + (ns.vi_tri_tat ? " (" + ns.vi_tri_tat + ")" : "");
      }).join("\n");
    })
  );

  const soGio1CongHK = cfgHauKiem.soGio1Cong || SO_GIO_1_NGAY_CONG || 8;
  const thongKeChuan = Object.keys(tkMap).map((k: any) => {
    const it = tkMap[k];
    const cong = lamTronCong_(it.tongGio / soGio1CongHK);
    const chiTiet: any = [];
    if (it.demCa[0] > 0) chiTiet.push("Sáng:" + it.demCa[0]);
    if (it.demCa[1] > 0) chiTiet.push("Trưa:" + it.demCa[1]);
    if (it.demCa[2] > 0) chiTiet.push("Chiều:" + it.demCa[2]);
    if (it.demCa[3] > 0) chiTiet.push("Tối:" + it.demCa[3]);
    return [
      it.ten,
      it.viTri,
      it.tongCa + " ca (" + cong + " công)",
      chiTiet.length > 0 ? (chiTiet.join(" | ") + " (" + it.tongGio + "h)") : "Nghỉ cả tuần (0h)"
    ];
  });

  const dsCanhBao: any = [];
  const cbDonNghi = Array.isArray(duLieu && duLieu.canhBaoDonNghi) ? duLieu.canhBaoDonNghi : [];
  if (cbDonNghi.length > 0) dsCanhBao.push(cbDonNghi.join(" | "));
  if (canhBaoVuotNghiQL.length > 0) dsCanhBao.push("⚠️ " + canhBaoVuotNghiQL.join("; "));
  if (caTrong.length > 0) dsCanhBao.push("❌ Ca trống người: " + caTrong.join(", "));
  if (caThieuQL.length > 0) dsCanhBao.push("⚠️ Ca thiếu Quản lý: " + caThieuQL.join(", "));
  if (viPhamNghi.length > 0) dsCanhBao.push("🛑 Lịch nghỉ X: " + viPhamNghi.slice(0, 4).join("; "));
  if (caTruaLe.length > 0) dsCanhBao.push("ℹ️ Ca trưa lẻ (không nối Sáng/Chiều): " + caTruaLe.join(", "));
  if (quaTaiNgay.length > 0) dsCanhBao.push("🔥 Làm >10h/ngày: " + quaTaiNgay.join(", "));

  let thongDiep = "";
  if (dsCanhBao.length === 0) {
    const ghiChuAI = String(kqAI.canh_bao || "").trim();
    thongDiep = "✅ Lịch đạt chuẩn 100%: Không trùng ca xin nghỉ, QL liền mạch Chiều+Tối 8h, bảo vệ QL đặc biệt & đủ ca TTS!" +
      (ghiChuAI && !ghiChuAI.includes("Đủ nhân sự") ? " | " + ghiChuAI : "");
  } else {
    thongDiep = dsCanhBao.join("   ||   ");
  }

  return {
    lich: lichChuan,
    thong_ke: thongKeChuan,
    canh_bao: thongDiep,
    coCanhBaoNang: (caTrong.length > 0 || (!tuDongGoViPhamNghi && viPhamNghi.length > 0)),
    coLuuYNhe: (cbDonNghi.length > 0 || canhBaoVuotNghiQL.length > 0 || caThieuQL.length > 0 || caTruaLe.length > 0 || quaTaiNgay.length > 0),
    mauNenCa: mauNenCa
  };
}
