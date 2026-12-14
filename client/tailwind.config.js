/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'cwl-navy': '#002D62',
        'cwl-red': '#C8102E',
        'cwl-cream': '#FAF7F2',
        'cwl-carolina': '#4B9CD3',
      },
    },
  },
  plugins: [],
};
