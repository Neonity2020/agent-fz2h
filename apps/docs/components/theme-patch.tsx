'use client';

// Suppress the specific React 19 / Next.js 16 false-positive theme script warning in development
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
  const orig = console.error;
  console.error = (...args: unknown[]) => {
    if (
      typeof args[0] === 'string' &&
      (args[0].includes('Encountered a script tag') || args[0].includes('Scripts inside React components'))
    ) {
      return;
    }
    orig.apply(console, args);
  };
}

export function ThemePatch() {
  return null;
}
