/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{html,ts,scss}",
  ],
  darkMode: 'class', // Enable class-based dark mode
  theme: {
    extend: {
      colors: {
        customRed: "#ED1C24",
        // Dark mode specific colors
        dark: {
          primary: '#111827',
          secondary: '#1f2937',
          tertiary: '#374151',
          card: '#1f2937',
          hover: '#374151',
        },
      },
    },
    fontFamily: {
      inter: ["Inter", "sans-serif"],
    },
  },
  plugins: [],
};
