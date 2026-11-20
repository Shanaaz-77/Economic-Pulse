/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        card: 'rgb(var(--c-card) / <alpha-value>)',
        'warm-white': 'rgb(var(--c-warm-white) / <alpha-value>)',
        'pale-olive': 'rgb(var(--c-pale-olive) / <alpha-value>)',
        'soft-olive': 'rgb(var(--c-soft-olive) / <alpha-value>)',
        'light-olive': 'rgb(var(--c-light-olive) / <alpha-value>)',
        charcoal: {
          DEFAULT: 'rgb(var(--c-charcoal) / <alpha-value>)',
          900: 'rgb(var(--c-charcoal-900) / <alpha-value>)',
          800: 'rgb(var(--c-charcoal) / <alpha-value>)',
          700: 'rgb(var(--c-charcoal-700) / <alpha-value>)',
        },
        'muted-grey': 'rgb(var(--c-muted-grey) / <alpha-value>)',
        olive: {
          50: 'rgb(var(--c-olive-50) / <alpha-value>)',
          100: 'rgb(var(--c-olive-100) / <alpha-value>)',
          200: 'rgb(var(--c-olive-200) / <alpha-value>)',
          300: 'rgb(var(--c-olive-300) / <alpha-value>)',
          400: 'rgb(var(--c-olive-400) / <alpha-value>)',
          500: 'rgb(var(--c-olive-500) / <alpha-value>)',
          600: 'rgb(var(--c-olive-600) / <alpha-value>)', // Primary brand colour
          700: 'rgb(var(--c-olive-700) / <alpha-value>)',
          800: 'rgb(var(--c-olive-800) / <alpha-value>)', // Dark olive headings (flipped in dark)
          900: 'rgb(var(--c-olive-900) / <alpha-value>)', // Deep olive sidebar background
          950: 'rgb(var(--c-olive-950) / <alpha-value>)',
        },
        callout: {
          'amber-bg': 'rgb(var(--c-callout-amber-bg) / <alpha-value>)',
          'amber-border': 'rgb(var(--c-callout-amber-border) / <alpha-value>)',
          'amber-text': 'rgb(var(--c-callout-amber-text) / <alpha-value>)',
        },
        slate: {
          850: '#1e293b',
          950: '#0f172a',
        },
        navy: {
          50: '#f0f4f8',
          100: '#d9e2ec',
          600: '#334e68',
          800: '#102a43',
          900: '#0b1b2b',
        },
        accent: {
          olive: 'rgb(var(--c-olive-600) / <alpha-value>)',
          blue: 'rgb(var(--c-accent-blue) / <alpha-value>)',
          teal: '#537A6A',
          amber: 'rgb(var(--c-accent-amber) / <alpha-value>)',
          rose: '#B85450',
          indigo: '#5A6577'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      }
    },
  },
  plugins: [],
}
