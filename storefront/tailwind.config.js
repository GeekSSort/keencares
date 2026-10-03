const path = require("path")

module.exports = {
  darkMode: "class",
  presets: [require("@medusajs/ui-preset")],
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx}",
    "./src/pages/**/*.{js,ts,jsx,tsx}",
    "./src/components/**/*.{js,ts,jsx,tsx}",
    "./src/modules/**/*.{js,ts,jsx,tsx}",
    "./node_modules/@medusajs/ui/dist/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      transitionProperty: {
        width: "width margin",
        height: "height",
        bg: "background-color",
        display: "display opacity",
        visibility: "visibility",
        padding: "padding-top padding-right padding-bottom padding-left",
      },
      colors: {
        // KeenCares brand tokens
        // Colour blocks (one per category) + ink
        blk: {
          green: "#00873F",
          "green-deep": "#00733A",
          // green for TEXT on light surfaces (6:1 on white); brighter in dark mode, see globals.css
          leaf: "rgb(var(--kc-leaf) / <alpha-value>)",
          cobalt: "#2447F5",
          rose: "#FF7EB0",
          sky: "#8FD3FF",
          tangerine: "#FF7A1A",
          lime: "#CBEBA4",
          violet: "#7C4DFF",
          plum: "#5B1A4F",
          sun: "#FFC93C",
          // ink / paper / white flip in dark mode (see globals.css "Theme")
          ink: "rgb(var(--kc-ink) / <alpha-value>)",
          paper: "rgb(var(--kc-paper) / <alpha-value>)",
        },
        white: "rgb(var(--kc-white) / <alpha-value>)",
        kc: {
          green: "#00873F", // logo green: primary actions
          "green-dark": "#007A3A", // hover
          forest: "rgb(var(--kc-ink) / <alpha-value>)", // headings (follows theme)
          ink: "rgb(var(--kc-ink) / <alpha-value>)", // body text (follows theme)
          muted: "rgb(var(--kc-muted) / <alpha-value>)", // secondary text (follows theme)
          mint: "#EAF5EE", // product photo wash
          "mint-deep": "#D3EBDC",
          mist: "rgb(var(--kc-paper) / <alpha-value>)", // alternate section background
          line: "#DCE6E0", // borders
          sun: "#F5D547", // discount tabs only
        },
        grey: {
          0: "#FFFFFF",
          5: "#F9FAFB",
          10: "#F3F4F6",
          20: "#E5E7EB",
          30: "#D1D5DB",
          40: "#9CA3AF",
          50: "#6B7280",
          60: "#4B5563",
          70: "#374151",
          80: "#1F2937",
          90: "#111827",
        },
      },
      borderRadius: {
        none: "0px",
        soft: "2px",
        base: "4px",
        rounded: "8px",
        large: "16px",
        circle: "9999px",
      },
      maxWidth: {
        "8xl": "100rem",
      },
      screens: {
        "2xsmall": "320px",
        xsmall: "512px",
        small: "1024px",
        medium: "1280px",
        large: "1440px",
        xlarge: "1680px",
        "2xlarge": "1920px",
      },
      fontSize: {
        "3xl": "2rem",
      },
      fontFamily: {
        sans: ['"Hind Siliguri"', "system-ui", "sans-serif"],
        display: ['"Anek Bangla Variable"', '"Hind Siliguri"', "system-ui", "sans-serif"],
      },
      keyframes: {
        // KeenCares motion
        "kc-line-up": {
          "0%": { transform: "translateY(110%)" },
          "100%": { transform: "translateY(0)" },
        },
        "kc-rise": {
          "0%": { opacity: "0", transform: "translateY(48px) scale(0.86)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "kc-fade-up": {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "kc-float": {
          "0%": { transform: "translateY(0) rotate(-1.5deg)" },
          "100%": { transform: "translateY(-14px) rotate(1.5deg)" },
        },
        "kc-marquee": {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        "kc-spin-slow": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "kc-pop": {
          "0%": { opacity: "0", transform: "scale(0.86) rotate(-4deg)" },
          "100%": { opacity: "1", transform: "scale(1) rotate(0deg)" },
        },
        // one short shake for errors — never loops
        "kc-wiggle": {
          "0%, 100%": { transform: "translateX(0)" },
          "20%, 60%": { transform: "translateX(-5px)" },
          "40%, 80%": { transform: "translateX(5px)" },
        },
        "kc-progress": {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
        "kc-bump": {
          "0%, 100%": { transform: "scale(1)" },
          "40%": { transform: "scale(1.35)" },
        },
        ring: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "fade-in-right": {
          "0%": {
            opacity: "0",
            transform: "translateX(10px)",
          },
          "100%": {
            opacity: "1",
            transform: "translateX(0)",
          },
        },
        "fade-in-top": {
          "0%": {
            opacity: "0",
            transform: "translateY(-10px)",
          },
          "100%": {
            opacity: "1",
            transform: "translateY(0)",
          },
        },
        "fade-out-top": {
          "0%": {
            height: "100%",
          },
          "99%": {
            height: "0",
          },
          "100%": {
            visibility: "hidden",
          },
        },
        "accordion-slide-up": {
          "0%": {
            height: "var(--radix-accordion-content-height)",
            opacity: "1",
          },
          "100%": {
            height: "0",
            opacity: "0",
          },
        },
        "accordion-slide-down": {
          "0%": {
            "min-height": "0",
            "max-height": "0",
            opacity: "0",
          },
          "100%": {
            "min-height": "var(--radix-accordion-content-height)",
            "max-height": "none",
            opacity: "1",
          },
        },
        enter: {
          "0%": { transform: "scale(0.9)", opacity: 0 },
          "100%": { transform: "scale(1)", opacity: 1 },
        },
        leave: {
          "0%": { transform: "scale(1)", opacity: 1 },
          "100%": { transform: "scale(0.9)", opacity: 0 },
        },
        "slide-in": {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(0)" },
        },
      },
      animation: {
        "kc-line-up": "kc-line-up 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both",
        "kc-rise": "kc-rise 1s cubic-bezier(0.2, 0.8, 0.2, 1) both",
        "kc-fade-up": "kc-fade-up 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) both",
        "kc-float": "kc-float 5s ease-in-out infinite alternate",
        "kc-marquee": "kc-marquee 40s linear infinite",
        "kc-spin-slow": "kc-spin-slow 90s linear infinite",
        "kc-bump": "kc-bump 0.5s ease-out",
        "kc-pop": "kc-pop 0.7s cubic-bezier(0.16,1,0.3,1) both",
        "kc-wiggle": "kc-wiggle 0.4s cubic-bezier(0.16,1,0.3,1) 1",
        "kc-spin-ring": "kc-spin-slow 18s linear infinite",
        "kc-progress": "kc-progress 6.5s linear both",
        ring: "ring 2.2s cubic-bezier(0.5, 0, 0.5, 1) infinite",
        "fade-in-right":
          "fade-in-right 0.3s cubic-bezier(0.5, 0, 0.5, 1) forwards",
        "fade-in-top": "fade-in-top 0.2s cubic-bezier(0.5, 0, 0.5, 1) forwards",
        "fade-out-top":
          "fade-out-top 0.2s cubic-bezier(0.5, 0, 0.5, 1) forwards",
        "accordion-open":
          "accordion-slide-down 300ms cubic-bezier(0.87, 0, 0.13, 1) forwards",
        "accordion-close":
          "accordion-slide-up 300ms cubic-bezier(0.87, 0, 0.13, 1) forwards",
        enter: "enter 200ms ease-out",
        "slide-in": "slide-in 1.2s cubic-bezier(.41,.73,.51,1.02)",
        leave: "leave 150ms ease-in forwards",
      },
    },
  },
  plugins: [require("tailwindcss-radix")()],
}
