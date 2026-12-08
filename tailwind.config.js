// import lineClamp from "@tailwindcss/line-clamp";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        "regal-blue": "#3C5B6F",
        secondary: "#EA8966",
        main: "#365766",
        surface: "#e9ecef",
        textDark: "#212529",
        textLight: "#FFFFFF",
        "secondary-colour": "#E88D67",
        darkMain: "#0d1117",
        darkSecondary: "#151b23",
        darkBorder: "#4b5563",
      },
      fontFamily: {
        display: ["New Amsterdam", "sans-serif"],
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        trolley: {
          // "0%": { transform: "translateX(0)" },
          // "25%": { transform: "translateX(calc(100vw - 15rem))" },
          "50%": {
            transform: "translateX(calc(100vw - 15rem))",
          },
          // "75%": { transform: "translateX(0)" },
          // "100%": { transform: "translateX(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 200ms ease-out",
        trolleySlow: "trolley 7s ease-in-out infinite",
        trolleyFast: "trolley 3s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
