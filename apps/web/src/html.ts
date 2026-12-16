const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c] ?? c);
export const kzt = (n: number) => `${n.toLocaleString('ru-RU')} ₸`;
export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
export function safeUrl(u: string | null | undefined): string {
  try { const url = new URL(u ?? ''); return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '#'; } catch { return '#'; }
}
