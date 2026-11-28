import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    borderRadius: {
      none: "0",
      sm: "10px",
      DEFAULT: "16px",
      md: "14px",
      lg: "18px",
      xl: "22px",
      "2xl": "26px",
      "3xl": "30px",
      full: "9999px"
    },
    extend: {}
  },
  plugins: []
};

export default config;
