/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: '#FFFFFF',
        panel: '#F5F5F7',
        ink: '#1D1D1F',
        muted: '#6E6E73',
        faint: '#86868B',
        accent: '#0071E3',
        ok: '#34C759',
        warn: '#FF9F0A',
        danger: '#FF3B30',
        info: '#0A84FF',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          'sans-serif',
        ],
      },
      borderRadius: {
        card: '18px',
        control: '10px',
      },
      boxShadow: {
        apple: '0 1px 2px rgba(0,0,0,.04), 0 8px 24px rgba(0,0,0,.06)',
        'apple-dark': '0 1px 2px rgba(0,0,0,.4), 0 8px 24px rgba(0,0,0,.45)',
      },
      transitionTimingFunction: {
        apple: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
    },
  },
  plugins: [],
};
