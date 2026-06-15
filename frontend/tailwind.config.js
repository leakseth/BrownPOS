/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brownpos: {
          50: "#fdf8f3",
          100: "#f7e8d9",
          200: "#eecfb1",
          300: "#e0ab79",
          400: "#cf874c",
          500: "#b96a35",
          600: "#9b522a",
          700: "#7c4024",
          800: "#5e301c",
          900: "#3d1f12"
        },
        ink: "#121212"
      },
      boxShadow: {
        soft: "0 10px 30px rgba(30, 15, 8, 0.10)"
      }
    }
  },
  plugins: []
};
