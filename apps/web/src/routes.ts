/** Pure path → page mapping, unit-tested (#111). */
export type Route =
  | { page: 'landing' | 'signup' | 'login' | 'dashboard' | 'notfound' }
  | { page: 'order'; token: string }
  | { page: 'shop'; handle: string; productId?: string };

const FIXED: Record<string, Route> = {
  '/': { page: 'landing' }, '/signup': { page: 'signup' }, '/login': { page: 'login' }, '/dashboard': { page: 'dashboard' },
};

export function parseRoute(path: string): Route {
  if (FIXED[path]) return FIXED[path]!;
  const order = path.match(/^\/order\/([\w-]+)$/);
  if (order) return { page: 'order', token: order[1]! };
  // A product link a seller pastes into a DM reply: docan.kz/<shop>/p/<product id>
  const product = path.match(/^\/([a-z0-9_]{3,30})\/p\/(\d{1,18})\/?$/);
  if (product) return { page: 'shop', handle: product[1]!, productId: product[2]! };
  const handle = path.match(/^\/([a-z0-9_]{3,30})\/?$/);
  if (handle) return { page: 'shop', handle: handle[1]! };
  return { page: 'notfound' };
}
