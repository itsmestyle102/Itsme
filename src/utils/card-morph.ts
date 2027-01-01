interface AstroBeforePrepEvent extends Event {
  to?: URL;
}

interface AstroBeforeSwapEvent extends Event {
  from?: URL;
  to?: URL;
  newDocument?: Document;
}

const BOUND_KEY = '__ITSME_CARD_MORPH_BOUND__';

function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}

function parseImagePath(url?: URL | null): { path: string; id: string } | null {
  if (!url || url.origin !== window.location.origin) return null;
  const path = normalizePath(url.pathname);
  const match = path.match(/^\/image\/([^/]+)$/);
  if (!match) return null;
  let id = match[1];
  try {
    id = decodeURIComponent(id);
  } catch {
    // Keep raw segment if percent-encoding is malformed
  }
  return id ? { path, id } : null;
}

function transitionNameFor(id: string): string {
  const raw = `image-${id}`;
  return typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(raw) : raw;
}

function applyCardMorph(
  doc: Document,
  target: { path: string; id: string } | null,
  baseHref: string,
  explicitName?: string,
): void {
  const links = doc.querySelectorAll<HTMLAnchorElement>('#gallery-grid a.product-card-stage[href]');
  let matched: HTMLAnchorElement | null = null;
  for (const link of links) {
    if (link.style.viewTransitionName) {
      link.style.viewTransitionName = '';
    }
    if (matched || !target) continue;
    const rawHref = link.getAttribute('href');
    if (!rawHref) continue;
    try {
      const linkUrl = new URL(rawHref, baseHref);
      if (linkUrl.origin === window.location.origin && normalizePath(linkUrl.pathname) === target.path) {
        matched = link;
      }
    } catch {
      // Ignore malformed href
    }
  }
  if (matched && target) {
    matched.style.viewTransitionName = explicitName || transitionNameFor(target.id);
  }
}

export function initCardMorph(): void {
  if (typeof window === 'undefined' || (window as any)[BOUND_KEY]) return;
  (window as any)[BOUND_KEY] = true;

  document.addEventListener('astro:before-preparation', (ev: Event) => {
    const e = ev as AstroBeforePrepEvent;
    const target = parseImagePath(e.to);
    applyCardMorph(document, target, e.to?.href || window.location.href);
  });

  document.addEventListener('astro:before-swap', (ev: Event) => {
    const e = ev as AstroBeforeSwapEvent;
    if (!e.newDocument) return;
    const target = parseImagePath(e.from);
    let liveName = '';
    if (target) {
      const stage = document.querySelector<HTMLElement>('.detail-stage');
      if (stage) {
        const computed = window.getComputedStyle(stage).viewTransitionName;
        if (computed && computed !== 'none' && computed.startsWith('image-')) {
          liveName = computed;
        }
      }
    }
    applyCardMorph(e.newDocument, target, e.from?.href || window.location.href, liveName || undefined);
  });
}
