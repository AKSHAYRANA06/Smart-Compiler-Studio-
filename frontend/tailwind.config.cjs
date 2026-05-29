/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      boxShadow: {
        glass: "0 0 0 1px rgba(255,255,255,0.06), 0 12px 40px rgba(0,0,0,0.6)",
      },
      backgroundImage: {
        glow:
          "radial-gradient(800px 400px at 20% 0%, rgba(59,130,246,0.15), transparent 60%), radial-gradient(800px 400px at 80% 20%, rgba(168,85,247,0.12), transparent 60%)",
      },
    },
  },
  plugins: [],
};

