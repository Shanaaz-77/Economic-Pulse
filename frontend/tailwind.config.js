/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'warm-white': '#FAFAF7',
        'pale-olive': '#F2F4EC',
        'soft-olive': '#E1E5D8',
        'light-olive': '#E9EDDF',
        charcoal: {
          DEFAULT: '#292D27',
          900: '#1F221E',
          800: '#292D27',
          700: '#3D423A',
        },
        'muted-grey': '#74786E',
        olive: {
          50: '#F7F9F3',
          100: '#F2F4EC',
          200: '#E1E5D8',
          300: '#CBD3BD',
          400: '#9EAE82',
          500: '#7D8D5C',
          600: '#687747', // Primary brand colour
          700: '#546237',
          800: '#414B32', // Dark olive headings
          900: '#3F4A30', // Deep olive sidebar background
          950: '#28301E',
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
          olive: '#687747',
          blue: '#4A6B82',
          teal: '#537A6A',
          amber: '#C87D32',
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
