/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        lavender: {
          primary: '#514568',
          soft: '#F4F0FA',
          lilac: '#DCD0EA',
          hover: '#433858',
        },
        rose: {
          dusty: '#F2DCE2',
        },
        ivory: {
          main: '#FFFCF8',
        },
        charcoal: '#292536',
        muted: '#817C89',
        glucose: {
          within: '#2E7D8C',
          withinBg: '#EAF4F6',
          above: '#C27D2C',
          aboveBg: '#FDF4E6',
          below: '#C95B5B',
          belowBg: '#FCEEEE',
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
        soft: '0 2px 12px rgba(81, 69, 104, 0.06)',
        card: '0 4px 20px rgba(81, 69, 104, 0.07)',
      },
    },
  },
  plugins: [],
};
