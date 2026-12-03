module.exports = {
  content: ['./frontend/index.html', './frontend/app.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        display: ['Manrope', 'sans-serif']
      },
      colors: {
        cloud: {
          ink: '#172033',
          muted: '#778197',
          canvas: '#f5f7fb',
          line: '#e8ecf3',
          violet: '#6558d9'
        }
      },
      boxShadow: {
        card: '0 2px 8px rgba(25, 38, 67, .035), 0 14px 34px rgba(25, 38, 67, .035)'
      }
    }
  },
  plugins: []
};
