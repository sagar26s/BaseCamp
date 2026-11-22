import { useEffect, useState } from 'react';

// Categorical slots 1-3 from the validated reference palette (light and dark are stepped separately).
const LIGHT = {
  aws: '#2a78d6',
  gcp: '#eb6834',
  owned: '#1baf7a',
  grid: '#e4e2dc',
  axis: '#52514e',
  text: '#0b0b0b',
  surface: '#fcfcfb',
  zero: '#8a8984',
};
const DARK = {
  aws: '#3987e5',
  gcp: '#d95926',
  owned: '#199e70',
  grid: '#2e2e2c',
  axis: '#c3c2b7',
  text: '#f0efec',
  surface: '#1a1a19',
  zero: '#7d7c76',
};

export type Palette = typeof LIGHT;

/** SVG presentation attributes can't read CSS variables, so charts get hex values from here. */
export function usePalette(): Palette {
  const query = '(prefers-color-scheme: dark)';
  const [dark, setDark] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return dark ? DARK : LIGHT;
}
