/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fff6f0',
          100: '#ffebe0',
          200: '#ffd3c0',
          300: '#ffb396',
          400: '#ff8b61',
          500: '#FF5E00', // vibrant neon orange
          600: '#f04900',
          700: '#c83500',
          800: '#9f2d05',
          900: '#80270a',
          950: '#461102',
        },
        dark: {
          bg: '#050507', // Deep rich black-grey
          surface: '#111114',
          border: '#222228',
          text: '#f8f8f9',
          muted: '#a1a1aa',
        }
      },
      boxShadow: {
        'brand-glow': '0 0 20px -5px rgba(255, 94, 0, 0.4), 0 8px 16px -8px rgba(255, 94, 0, 0.3)',
        'brand-glow-lg': '0 0 30px -5px rgba(255, 94, 0, 0.5), 0 12px 24px -12px rgba(255, 94, 0, 0.4)',
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      animation: {
        'gradient-x': 'gradient-x 15s ease infinite',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        'gradient-x': {
          '0%, 100%': {
            'background-size': '200% 200%',
            'background-position': 'left center',
          },
          '50%': {
            'background-size': '200% 200%',
            'background-position': 'right center',
          },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-20px)' },
        },
      },
    },
  },
  plugins: [],
}
