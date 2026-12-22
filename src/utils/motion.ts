/**
 * Entrance motion for the whole app. Blocks fade and rise once: at once when they are
 * added on screen, or when they are first scrolled into view. Only opacity and
 * translate are animated, so the browser can run it off the main thread, and nothing is
 * ever hidden by a style: if this never runs, every element is simply visible.
 * Scale is avoided on purpose: the certificate previews measure their box when they mount.
 */
const TARGETS =
  '.gov-section, .gov-page-title-block, .gov-toolbar, .gov-panel, .gov-record-card, .ocr-card, .ocr-cards__head, .ocr-cards__empty, [data-reveal]';
/** Dialogs have their own CSS animation, and certificates are copied for PDF and print. */
const SKIP = '.certificate, .ocr-card__sheet, .fixed, dialog';
const EASE = 'cubic-bezier(0.22, 0.8, 0.3, 1)';

export function startMotion(root: HTMLElement) {
  if (typeof root.animate !== 'function' || typeof IntersectionObserver === 'undefined') return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const rise = (el: Element, order: number) =>
    el.animate(
      [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
      { duration: 420, delay: Math.min(order, 6) * 55, easing: EASE, fill: 'backwards' }
    );

  const onScroll = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, order) => {
      onScroll.unobserve(e.target);
      rise(e.target, order);
    });
  });

  const fadeImage = (img: HTMLImageElement) => {
    if (img.complete) return;
    img.addEventListener('load', () => img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' }), { once: true });
  };

  const collect = (node: Element, selector: string) => [
    ...(node.matches(selector) ? [node] : []),
    ...node.querySelectorAll(selector)
  ];

  // Runs before the browser paints, so new blocks never flash before they fade in.
  new MutationObserver((mutations) => {
    if (reduced.matches) return;
    const added = mutations.flatMap((m) => [...m.addedNodes]).filter((n): n is Element => n instanceof Element && n.isConnected && !n.closest(SKIP));
    if (!added.length) return;
    // Only the outermost block moves; blocks inside it come along with it.
    const blocks = [...new Set(added.flatMap((n) => collect(n, TARGETS)))].filter((el) => !el.closest(SKIP) && !el.parentElement?.closest(TARGETS));
    const visible = blocks.map((el) => el.getBoundingClientRect()).map((r) => r.height > 0 && r.top < window.innerHeight && r.bottom > 0);
    let order = 0;
    blocks.forEach((el, i) => (visible[i] ? rise(el, order++) : onScroll.observe(el)));
    added.flatMap((n) => collect(n, 'img')).forEach((img) => { if (!img.closest(SKIP)) fadeImage(img as HTMLImageElement); });
  }).observe(root, { childList: true, subtree: true });
}
