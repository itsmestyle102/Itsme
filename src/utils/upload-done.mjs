import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';

const RECYCLE_LIST_ENV = 'ITSME_RECYCLE_LIST';

const POWERSHELL_RECYCLE_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  "$ProgressPreference = 'SilentlyContinue'",
  'try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch {}',
  'Add-Type -AssemblyName Microsoft.VisualBasic',
  `$listPath = $env:${RECYCLE_LIST_ENV}`,
  'if (-not $listPath -or -not [System.IO.File]::Exists($listPath)) { exit 1 }',
  '$raw = [System.IO.File]::ReadAllText($listPath, [System.Text.Encoding]::UTF8)',
  '$parsed = ConvertFrom-Json -InputObject $raw',
  '$items = @($parsed)',
  "$sid = ''",
  "try { $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value } catch { $sid = '' }",
  '$driveCache = @{}',
  '$results = New-Object System.Collections.ArrayList',
  'for ($i = 0; $i -lt $items.Count; $i++) {',
  '  $p = [string]$items[$i]',
  '  $isFixed = $false',
  "  $driveLetter = ''",
  '  try {',
  '    $root = [System.IO.Path]::GetPathRoot($p)',
  "    if ($root -and ($root -match '^([A-Za-z]):\\\\?$')) {",
  "      $driveLetter = $Matches[1].ToUpperInvariant() + ':'",
  '      $di = New-Object System.IO.DriveInfo($root)',
  '      if ($di.DriveType -eq [System.IO.DriveType]::Fixed) {',
  '        $isFixed = $true',
  '      }',
  '    }',
  '  } catch {',
  '    $isFixed = $false',
  '  }',
  '  if (-not $isFixed) {',
  "    [void]$results.Add([PSCustomObject]@{ i = $i; ok = $false; code = 'NOT_FIXED'; msg = '' })",
  '    continue',
  '  }',
  '  if (-not $driveCache.ContainsKey($driveLetter)) {',
  '    $state = @{ ok = $false; free = [int64]0 }',
  '    try {',
  "      if ([string]::IsNullOrWhiteSpace($sid)) { throw 'no-sid' }",
  '      $vols = @(Get-CimInstance -ClassName Win32_Volume -Filter ("DriveLetter=\'" + $driveLetter + "\'") -ErrorAction Stop)',
  "      if ($vols.Count -lt 1 -or -not $vols[0].DeviceID) { throw 'no-vol' }",
  '      $devId = [string]$vols[0].DeviceID',
  "      if (-not ($devId -match '(\\{[0-9A-Fa-f-]+\\})')) { throw 'no-guid' }",
  '      $guid = $Matches[1]',
  "      $regPath = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\BitBucket\\Volume\\' + $guid",
  '      $reg = Get-ItemProperty -LiteralPath $regPath -ErrorAction Stop',
  "      $nukeProp = $reg.PSObject.Properties['NukeOnDelete']",
  "      $capProp = $reg.PSObject.Properties['MaxCapacity']",
  "      if ($null -eq $nukeProp -or $null -eq $capProp) { throw 'no-prop' }",
  '      $nukeVal = [int64]$nukeProp.Value',
  '      $capMb = [int64]$capProp.Value',
  "      if ($nukeVal -ne 0 -or $capMb -le 0) { throw 'bin-off' }",
  '      $usedBytes = [int64]0',
  "      $binDir = $driveLetter + '\\$Recycle.Bin\\' + $sid",
  '      if ([System.IO.Directory]::Exists($binDir)) {',
  '        $stack = New-Object System.Collections.Stack',
  '        $stack.Push((New-Object System.IO.DirectoryInfo($binDir)))',
  '        while ($stack.Count -gt 0) {',
  '          $cur = $stack.Pop()',
  '          foreach ($fi in $cur.GetFiles()) {',
  '            $usedBytes += [int64]$fi.Length',
  '          }',
  '          foreach ($sub in $cur.GetDirectories()) {',
  '            if (($sub.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -eq 0) {',
  '              $stack.Push($sub)',
  '            }',
  '          }',
  '        }',
  '      }',
  '      $freeBytes = ($capMb * [int64]1MB) - $usedBytes - ([int64]5MB)',
  '      $state = @{ ok = $true; free = $freeBytes }',
  '    } catch {',
  '      $state = @{ ok = $false; free = [int64]0 }',
  '    }',
  '    $driveCache[$driveLetter] = $state',
  '  }',
  '  $binState = $driveCache[$driveLetter]',
  '  if (-not $binState.ok) {',
  "    [void]$results.Add([PSCustomObject]@{ i = $i; ok = $false; code = 'NO_BIN'; msg = '' })",
  '    continue',
  '  }',
  '  $fileSize = [int64]0',
  '  try {',
  '    $fileSize = [int64][System.IO.FileInfo]::new($p).Length',
  '  } catch {',
  '    $m = if ($_.Exception -and $_.Exception.Message) { $_.Exception.Message } else { [string]$_ }',
  "    [void]$results.Add([PSCustomObject]@{ i = $i; ok = $false; code = 'ERR'; msg = $m })",
  '    continue',
  '  }',
  '  if ($fileSize -gt $binState.free) {',
  "    [void]$results.Add([PSCustomObject]@{ i = $i; ok = $false; code = 'BIN_FULL'; msg = '' })",
  '    continue',
  '  }',
  '  try {',
  "    [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($p, 'OnlyErrorDialogs', 'SendToRecycleBin')",
  '    $binState.free -= $fileSize',
  "    [void]$results.Add([PSCustomObject]@{ i = $i; ok = $true; code = ''; msg = '' })",
  '  } catch {',
  '    $m = if ($_.Exception -and $_.Exception.Message) { $_.Exception.Message } else { [string]$_ }',
  "    [void]$results.Add([PSCustomObject]@{ i = $i; ok = $false; code = 'ERR'; msg = $m })",
  '  }',
  '}',
  'ConvertTo-Json -InputObject @($results.ToArray()) -Depth 3 -Compress',
].join('\n');

