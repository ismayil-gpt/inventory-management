/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4fb',
          100: '#d5e3f4',
          200: '#adc7e9',
          300: '#7ba3d8',
          400: '#4d80c4',
          500: '#2e5395',
          600: '#264785',
          700: '#1f3a6d',
          800: '#1a3059',
          900: '#162749',
        },
      },
    },
  },
  plugins: [],
};
