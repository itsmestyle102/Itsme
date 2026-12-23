/**
 * Shared Email Media Normalizer & Cloudflare DNS Anti-Spam Checker (SPF / DKIM / DMARC / MX)
 * Supports Cloudflare R2 (img.itsme.style), Google Drive share links, Cloudinary, and standard HTTPS images.
 */

export interface NormalizedEmailImage {
  rawUrl: string;
  embedUrl: string;
  provider: 'r2' | 'gdrive' | 'cloudinary' | 'external';
  providerLabel: string;
  driveFileId?: string;
}

export function extractGoogleDriveFileId(rawUrl: string): string {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  // https://drive.google.com/file/d/<ID>/view?usp=sharing
  const m1 = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/i);
  if (m1) return m1[1];
  // https://drive.google.com/open?id=<ID> or uc?export=view&id=<ID> or thumbnail?id=<ID>
  const m2 = s.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/i);
  if (m2) return m2[1];
  // https://lh3.googleusercontent.com/d/<ID>=w1200
  const m3 = s.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/i);
  if (m3) return m3[1];
  return '';
}

export function normalizeEmailImageUrl(rawUrl: string): NormalizedEmailImage | null {
  const raw = String(rawUrl || '').trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return null;

  const driveId = extractGoogleDriveFileId(raw);
  if (driveId) {
    return {
      rawUrl: raw,
      embedUrl: `https://lh3.googleusercontent.com/d/${driveId}=w1200`,
      provider: 'gdrive',
      providerLabel: 'Google Drive (đã chuẩn hóa ảnh trực tiếp)',
      driveFileId: driveId,
    };
  }

  if (/img\.itsme\.style|r2\.dev|cdn\.itsme\.style\/r2\//i.test(raw)) {
    return {
      rawUrl: raw,
      embedUrl: raw,
      provider: 'r2',
      providerLabel: 'Cloudflare R2',
    };
  }

  if (/res\.cloudinary\.com/i.test(raw)) {
    return {
      rawUrl: raw,
      embedUrl: raw,
      provider: 'cloudinary',
      providerLabel: 'Cloudinary',
    };
  }

  return {
    rawUrl: raw,
    embedUrl: raw,
    provider: 'external',
    providerLabel: 'Link ảnh HTTPS',
  };
}

