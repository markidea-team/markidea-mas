import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dbe6ff',
          200: '#bdd0ff',
          300: '#93b1ff',
          400: '#6488fb',
          500: '#4162f0',
          600: '#2455d6',
          700: '#1c43ad',
          800: '#1b3b8a',
          900: '#1b356d'
        },
        ink: {
          DEFAULT: '#1b2430',
          2: '#5b6673',
          3: '#8b95a1'
        },
        surface: {
          DEFAULT: '#ffffff',
          2: '#f6f8fb',
          3: '#eef1f6'
        }
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif']
      },
      borderRadius: { xl2: '1.25rem' }
    }
  },
  plugins: []
};
export default config;
