/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./pages/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0e0f0c",
        surface: "#161814",
        surface2: "#1e211c",
        border: "#2a2e27",
        accent: "#c8a84b",
        accent2: "#7aab6e",
        text: "#e8e6df",
        muted: "#6b6e65",
        danger: "#c06060",
      },
      fontFamily: {
        serif: ["'Cormorant Garamond'", "Georgia", "serif"],
        mono: ["'DM Mono'", "monospace"],
      },
    },
  },
  plugins: [],
};
