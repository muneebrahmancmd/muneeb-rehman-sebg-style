/** @type {import('tailwindcss').Config} */
// Generated markup (src/generated) is styled by the original compiled CSS, so it
// is deliberately excluded from scanning to avoid emitting conflicting v3 rules.
export default {
  // Prefixed so v3 utilities can never shadow the original's identically named
  // classes (e.g. .font-sans, .hidden) in the linked v4 stylesheet.
  prefix: 'tw-',
  content: ['./src/components/**/*.{js,jsx}'],
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: { paper: '#fbfbf8', ink: '#0b0b0c', blue: '#2261e9', stone: '#f1f1ec' },
      fontFamily: { display: ['Funnel Display Variable', 'sans-serif'], sans: ['Space Grotesk Variable', 'sans-serif'] },
    },
  },
  plugins: [],
}
