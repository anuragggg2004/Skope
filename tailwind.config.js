/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: '#111214',
        navy2: '#191b1f',
        navy3: '#22252b',
        blue: '#d97706',
        purple: '#b45309',
        pink: '#f59e0b',
        white: '#f8f8f6',
        muted: '#b4b7bf',
        border: 'rgba(255,255,255,0.10)',
        green: '#10b981',
        red: '#ef4444',
        yellow: '#f59e0b',
      },
      fontFamily: {
        editorial: ['Instrument Serif', 'Georgia', 'serif'],
        sora: ['Plus Jakarta Sans', 'sans-serif'],
        jakarta: ['Plus Jakarta Sans', 'sans-serif'],
        dm: ['Plus Jakarta Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      keyframes: {
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        fadeUp: 'fadeUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
    },
  },
  plugins: [],
}
