module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { ink: "#12181A", concrete: "#ECEEEA", paper: "#F8F9F6", line: "#CDD2CB", accent: { DEFAULT: "#1E7A5A", dark: "#15573F" }, brass: "#C98A2B" },
    fontFamily: { display: ["var(--font-display)", "sans-serif"], body: ["var(--font-body)", "sans-serif"] },
  } },
  plugins: [],
};
