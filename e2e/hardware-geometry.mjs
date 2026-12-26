// Runs inside the synthetic gallery page. Check measured bounds, not fixture flags.
export function measureHardwareGeometry() {
  const root = document.querySelector('[data-testid="hardware-frame"]');
  if (!root) return {accepted: false, violations: ['missing hardware frame']};
  const violations = [];
  const frame = root.getBoundingClientRect();
  const buttons = [...root.querySelectorAll('[role="button"]')];
  const text = [...root.querySelectorAll('*')].filter(el =>
    !(el instanceof SVGElement) && [...el.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim()));
  if (buttons.length !== 3) violations.push('expected three controls');
  for (const el of [...buttons, ...text]) {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const ring = el === document.activeElement && style.outlineStyle !== 'none'
      ? Math.max(0, parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)) : 0;
    const label = el.getAttribute('aria-label') || el.textContent.trim();
    if (buttons.includes(el) && (rect.width < 44 || rect.height < 44)) violations.push(`small target: ${label}`);
    if (rect.width <= 0 || rect.height <= 0 || rect.left - ring < frame.left - 1 || rect.right + ring > frame.right + 1 ||
        rect.top - ring < frame.top - 1 || rect.bottom + ring > frame.bottom + 1) {
      violations.push(`outside frame: ${label}`);
    }
    for (let parent = el.parentElement; parent && parent !== root; parent = parent.parentElement) {
      const css = getComputedStyle(parent);
      const bounds = parent.getBoundingClientRect();
      if (['hidden', 'clip'].includes(css.overflowX) &&
          (rect.left - ring < bounds.left - 1 || rect.right + ring > bounds.right + 1)) violations.push(`clipped horizontally: ${label}`);
      if (['hidden', 'clip'].includes(css.overflowY) &&
          (rect.top - ring < bounds.top - 1 || rect.bottom + ring > bounds.bottom + 1)) violations.push(`clipped vertically: ${label}`);
    }
  }
  if (document.documentElement.scrollWidth > window.innerWidth) violations.push('horizontal page overflow');
  return {accepted: violations.length === 0, controls: buttons.length, textNodes: text.length, violations: [...new Set(violations)]};
}