const ENCODED_RECYCLE_COMMAND = Buffer.from(POWERSHELL_RECYCLE_SCRIPT, 'utf16le').toString('base64');

function toCount(value) {
  if (Array.isArray(value)) return value.length;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.trunc(num) : 0;
}

function isInsideRoot(rootAbs, targetAbs) {
  const rootNorm = path.resolve(rootAbs);
  const targetNorm = path.resolve(targetAbs);
  const rel = path.relative(rootNorm.toLowerCase(), targetNorm.toLowerCase());
  if (!rel) return false;
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || rel.startsWith('../')) return false;
  if (path.isAbsolute(rel)) return false;
  return true;
}

function formatFileWithFolder(filePath) {
  const normalized = String(filePath || '').trim();
  if (!normalized) return '';
  const parts = normalized.split(/[\\/]+/).filter(Boolean);
  if (parts.length <= 1) return normalized;
  if (!path.isAbsolute(normalized) && parts.length <= 3) {
    return parts.join(path.sep);
  }
  const hasKnownTop =
    parts.length >= 3 &&
    /^(image-upload|change-pic|change_pic|sub-pic|sub-pic-change-pic)$/i.test(parts[parts.length - 3]);
  return parts.slice(-(hasKnownTop ? 3 : 2)).join(path.sep);
}

function isDeleteConfirmed(answer) {
  const clean = String(answer ?? '').normalize('NFC').trim().toLocaleLowerCase('vi');
  return clean === 'xoa' || clean === 'xóa';
}

function translateDeleteFailure(entry, runRes) {
  if (entry?.code === 'NOT_FIXED') {
    return 'Ảnh nằm trên ổ đĩa rời hoặc ổ mạng (không có Thùng rác nên giữ lại để tránh mất hẳn).';
  }
  if (entry?.code === 'NO_BIN') {
    return 'Thùng rác của ổ đĩa này đang tắt hoặc không đọc được, nên giữ ảnh lại để tránh mất hẳn.';
  }
  if (entry?.code === 'BIN_FULL') {
    return 'Thùng rác không đủ chỗ nên giữ ảnh lại để tránh mất hẳn. Bạn dọn Thùng rác rồi chạy lại.';
  }
  const rawMsg = String(entry?.msg || '');
  if (/being used by another process|sharing violation|cannot access the file/i.test(rawMsg)) {
    return 'Ảnh đang được mở ở chương trình khác nên chưa xóa được.';
  }
  if (/access.*denied|unauthorized/i.test(rawMsg)) {
    return 'Máy không cho phép xóa ảnh này.';
  }
  if (runRes?.error || (typeof runRes?.status === 'number' && runRes.status !== 0)) {
    return 'Không mở được Thùng rác trên máy nên ảnh vẫn được giữ nguyên.';
  }
  return 'Chưa đưa được ảnh vào Thùng rác nên vẫn giữ nguyên tại chỗ.';
}

