/** Less than this is the browser's own bars coming and going */
const KEYBOARD_MIN = 120;

const isTyping = () => {
  const element = document.activeElement;
  return element instanceof HTMLElement && (element.isContentEditable || element.matches('input, textarea, select'));
};

/**
 * Marks the page with data-keyboard while the on-screen keyboard is open. Phones either shrink the page
 * or lay the keyboard over it; the visible height shrinks in both cases.
 */
export function watchKeyboard(): () => void {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};
  let width = 0;
  let tallest = 0;
  const update = () => {
    const height = viewport.height * viewport.scale; // Zooming in is not a keyboard
    if (window.innerWidth !== width) {
      width = window.innerWidth;
      tallest = 0;
    }
    tallest = Math.max(tallest, height);
    document.documentElement.toggleAttribute('data-keyboard', isTyping() && tallest - height > KEYBOARD_MIN);
  };
  update();
  viewport.addEventListener('resize', update);
  document.addEventListener('focusin', update);
  document.addEventListener('focusout', update);
  return () => {
    viewport.removeEventListener('resize', update);
    document.removeEventListener('focusin', update);
    document.removeEventListener('focusout', update);
    document.documentElement.removeAttribute('data-keyboard');
  };
}
