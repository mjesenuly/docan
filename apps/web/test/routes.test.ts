import { describe, expect, it } from 'vitest';
import { parseRoute } from '../src/routes';

describe('#111 routes: a product link opens the shop with that product', () => {
  it('product link → shop + product id', () => {
    expect(parseRoute('/aigerim_cakes/p/42')).toEqual({ page: 'shop', handle: 'aigerim_cakes', productId: '42' });
  });
  it('plain shop, order, fixed pages and unknown paths', () => {
    expect(parseRoute('/aigerim_cakes')).toEqual({ page: 'shop', handle: 'aigerim_cakes' });
    expect(parseRoute('/order/abc-DEF_12')).toEqual({ page: 'order', token: 'abc-DEF_12' });
    expect(parseRoute('/dashboard')).toEqual({ page: 'dashboard' });
    expect(parseRoute('/aigerim_cakes/p/x1')).toEqual({ page: 'notfound' });
    expect(parseRoute('/a/p/1')).toEqual({ page: 'notfound' });
  });
});
