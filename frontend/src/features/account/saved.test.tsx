// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { fakeBackend, json, problem, renderApp, standInMe, type Call } from '../../testing/app';
import type { SavedItem } from '../../shared/saved';

// The Saved tab (U10-29, FR-LST-14): the member's private list, newest first, a page at a time; an ended listing stays, marked, until it is removed.
configure({ asyncUtilTimeout: 3000 });
afterEach(cleanup);

const item = (n: number, o: Partial<SavedItem> = {}): SavedItem => ({
  id: `7d1c2a3e-1111-4a5b-8c9d-0000000000${String(n).padStart(2, '0')}`,
  savedAt: '2026-11-29T10:00:00Z',
  available: true,
  title: `Camera ${n}`,
  itemKind: 'physical',
  saleFormat: 'fixed_price',
  condition: 'used',
  district: 'Dhaka',
  price: '1500000',
  thumbUrl: null,
  auction: null,
  ...o,
});
const page = (items: SavedItem[], extra: { nextCursor?: string | null; count?: number } = {}) => ({
  items,
  nextCursor: extra.nextCursor ?? null,
  count: extra.count ?? items.length,
  limit: 200,
});
const backend = (answers: Record<string, (c: Call) => Response | Promise<Response>> = {}) =>
  fakeBackend({
    'GET /me': json(200, standInMe),
    'POST /auth/refresh': json(401, {}),
    'GET /notifications/unread-count': json(200, { unread: 0 }),
    'GET /me/notification-preferences': json(200, { language: 'en', emailTransactional: true }),
    ...answers,
  });

describe('the Saved tab', () => {
  it('FR-LST-14 it lists the saved items with their price, links the available ones, and marks one that has ended', async () => {
    renderApp(
      '/account/saved',
      backend({
        'GET /me/saved': json(
          200,
          page([item(1), item(2, { available: false, title: 'Sold lamp' }), item(3, { available: false, title: null, price: null, district: null })], {
            count: 3,
          }),
        ),
      }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Saved' })).toBeTruthy();
    expect(screen.getByText('3 of 200 saved')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Camera 1/ }).getAttribute('href')).toBe('/listings/7d1c2a3e-1111-4a5b-8c9d-000000000001');
    expect(screen.getByRole('link', { name: /Sold lamp/ })).toBeTruthy();
    expect(screen.getAllByText('No longer available')).toHaveLength(2); // the ended listing and the one that is not public any more
    expect(screen.getByText('This listing is no longer available')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /This listing is no longer available/ })).toBeNull(); // nothing to open for a listing that is not public any more
    expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(3);
  });

  it('FR-LST-14 Remove takes an item off the list on the server, and the list is read again', async () => {
    let removed = false;
    const be = backend({
      'GET /me/saved': () => json(200, removed ? page([item(2)]) : page([item(1), item(2)]))(),
      [`DELETE /me/saved/${item(1).id}`]: () => {
        removed = true;
        return new Response(null, { status: 204 });
      },
    });
    renderApp('/account/saved', be);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Camera 1 from saved' }));
    await waitFor(() => expect(be.called(`DELETE /me/saved/${item(1).id}`)).toHaveLength(1));
    await waitFor(() => expect(screen.queryByText('Camera 1')).toBeNull());
    expect(screen.getByText('Camera 2')).toBeTruthy();
  });

  it('FR-LST-14 an empty list says how to fill it, and a long list loads the next page on request', async () => {
    renderApp('/account/saved', backend({ 'GET /me/saved': json(200, page([])) }));
    expect(await screen.findByText(/You have not saved anything yet/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Browse listings' }).getAttribute('href')).toBe('/search');
    cleanup();
    const be = backend({
      'GET /me/saved': (c) => json(200, c.query.get('cursor') ? page([item(2)], { count: 2 }) : page([item(1)], { nextCursor: 'abc', count: 2 }))(),
    });
    renderApp('/account/saved', be);
    fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    expect(await screen.findByText('Camera 2')).toBeTruthy();
    expect(be.called('GET /me/saved').at(-1)!.query.get('cursor')).toBe('abc');
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('FR-LST-14 a signed-out visitor is asked to sign in and comes back to this tab; a failure is said in words', async () => {
    renderApp('/account/saved', backend({ 'GET /me': json(401, { type: '/problems/session-ended' }), 'GET /me/saved': problem(401, 'session-ended') }));
    const link = await screen.findByRole('link', { name: /Sign in/ });
    expect(link.getAttribute('href')).toBe('/signin?next=%2Faccount%2Fsaved');
    cleanup();
    renderApp('/account/saved', backend({ 'GET /me/saved': problem(500, 'internal') }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('FR-LST-14 the Account tabs have a Saved tab, in English and in Bangla', async () => {
    renderApp('/account/saved', backend({ 'GET /me/saved': json(200, page([])) }));
    const tabs = await screen.findByRole('navigation', { name: 'Your account' }).catch(() => null);
    const row = tabs ?? screen.getByLabelText('Your account');
    expect(within(row).getByRole('link', { name: 'Saved' }).getAttribute('aria-current')).toBe('page');
    cleanup();
    renderApp('/account/saved', backend({ 'GET /me/saved': json(200, page([])) }), 'bn');
    expect(await screen.findByRole('heading', { level: 1, name: 'রাখা আইটেম' })).toBeTruthy();
  });
});
