const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c] ?? c);
export const kzt = (n: number) => `${n.toLocaleString('ru-RU')} ₸`;
export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
export function safeUrl(u: string | null | undefined): string {
  try { const url = new URL(u ?? ''); return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '#'; } catch { return '#'; }
}


/** Product picture, or a tinted initial tile when the seller has no photo. */
export function productPic(title: string, imageUrl: string | null | undefined, lazy = true): string {
  if (imageUrl) return `<img src="${esc(safeUrl(imageUrl))}" alt="" ${lazy ? 'loading="lazy"' : ''} width="400" height="400" />`;
  // Inline styles are blocked by our CSP (style-src 'self'), so tints are classes.
  const tint = [...title].reduce((n, c) => n + c.charCodeAt(0), 0) % 4;
  return `<div class="ph t${tint}" aria-hidden="true">${esc(title.trim().slice(0, 1).toUpperCase())}</div>`;
}

export const LOGO = '<a class="logo" href="/" aria-label="Docan, на главную"><img src="/logo.png" alt="docan" width="122" height="32" /></a>';

export const ICON_GRID = '<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><rect x="1" y="1" width="7" height="7" rx="2"/><rect x="10" y="1" width="7" height="7" rx="2"/><rect x="1" y="10" width="7" height="7" rx="2"/><rect x="10" y="10" width="7" height="7" rx="2"/></svg>';
export const ICON_LIST = '<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><rect x="1" y="2" width="4" height="4" rx="1"/><rect x="7" y="3" width="10" height="2" rx="1"/><rect x="1" y="7" width="4" height="4" rx="1"/><rect x="7" y="8" width="10" height="2" rx="1"/><rect x="1" y="12" width="4" height="4" rx="1"/><rect x="7" y="13" width="10" height="2" rx="1"/></svg>';

export const store = {
  get(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } },
};

/** Shop avatar: the seller's photo, or the first letter of the shop name. */
export function shopAvatar(name: string, avatarUrl: string | null | undefined, cls = 'avatar'): string {
  if (avatarUrl) return `<div class="${cls} has-photo"><img src="${esc(safeUrl(avatarUrl))}" alt="" width="160" height="160" /></div>`;
  return `<div class="${cls}" aria-hidden="true">${esc(name.trim().slice(0, 1).toUpperCase())}</div>`;
}
