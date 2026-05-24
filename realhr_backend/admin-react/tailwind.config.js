/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#e6f8fc',
          100: '#c6eef7',
          500: '#139ab5',
          700: '#0e5f74',
          900: '#0d2536',
        },
      },
    },
  },
  plugins: [],
};
