/** The page scrolls by itself on a wide screen. On a phone the whole window does. */
export function scrollToTop() {
  document.querySelector('main')?.scrollTo(0, 0);
  window.scrollTo(0, 0);
}
