/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
        },
        lavender: {
          primary: '#0F766E',
          soft: '#F0FDFA',
          lilac: '#99F6E4',
          hover: '#115E59',
        },
        rose: {
          dusty: '#F2DCE2',
        },
        ivory: {
          main: '#F8FAFC',
        },
        charcoal: '#0F172A',
        muted: '#64748B',
        glucose: {
          within: '#0F766E',
          withinBg: '#F0FDFA',
          above: '#D97706',
          aboveBg: '#FFFBEB',
          below: '#DC2626',
          belowBg: '#FEF2F2',
        },
      },
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'Noto Sans Kannada',
          'Noto Sans Devanagari',
          'system-ui',
          'sans-serif',
        ],
      },
      boxShadow: {
        soft: '0 2px 10px -2px rgba(15, 23, 42, 0.04)',
        card: '0 2px 10px -2px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
};
