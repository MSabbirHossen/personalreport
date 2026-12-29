/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    // Only the design tokens are available, so screens cannot drift to one-off colours
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      page: 'var(--page)',
      sheet: { DEFAULT: 'var(--sheet)', muted: 'var(--sheet-muted)' },
      ink: { DEFAULT: 'var(--ink)', soft: 'var(--ink-soft)' },
      rule: { DEFAULT: 'var(--rule)', strong: 'var(--rule-strong)' },
      primary: {
        DEFAULT: 'var(--primary)',
        ink: 'var(--primary-ink)',
        soft: 'var(--primary-soft)',
      },
      alert: { DEFAULT: 'var(--alert)', soft: 'var(--alert-soft)' },
      caution: { DEFAULT: 'var(--caution)', soft: 'var(--caution-soft)' },
      flag: { bd: 'var(--flag-bd)', ksa: 'var(--flag-ksa)', red: 'var(--flag-red)', ink: 'var(--flag-ink)' },
    },
    borderRadius: {
      none: '0',
      xs: 'var(--radius-xs)',
      sm: 'var(--radius-sm)',
      DEFAULT: 'var(--radius)',
      lg: 'var(--radius-lg)',
      full: '9999px',
    },
    extend: {
      // The part of the screen below a phone's status bar
      minHeight: { dvh: 'calc(100dvh - var(--safe-top))' },
      fontSize: {
        '2xs': 'var(--text-2xs)',
        xs: 'var(--text-xs)',
        sm: 'var(--text-sm)',
        base: 'var(--text-base)',
        lg: 'var(--text-lg)',
        xl: 'var(--text-xl)',
        '2xl': 'var(--text-2xl)',
        '3xl': 'var(--text-3xl)',
        '4xl': 'var(--text-4xl)',
      },
    },
  },
  plugins: [],
};
