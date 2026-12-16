// Brings the section named by the address (`#anchor`) into view whenever it appears. A browser
// scrolls to the fragment once, while it reads the document: a page that came as a shell and drew
// its article in the browser has nothing to scroll to at that moment and stays at the top.

/** The part of the window this reads: pass the real one, or a stand-in in a test */
export interface IHashSectionView {
  readonly location: { readonly hash: string };
  readonly scrollY: number;
  readonly innerHeight: number;
  readonly document: { getElementById(id: string): { getBoundingClientRect(): { readonly top: number }; scrollIntoView(options?: ScrollIntoViewOptions): void } | null };
  requestAnimationFrame(callback: () => void): number;
  cancelAnimationFrame(handle: number): void;
}

/** The section stands this deep into the first screen on a page that needs no move */
const IN_VIEW_SHARE = 0.6;

/** Looks for the section for up to `frames` frames and scrolls to it when the page was left at its top. */
export function settleHashSection(view: IHashSectionView, options: { readonly frames?: number } = {}): () => void {
  const raw = view.location.hash.replace(/^#/, '');
  let id = raw;
  try {
    id = decodeURIComponent(raw);
  } catch {
    // safe: a malformed escape names no section; the address is read as it is
  }
  let handle = 0;
  let left = options.frames ?? 600;
  const stop = (): void => {
    if (handle) view.cancelAnimationFrame(handle);
    handle = 0;
  };
  if (!id) return stop;
  const step = (): void => {
    handle = 0;
    const target = view.document.getElementById(id);
    if (target) {
      // A page the reader has already moved, or one that shows its section, is left alone
      if (view.scrollY === 0 && target.getBoundingClientRect().top >= view.innerHeight * IN_VIEW_SHARE) {
        target.scrollIntoView({ block: 'start' });
      }
      return;
    }
    if (left > 0) {
      left -= 1;
      handle = view.requestAnimationFrame(step);
    }
  };
  step();
  return stop;
}
