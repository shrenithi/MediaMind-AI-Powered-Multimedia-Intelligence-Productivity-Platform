/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
        },
        studio: {
          bg: '#0B0E11',
          lowest: '#080A0C',
          low: '#111417',
          surface: '#191C1F',
          high: '#22262A',
          highest: '#2E3134',
          border: '#2B322E',
          sage: '#A8CFBB',
          forest: '#3A5E4E',
          copper: '#D67845',
          peach: '#FFB692',
        },
      },
    },
  },
  plugins: [],
};
