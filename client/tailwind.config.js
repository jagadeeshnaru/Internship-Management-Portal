/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: {
          navy: "#0b3b8c",
          blue: "#0c4cb4",
          blueSoft: "#eef5ff",
          sky: "#0ea5e9",
          orange: "#ff6600",
          orangeSoft: "#fff4ec",
          ink: "#0f172a"
        }
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      }
    }
  },
  plugins: []
};
