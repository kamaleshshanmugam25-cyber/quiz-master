// tailwind.config.js
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx,html}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Montserrat', 'sans-serif'],
      },
      colors: {
        brand: {
          teal: '#0194B4',
          'teal-dark': '#01738D',
          'teal-deep': '#07566B',
          'teal-light': '#E6F7FA',
          'teal-soft': '#F2FBFC',
          gold: '#F4BE38',
          'gold-dark': '#D99D12',
          'gold-light': '#FFF6D9',
          'gold-soft': '#FFFAEC',
          bg: '#F7FAFC',
          surface: '#FFFFFF',
          text: '#172B3A',
          'text-secondary': '#64748B',
          'text-muted': '#94A3B8',
          border: '#E2E8F0',
        },
        canary: {
          50: '#F2FBFC',
          100: '#E6F7FA',
          200: '#FFF6D9',
          300: '#F4BE38',
          400: '#0194B4',
          500: '#0194B4',
          600: '#01738D',
          700: '#07566B',
          800: '#01738D',
          900: '#172B3A',
        },
      },
    },
  },
  plugins: [],
}
