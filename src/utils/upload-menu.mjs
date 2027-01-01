import readline from 'node:readline';

/**
 * Nội dung bảng chọn khi mở công cụ đăng ảnh.
 * Viết bằng tiếng Việt đời thường, gọn, không thuật ngữ kỹ thuật.
 */
export function MENU_TEXT(changeOnly = false) {
  if (changeOnly) {
    return [
      '==============================================================',
      '  ITSME — CHỈ THAY ẢNH ĐANG CÓ (Change-pic)',
      '==============================================================',
      'Cửa sổ này CHỈ THAY ảnh đang có, lấy ảnh từ thư mục Change-pic',
      '(dùng cho cả ảnh chính, ảnh phụ và hình in).',
      'Đặt đúng số cũ:',
      '  - 51.png: ảnh chính áo 51 | 51-P1 hoặc 51-1: ảnh phụ số 1 của áo 51',
      '  - C1: hình in số 1        | 51-C1: hình in số 1 của áo 51',
      '',
      '  [1] Đăng ảnh, máy TỰ XÓA NỀN giúp ảnh áo còn nền (ảnh đã xóa nền sẵn thì để yên). Bấm Enter là chọn số này.',
      '  [2] Đăng ảnh, GIỮ NGUYÊN NỀN, không xóa nền ảnh nào.',
      '  [3] CHỈ XEM TRƯỚC máy sẽ đăng gì, chưa đăng lên web.',
      '  [0] Thoát.',
      '',
      'Hình in (có chữ C): chọn số nào cũng KHÔNG bị xóa nền.',
      'Đăng xong ảnh vẫn ở nguyên thư mục; máy sẽ hỏi, bạn đồng ý thì mới xóa.',
      '==============================================================',
    ];
  }

  return [
    '==============================================================',
    '  ITSME — ĐĂNG ẢNH LÊN WEB',
    '==============================================================',
    'Thêm ảnh MỚI: bỏ vào Image-upload, đúng thư mục menu.',
    'THAY ảnh đang có: bỏ vào Change-pic, đặt đúng số cũ.',
    'Cách đặt tên file:',
    '  - 51.png: ảnh chính áo 51 | 51-P1 hoặc 51-1: ảnh phụ số 1 của áo 51',
    '  - C1: hình in số 1        | 51-C1: hình in số 1 của áo 51',
    '',
    '  [1] Đăng ảnh, máy TỰ XÓA NỀN giúp ảnh áo còn nền (ảnh đã xóa nền sẵn thì để yên). Bấm Enter là chọn số này.',
    '  [2] Đăng ảnh, GIỮ NGUYÊN NỀN, không xóa nền ảnh nào.',
    '  [3] CHỈ XEM TRƯỚC máy sẽ đăng gì, chưa đăng lên web.',
    '  [0] Thoát.',
    '',
    'Hình in (có chữ C): chọn số nào cũng KHÔNG bị xóa nền.',
    'Đăng xong ảnh vẫn ở nguyên thư mục; máy sẽ hỏi, bạn đồng ý thì mới xóa.',
    '==============================================================',
  ];
}

/**
 * Đọc lựa chọn từ bảng chọn:
 *   '' hoặc '1' -> { args: [] }
 *   '2'         -> { args: ['--skip-bg', '--force-reprocess'] }
 *   '3'         -> { args: ['--dry-run'] }
 *   '0'         -> { exit: true }
 *   khác        -> null
 */
export function parseMenuChoice(text) {
  if (text == null) return null;
  const clean = String(text).trim();
  if (clean === '' || clean === '1') return { args: [] };
  if (clean === '2') return { args: ['--skip-bg', '--force-reprocess'] };
  if (clean === '3') return { args: ['--dry-run'] };
  if (clean === '0') return { exit: true };
  return null;
}

/**
 * In bảng chọn và đợi chủ shop bấm chọn. Chạy được cả khi nhập tay lẫn truyền qua ống (pipe).
 * Khi xong luôn đóng readline và gọi input.pause?.() để bước tiếp theo dùng bàn phím bình thường.
 */
export function askMenu({
  changeOnly = false,
  input = process.stdin,
  output = process.stdout,
} = {}) {
  const withMode = (choice) => {
    if (choice.exit) return { exit: true };
    return {
      args: changeOnly ? ['--change-pic-only', ...choice.args] : [...choice.args],
    };
  };

  for (const line of MENU_TEXT(changeOnly)) {
    output.write(`${line}\n`);
  }

  if (!input || input.destroyed || input.readableEnded) {
    return Promise.resolve({ exit: true });
  }

  const promptText = 'Chọn số (1, 2, 3, 0 hoặc bấm Enter để chọn 1): ';

  return new Promise((resolve) => {
    let settled = false;
    const rl = readline.createInterface({
      input,
      output,
      terminal: Boolean(input.isTTY && output?.isTTY),
    });

    const finish = (result) => {
      if (settled) return;
      settled = true;
      rl.removeListener('line', onLine);
      rl.removeListener('SIGINT', onSigint);
      rl.removeListener('close', onClose);
      try {
        rl.close();
      } catch {
        // bỏ qua lỗi khi đóng
      }
      try {
        input.pause?.();
      } catch {
        // bỏ qua lỗi khi tạm dừng nhập liệu
      }
      resolve(result);
    };

    const onClose = () => finish({ exit: true });
    const onSigint = () => {
      output.write('\n');
      finish({ exit: true });
    };

    const onLine = (line) => {
      if (settled) return;
      const choice = parseMenuChoice(line);
      if (choice) {
        finish(withMode(choice));
        return;
      }
      output.write('Chỉ nhập 1, 2, 3, 0 hoặc bấm Enter.\n');
      rl.prompt();
    };

    rl.on('line', onLine);
    rl.on('SIGINT', onSigint);
    rl.on('close', onClose);

    rl.setPrompt(promptText);
    rl.prompt();
  });
}
