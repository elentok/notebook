import { defineConfig } from "@chakra-ui/react"

// The colors of gx's web UI, put under Chakra's own token names, so components get them unasked.
const surface = "#0a0d11"
const raised = "#141920"
const band = "#1b212b"
const border = "#3d4654"
const hairline = "#252c36"
const text = "#ffffff"
const textMuted = "#c9d0da"
const textDim = "#a3acba"
const blue = "#6cb4ff"
const amber = "#f2b845"
const red = "#ff7066"

const values = <T extends Record<string, string>>(colors: T) =>
  Object.fromEntries(Object.entries(colors).map(([name, value]) => [name, { value }]))

/** One of gx's tones: `subtle` is the tint behind a message, `solid` the fill of a button. */
const tone = (color: string, subtle: string, fg = color) =>
  values({ solid: color, contrast: surface, fg, subtle, emphasized: color, focusRing: color })

export const colorsConfig = defineConfig({
  theme: {
    semanticTokens: {
      colors: {
        bg: values({
          DEFAULT: surface,
          subtle: band,
          muted: raised,
          emphasized: hairline,
          panel: raised,
          sidebar: "#11161d",
        }),
        fg: values({ DEFAULT: text, muted: textMuted, subtle: textDim, error: red }),
        border: values({
          DEFAULT: border,
          muted: hairline,
          subtle: hairline,
          emphasized: border,
        }),
        // Chakra's default palette. Its solid fill is the primary action, which is blue in gx.
        gray: values({
          solid: blue,
          contrast: surface,
          fg: text,
          subtle: "rgba(255, 255, 255, 0.06)",
          muted: border,
          emphasized: border,
          border,
          focusRing: blue,
        }),
        blue: tone(blue, "rgba(108, 180, 255, 0.16)"),
        yellow: tone(amber, "rgba(242, 184, 69, 0.16)"),
        red: tone(red, "rgba(255, 112, 102, 0.16)", "#ffb3ad"),
      },
    },
  },
})
