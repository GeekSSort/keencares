
const plugin = require("tailwindcss/plugin")

module.exports = {
  darkMode: "class",
  // `hover:` and `group-hover:` apply only on devices that can hover (a mouse), so a tap on a phone never leaves a button looking "hovered"
  future: { hoverOnlyWhenSupported: true },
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
          // bright accent (pills, badges). Same in light and dark; the value lives in globals.css (--kc-lime)
          lime: "rgb(var(--kc-lime) / <alpha-value>)",
          // the vivid lime of the tilted discount sticker on product photos (--kc-sticker in globals.css)
          sticker: "rgb(var(--kc-sticker) / <alpha-value>)",
          // warm page background: body, header, category bar (dark mode: the page step below surfaces)
          page: "rgb(var(--kc-page) / <alpha-value>)",
          // deep brand green: big headings and dark cards on pale surfaces. Same in light and dark (a colour block).
          deep: "rgb(var(--kc-deep) / <alpha-value>)",
          // pale green surface for soft cards. Same in light and dark (a light island).
          sage: "rgb(var(--kc-sage) / <alpha-value>)",
          // the one background every product photo sits on (the Baby & Mom blue), so all products look the same wherever they appear
          photo: "rgb(var(--kc-photo) / <alpha-value>)",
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
  plugins: [
    require("tailwindcss-radix")(),
    // short windows: `short:` is any window under 600px tall (a phone on its side, a small phone) and slims the bars; `landshort:` is a phone on
    // its side (landscape, under 520px tall) and also lets the cart's checkout bar scroll with the page. They are plugin variants, not entries in
    // `screens`: a raw entry there switches off every `max-small:` style on the site.
    plugin(({ addVariant }) => {
      addVariant("short", "@media (max-height: 600px)")
      addVariant("landshort", "@media (orientation: landscape) and (max-height: 520px)")
    }),
    // Fluid sizes for the big desktop pieces (headings, cards, header, tabs). The numbers are the design reference's pixels at a
    // 1728 x 1000 screen: `fs-[96]` is a 96px font there and shrinks in proportion on smaller windows (see --u in globals.css).
    // fs = font-size, uh/umh/uw = height / min-height / width, upx/upy = padding, ugap = gap, urd = border-radius.
    // Use them with the `small:` prefix so phones keep their own sizes, e.g. `small:fs-[40]`.
    plugin(({ matchUtilities }) => {
      const unit = (prop) => (value) => ({ [prop]: `calc(${parseFloat(value)} * var(--u))` })
      const props = {
        fs: ["fontSize"],
        uh: ["height"],
        umh: ["minHeight"],
        uw: ["width"],
        upx: ["paddingLeft", "paddingRight"],
        upy: ["paddingTop", "paddingBottom"],
        ugap: ["gap"],
        urd: ["borderRadius"],
      }
      for (const [name, cssProps] of Object.entries(props)) {
        matchUtilities({ [name]: (value) => Object.assign({}, ...cssProps.map((p) => unit(p)(value))) }, { values: {} })
      }
    }),
  ],
}
