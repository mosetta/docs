import { expect, it, vi } from 'vitest';
import { settleHashSection } from '../tiles/docsShell/hashSection';

/** a stand-in for a window: `appearOnFrame` is the frame on which the section enters the document */
function page(opts: { hash?: string; scrollY?: number; top?: number; appearOnFrame?: number } = {}) {
  const target = { getBoundingClientRect: () => ({ top: opts.top ?? 5523 }), scrollIntoView: vi.fn() };
  let frame = 0;
  const waiting: Array<() => void> = [];
  const view = {
    location: { hash: opts.hash ?? '#mcp' },
    scrollY: opts.scrollY ?? 0,
    innerHeight: 900,
    document: { getElementById: vi.fn(() => (frame >= (opts.appearOnFrame ?? 0) ? target : null)) },
    requestAnimationFrame: vi.fn((callback: () => void) => {
      waiting.push(callback);
      return waiting.length;
    }),
    cancelAnimationFrame: vi.fn(),
  };
  /** runs every frame that was asked for, one after another */
  const run = (): void => {
    while (waiting.length) {
      frame += 1;
      (waiting.shift() as () => void)();
    }
  };
  return { view, scrollIntoView: target.scrollIntoView, run, waiting };
}

it('moves nothing on a page that names no section', () => {
  const { view, scrollIntoView, run } = page({ hash: '' });
  settleHashSection(view);
  run();
  expect(scrollIntoView).not.toHaveBeenCalled();
  expect(view.requestAnimationFrame).not.toHaveBeenCalled();
});

it('leaves a page the browser scrolled to its section', () => {
  const { view, scrollIntoView, run } = page({ scrollY: 5439, top: 84 });
  settleHashSection(view);
  run();
  expect(scrollIntoView).not.toHaveBeenCalled();
  expect(view.requestAnimationFrame).not.toHaveBeenCalled();
});

it('scrolls to the section of a page that drew its article after it had loaded', () => {
  const { view, scrollIntoView, run, waiting } = page({ appearOnFrame: 3 });
  settleHashSection(view);
  run();
  expect(scrollIntoView).toHaveBeenCalledTimes(1);
  expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  expect(view.requestAnimationFrame).toHaveBeenCalledTimes(3);
  expect(waiting).toHaveLength(0);
});

it('leaves a page the reader has moved before its article appeared', () => {
  const { view, scrollIntoView, run } = page({ scrollY: 600, appearOnFrame: 2 });
  settleHashSection(view);
  run();
  expect(view.document.getElementById).toHaveBeenCalledWith('mcp');
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it('leaves a section that stands on the first screen of an unmoved page', () => {
  const { view, scrollIntoView, run } = page({ top: 84 });
  settleHashSection(view);
  run();
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it('stops looking when the section has not come after the last frame', () => {
  const { view, scrollIntoView, run } = page({ appearOnFrame: 9999 });
  settleHashSection(view, { frames: 5 });
  run();
  expect(view.requestAnimationFrame).toHaveBeenCalledTimes(5);
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it('stops looking when asked to', () => {
  const { view, scrollIntoView, waiting } = page({ appearOnFrame: 9999 });
  const stop = settleHashSection(view);
  expect(waiting).toHaveLength(1);
  stop();
  expect(view.cancelAnimationFrame).toHaveBeenCalledWith(1);
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it('reads a malformed address as it is written', () => {
  const { view, scrollIntoView, run } = page({ hash: '#%E0%A4%A', appearOnFrame: 9999 });
  expect(() => settleHashSection(view)).not.toThrow();
  run();
  expect(view.document.getElementById).toHaveBeenCalledWith('%E0%A4%A');
  expect(scrollIntoView).not.toHaveBeenCalled();
});
