import { expect, it, vi } from 'vitest';
import { renderTile } from '@mosetta/testing';

const tiles = import.meta.glob('../tiles/*/*.component.tsx', { eager: true, import: 'default' });

it('discovers the documentation tiles', () => {
  expect(Object.keys(tiles).length).toBeGreaterThanOrEqual(13);
});

for (const [file, tile] of Object.entries(tiles)) {
  it(`${file} renders both preview modes without requests or actions`, async () => {
    const fetch = vi.fn().mockRejectedValue(new Error('Unexpected request in preview'));
    vi.stubGlobal('fetch', fetch);
    try {
      for (const previewMode of ['palette', true]) {
        const view = await renderTile(tile, { previewMode, reference: `@mosetta/docs@0.0.1/${file.split('/')[2]}` });
        try {
          await view.flush(6);
          expect(fetch).not.toHaveBeenCalled();
          expect(view.actionCalls).toEqual([]);
          expect(Boolean(view.text().trim() || view.query('img, video, svg, canvas, iframe, input, textarea, button, hr'))).toBe(true);
        } finally {
          await view.unmount();
        }
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
}