function parsePowerShellReport(stdout) {
  const map = new Map();
  const text = String(stdout || '').trim();
  if (!text) return map;

  const candidates = [text];
  const lastLine = text.split(/\r?\n/).filter((l) => l.trim()).pop();
  if (lastLine && lastLine !== text) candidates.push(lastLine.trim());

  for (const raw of candidates) {
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' ? [parsed] : [];
      for (const item of list) {
        if (item && typeof item.i === 'number') {
          map.set(item.i, item);
        }
      }
      if (map.size > 0) return map;
    } catch {
      // thử dòng cuối
    }
  }
  return map;
}

/**
 * Tóm tắt tiếng Việt dễ hiểu trước khi đăng: có bao nhiêu ảnh mới, thay mới, đã có trên web hay cần xem lại.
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
    lines.push(`Đã có trên web: ${nAlreadyOnWeb} file (không đăng lại, ảnh vẫn ở nguyên chỗ cũ).`);
  }

  if (nHeld > 0) {
    lines.push(`Giữ nguyên tại chỗ cần xem lại: ${nHeld} file.`);
  }

  return lines;
}

/**
 * Báo cáo sau khi xử lý xong: giữ bao nhiêu, đã đưa bao nhiêu vào Thùng rác, file nào chưa xóa được hay chưa chắc lên web.
 * Số nào bằng 0 thì bỏ dòng đó.
 */
export function keptReportLines({ kept = 0, deleted = 0, failed = [], unsure = 0 } = {}) {
  const nKept = toCount(kept);
  const nDeleted = toCount(deleted);
  const nUnsure = toCount(unsure);
  const failedList = Array.isArray(failed) ? failed : [];
  const lines = [];

  if (nDeleted > 0) {
    lines.push(`Đã đưa ${nDeleted} file vào Thùng rác (mở Thùng rác trên màn hình để lấy lại).`);
  }

  if (nKept > 0) {
    lines.push(`Đã giữ nguyên ${nKept} file tại thư mục cũ.`);
  }

  if (nUnsure > 0) {
    lines.push(`Trong đó ${nUnsure} file chưa chắc đang hiện trên web nên máy không hỏi xóa.`);
  }

  if (failedList.length > 0) {
    lines.push(`Có ${failedList.length} file chưa xóa được (vẫn giữ nguyên tại chỗ):`);
    for (const item of failedList) {
      const fromText = item && item.from ? String(item.from) : '(không rõ file)';
      const errText = item && item.error ? ` (${item.error})` : '';
      lines.push(`  - ${fromText}${errText}`);
    }
  }

  return lines;
}

/**
 * Hỏi chủ shop sau khi đăng xong: bấm Enter để GIỮ ảnh, hoặc gõ XOA rồi Enter để đưa vào Thùng rác.
 * Không phải màn hình gõ trực tiếp (TTY) hoặc danh sách rỗng thì trả false ngay, không in gì.
 */
export function askDeleteAfterUpload({
  files = [],
  input = process.stdin,
  output = process.stdout,
  isTTY = Boolean(input?.isTTY),
} = {}) {
  const list = Array.isArray(files)
    ? files.map((f) => (typeof f === 'string' ? f.trim() : '')).filter(Boolean)
    : [];

  if (!isTTY || list.length === 0 || !input || input.destroyed || input.readableEnded) {
    return Promise.resolve(false);
  }

  const maxShown = 10;
  const shown = list.slice(0, maxShown);
  const introLines = ['', `Đã chắc chắn lên web ${list.length} file:`];
  for (const file of shown) {
    introLines.push(`  - ${formatFileWithFolder(file)}`);
  }
  if (list.length > maxShown) {
    introLines.push(`  ... và ${list.length - maxShown} file khác.`);
  }
  introLines.push('Ảnh hiện vẫn được giữ nguyên tại thư mục cũ.');

  const promptText =
    'Bấm Enter để GIỮ ảnh, hoặc gõ chữ XOA rồi bấm Enter để đưa vào Thùng rác: ';

  for (const line of introLines) {
    output.write(`${line}\n`);
  }

  return new Promise((resolve) => {
    let settled = false;
    const rl = readline.createInterface({
      input,
      output,
      terminal: Boolean(input.isTTY && output?.isTTY),
    });

    const finish = (value) => {
      if (settled) return;
      settled = true;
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
      resolve(value);
    };

    const onClose = () => finish(false);
    const onSigint = () => {
      output.write('\n');
      finish(false);
    };

    rl.on('SIGINT', onSigint);
    rl.on('close', onClose);

    rl.question(promptText, (answer) => {
      finish(isDeleteConfirmed(answer));
    });
  });
}

