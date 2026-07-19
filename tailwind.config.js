/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#2563eb',
          secondary: '#f8fafc',
          accent: '#1e40af',
        },
        neutral: {
          light: '#f1f5f9',
          dark: '#0f172a',
        }
      }
    },
  },
  plugins: [],
}
