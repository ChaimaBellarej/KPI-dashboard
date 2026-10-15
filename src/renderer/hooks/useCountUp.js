import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 700;

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Animates a displayed string whose numeric part counts up from 0.
 * Non-numeric values (e.g. "N/A") are returned untouched; the final
 * value is always exactly the original string.
 */
export default function useCountUp(value, enabled = true) {
  const text = value === null || value === undefined ? '' : String(value);
  const [display, setDisplay] = useState(text);
  const frameRef = useRef(0);

  useEffect(() => {
    const match = text.match(/^([+\-−]?)(\d+(?:[.,]\d+)?)(\s?[%a-zA-Zàâéèêûôç.]*)$/);
    if (!enabled || !match || prefersReducedMotion()) {
      setDisplay(text);
      return undefined;
    }

    const [, prefix, numeric, suffix] = match;
    const decimalSeparator = numeric.includes(',') ? ',' : '.';
    const decimals = (numeric.split(/[.,]/)[1] || '').length;
    const target = Number(numeric.replace(',', '.'));
    const start = performance.now();

    function tick(now) {
      const progress = Math.min((now - start) / DURATION_MS, 1);
      const eased = 1 - (1 - progress) ** 3;
      if (progress >= 1) {
        setDisplay(text);
        return;
      }
      const current = (target * eased).toFixed(decimals).replace('.', decimalSeparator);
      setDisplay(`${prefix}${current}${suffix}`);
      frameRef.current = window.requestAnimationFrame(tick);
    }

    frameRef.current = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameRef.current);
  }, [text, enabled]);

  return display;
}