/**
 * Đưa các file ảnh hợp lệ (chỉ file thường nằm trong rootDirs, trên ổ đĩa cố định của Windows) vào Thùng rác.
 * Tuyệt đối không xóa vĩnh viễn ảnh; chỉ xóa file danh sách tạm trong thư mục tạm của máy.
 */
export function sendToRecycleBin(fullPaths, { rootDirs = [], runImpl = spawnSync } = {}) {
  const deleted = [];
  const failed = [];

  const inputList = Array.isArray(fullPaths)
    ? fullPaths.map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean)
    : [];

  if (inputList.length === 0) {
    return { deleted, failed };
  }

  if (process.platform !== 'win32') {
    for (const raw of inputList) {
      failed.push({
        from: raw,
        error: 'Tính năng đưa vào Thùng rác chỉ dùng được trên máy tính Windows.',
      });
    }
    return { deleted, failed };
  }

  const rawRoots = Array.isArray(rootDirs)
    ? rootDirs
    : typeof rootDirs === 'string'
      ? [rootDirs]
      : [];
  const resolvedRoots = rawRoots
    .map((r) => (typeof r === 'string' ? r.trim() : ''))
    .filter(Boolean)
    .map((r) => path.resolve(r));
  const realRoots = resolvedRoots.map((r) => {
    try {
      return fs.realpathSync(r);
    } catch {
      return r;
    }
  });

  const seenLower = new Set();
  const validPaths = [];

  for (const rawPath of inputList) {
    const fileAbs = path.resolve(rawPath);
    const dedupKey = fileAbs.toLowerCase();
    if (seenLower.has(dedupKey)) continue;
    seenLower.add(dedupKey);

    if (resolvedRoots.length === 0 || !resolvedRoots.some((root) => isInsideRoot(root, fileAbs))) {
      failed.push({
        from: fileAbs,
        error: 'File nằm ngoài thư mục ảnh được phép xóa nên giữ lại.',
      });
      continue;
    }

    let stat;
    try {
      stat = fs.lstatSync(fileAbs);
    } catch (err) {
      failed.push({
        from: fileAbs,
        error:
          err && err.code === 'ENOENT'
            ? 'Không tìm thấy file ảnh trên máy.'
            : 'Không kiểm tra được file ảnh trên máy.',
      });
      continue;
    }

    if (stat.isSymbolicLink() || !stat.isFile()) {
      failed.push({
        from: fileAbs,
        error: stat.isSymbolicLink()
          ? 'Đây là lối tắt liên kết, không phải file ảnh thật nên giữ lại.'
          : 'Đây là thư mục, không phải file ảnh nên giữ lại.',
      });
      continue;
    }

    try {
      const fileReal = fs.realpathSync(fileAbs);
      if (!realRoots.some((root) => isInsideRoot(root, fileReal))) {
        failed.push({
          from: fileAbs,
          error: 'File nằm ngoài thư mục ảnh được phép xóa nên giữ lại.',
        });
        continue;
      }
    } catch {
      failed.push({
        from: fileAbs,
        error: 'Không xác định được vị trí thật của file ảnh nên giữ lại.',
      });
      continue;
    }

    validPaths.push(fileAbs);
  }

  if (validPaths.length === 0) {
    return { deleted, failed };
  }

  const tempListJsonPath = path.join(
    os.tmpdir(),
    `itsme-recycle-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.json`,
  );

  let runRes = null;
  try {
    fs.writeFileSync(tempListJsonPath, JSON.stringify(validPaths), 'utf8');
    runRes = runImpl(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-EncodedCommand',
        ENCODED_RECYCLE_COMMAND,
      ],
      {
        env: { ...process.env, [RECYCLE_LIST_ENV]: tempListJsonPath },
        encoding: 'utf8',
        windowsHide: true,
      },
    );
  } catch (err) {
    runRes = { error: err };
  } finally {
    try {
      if (fs.existsSync(tempListJsonPath)) {
        fs.unlinkSync(tempListJsonPath);
      }
    } catch {
      // bỏ qua lỗi dọn file danh sách tạm
    }
  }

  const reportByIndex = parsePowerShellReport(runRes?.stdout);

  for (let i = 0; i < validPaths.length; i++) {
    const fileAbs = validPaths[i];
    if (!fs.existsSync(fileAbs)) {
      deleted.push(fileAbs);
    } else {
      failed.push({
        from: fileAbs,
        error: translateDeleteFailure(reportByIndex.get(i), runRes),
      });
    }
  }

  return { deleted, failed };
}
