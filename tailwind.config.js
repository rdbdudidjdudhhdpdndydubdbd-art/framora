/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          dark: '#16324f',
          green: '#0284c7',
          light: '#e8f3fe',
          cream: '#f2f8ff',
        },
      },
      fontFamily: {
        'helvetica-neue': ['"Helvetica Neue Light"', 'Helvetica', 'Arial', 'sans-serif'],
        playfair: ['"Playfair Display"', 'serif'],
        oswald: ['"Oswald"', 'sans-serif'],
        montserrat: ['"Montserrat"', 'sans-serif'],
        'roboto-slab': ['"Roboto Slab"', 'serif'],
        raleway: ['"Raleway"', 'sans-serif'],
        cormorant: ['"Cormorant Garamond"', '"Songti SC"', '"Noto Serif SC"', 'serif'],
      },
    },
  },
  plugins: [],
}