export function parseEmailImageUrls(rawMultiLine: string): NormalizedEmailImage[] {
  const lines = String(rawMultiLine || '')
    .replace(/\r\n/g, '\n')
    .split(/[\n]+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const out: NormalizedEmailImage[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const norm = normalizeEmailImageUrl(line);
    if (norm && !seen.has(norm.embedUrl)) {
      seen.add(norm.embedUrl);
      out.push(norm);
    }
  }
  return out.slice(0, 6);
}

export function renderEmailImagesPreviewHtml(rawMultiLine: string, websiteUrl = 'https://itsme.style'): string {
  const images = parseEmailImageUrls(rawMultiLine);
  if (!images.length) return '';
  const safeSite = String(websiteUrl || 'https://itsme.style').replace(/"/g, '&quot;');
  return images
    .map((img, idx) => {
      const safeSrc = img.embedUrl.replace(/"/g, '&quot;');
      return `
        <div style="margin:14px 0;text-align:center;">
          <a href="${safeSite}" target="_blank" rel="noopener noreferrer" style="display:inline-block;text-decoration:none;max-width:100%;">
            <img
              src="${safeSrc}"
              alt="ITSME Studio #${idx + 1}"
              style="width:100%;max-width:540px;height:auto;display:block;margin:0 auto;border-radius:12px;border:1px solid #e2e8f0;"
            />
          </a>
        </div>
      `;
    })
    .join('');
}

export function extractDomainFromEmailAddress(rawFrom: string, fallback = 'itsme.style'): string {
  const s = String(rawFrom || '').trim();
  const match = s.match(/@([a-z0-9.-]+\.[a-z]{2,})/i);
  return match ? match[1].toLowerCase() : fallback;
}

export interface DnsRecordCheckItem {
  key: 'spf' | 'dkim' | 'dmarc' | 'mx';
  title: string;
  status: 'pass' | 'warn' | 'fail';
  summary: string;
  records: string[];
  hint: string;
}

export interface DomainDnsHealthReport {
  domain: string;
  checkedAt: string;
  overallStatus: 'pass' | 'partial' | 'fail';
  overallLabel: string;
  score: number;
  checks: DnsRecordCheckItem[];
}

async function queryCloudflareDoh(name: string, type: 'TXT' | 'MX' | 'CNAME'): Promise<string[]> {
  try {
    const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/dns-json' },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const json = await res.json();
    const answers = Array.isArray(json?.Answer) ? json.Answer : [];
    return answers
      .map((a: any) => String(a?.data || '').replace(/^"|"$/g, '').replace(/"\s*"/g, '').trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function checkDomainEmailDns(rawDomainOrFrom: string): Promise<DomainDnsHealthReport> {
  const domain = extractDomainFromEmailAddress(rawDomainOrFrom, String(rawDomainOrFrom || 'itsme.style').trim().toLowerCase() || 'itsme.style')
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');

  const [
    rootTxt,
    sendTxt,
    dmarcTxt,
    rootMx,
    sendMx,
    dkimResend,
    dkimBrevo1,
    dkimBrevo2,
    dkimMail,
  ] = await Promise.all([
    queryCloudflareDoh(domain, 'TXT'),
    queryCloudflareDoh(`send.${domain}`, 'TXT'),
    queryCloudflareDoh(`_dmarc.${domain}`, 'TXT'),
    queryCloudflareDoh(domain, 'MX'),
    queryCloudflareDoh(`send.${domain}`, 'MX'),
    queryCloudflareDoh(`resend._domainkey.${domain}`, 'TXT'),
    queryCloudflareDoh(`brevo1._domainkey.${domain}`, 'CNAME'),
    queryCloudflareDoh(`brevo2._domainkey.${domain}`, 'CNAME'),
    queryCloudflareDoh(`mail._domainkey.${domain}`, 'TXT'),
  ]);

  const spfRecords = [...rootTxt, ...sendTxt].filter((r) => /v=spf1/i.test(r));
  const hasResendSpf = spfRecords.some((r) => /amazonses|resend/i.test(r));
  const hasBrevoSpf = spfRecords.some((r) => /brevo|sendinblue/i.test(r));
  const spfCheck: DnsRecordCheckItem = spfRecords.length
    ? {
        key: 'spf',
        title: 'SPF (Giấy thông hành máy chủ gửi)',
        status: hasResendSpf || hasBrevoSpf ? 'pass' : 'warn',
        summary:
          hasResendSpf && hasBrevoSpf
            ? 'Đã xác thực cả Resend + Brevo (siêu chuẩn!)'
            : hasResendSpf
              ? 'Đã xác thực chuẩn Resend (cskh@itsme.style)'
              : hasBrevoSpf
                ? 'Đã xác thực chuẩn Brevo (cskh@itsme.style)'
                : 'Đã có bản ghi SPF gốc — nhớ xác thực Domain trên Resend/Brevo để gắn đầy đủ.',
        records: spfRecords,
        hint: 'Resend tự gắn SPF ở send.itsme.style; Brevo thêm include:spf.brevo.com vào SPF gốc.',
      }
    : {
        key: 'spf',
        title: 'SPF (Giấy thông hành máy chủ gửi)',
        status: 'fail',
        summary: 'Chưa thấy bản ghi SPF trên tên miền này.',
        records: [],
        hint: 'Vào resend.com → Domains → Add Domain itsme.style → bấm "Sign in to Cloudflare" để tự gắn 1 chạm!',
      };

  const dkimFound: string[] = [];
  if (dkimResend.some((r) => /v=DKIM1|p=/i.test(r))) dkimFound.push(`Resend (resend._domainkey.${domain}): OK`);
  if (dkimBrevo1.length || dkimBrevo2.length) dkimFound.push(`Brevo (brevo1/2._domainkey.${domain}): OK`);
  if (dkimMail.some((r) => /v=DKIM1|p=/i.test(r))) dkimFound.push(`DKIM (mail._domainkey.${domain}): OK`);

  const dkimCheck: DnsRecordCheckItem = dkimFound.length
    ? {
        key: 'dkim',
        title: 'DKIM (Chữ ký số chống giả mạo)',
        status: 'pass',
        summary: `Đã bật chữ ký số hợp lệ (${dkimFound.length} nguồn xác thực).`,
        records: dkimFound,
        hint: 'Chữ ký số giúp Gmail xác nhận 100% thư là do chính ITSME gửi đi, không bị giả mạo.',
      }
    : {
        key: 'dkim',
        title: 'DKIM (Chữ ký số chống giả mạo)',
        status: 'fail',
        summary: 'Chưa phát hiện khóa DKIM cho Resend hoặc Brevo.',
        records: [],
        hint: 'Vào Resend (hoặc Brevo) → Domains → Authenticate with Cloudflare để tự thêm bản ghi DKIM.',
      };

  const dmarcRecords = dmarcTxt.filter((r) => /v=DMARC1/i.test(r));
  const dmarcCheck: DnsRecordCheckItem = dmarcRecords.length
    ? {
        key: 'dmarc',
        title: 'DMARC (Chứng nhận uy tín tên miền)',
        status: 'pass',
        summary: 'Đã cấu hình DMARC đạt chuẩn chống Spam Gmail/Yahoo 2026!',
        records: dmarcRecords,
        hint: 'Giúp Gmail tin cậy và đưa thư vào Hộp thư chính.',
      }
    : {
        key: 'dmarc',
        title: 'DMARC (Chứng nhận uy tín tên miền)',
        status: 'warn',
        summary: 'Chưa có bản ghi _dmarc — nên thêm 1 dòng TXT trên Cloudflare DNS.',
        records: [],
        hint: `Thêm bản ghi TXT trên Cloudflare: Name = _dmarc, Content = v=DMARC1; p=none; rua=mailto:itsmestyle102@gmail.com`,
      };

  const allMx = [...rootMx.map((m) => `${domain}: ${m}`), ...sendMx.map((m) => `send.${domain}: ${m}`)];
  const mxCheck: DnsRecordCheckItem = allMx.length
    ? {
        key: 'mx',
        title: 'MX / Email Routing (Nhận phản hồi & Bounce)',
        status: 'pass',
        summary: `Đã cấu hình ${allMx.length} bản ghi MX trên Cloudflare.`,
        records: allMx,
        hint: 'Khách bấm Trả lời (Reply-To) vẫn tự đi thẳng về itsmestyle102@gmail.com.',
      }
    : {
        key: 'mx',
        title: 'MX / Email Routing (Nhận phản hồi & Bounce)',
        status: 'warn',
        summary: 'Chưa bật Cloudflare Email Routing (tùy chọn — Reply-To về Gmail vẫn hoạt động bình thường).',
        records: [],
        hint: 'Tùy chọn: Cloudflare → Email → Email Routing → bật chuyển tiếp cskh@itsme.style → itsmestyle102@gmail.com.',
      };

  const checks = [spfCheck, dkimCheck, dmarcCheck, mxCheck];
  const corePass = [spfCheck, dkimCheck, dmarcCheck].filter((c) => c.status === 'pass').length;
  const score =
    (spfCheck.status === 'pass' ? 35 : spfCheck.status === 'warn' ? 15 : 0) +
    (dkimCheck.status === 'pass' ? 35 : 0) +
    (dmarcCheck.status === 'pass' ? 20 : 0) +
    (mxCheck.status === 'pass' ? 10 : 0);

  let overallStatus: 'pass' | 'partial' | 'fail' = 'fail';
  let overallLabel = 'Chưa gắn DNS tên miền riêng (hiện vẫn gửi an toàn bằng Gmail chuẩn)';
  if (corePass === 3) {
    overallStatus = 'pass';
    overallLabel = `✅ Đạt chuẩn chống Spam (${score}/100) — Tên miền ${domain} sẵn sàng vào Hộp thư chính!`;
  } else if (corePass >= 1 || score >= 35) {
    overallStatus = 'partial';
    overallLabel = `⚠️ Gần đạt chuẩn (${score}/100) — bổ sung thêm mục màu vàng/đỏ bên dưới để đạt 100%!`;
  }

  return {
    domain,
    checkedAt: new Date().toLocaleTimeString('vi-VN'),
    overallStatus,
    overallLabel,
    score,
    checks,
  };
}
