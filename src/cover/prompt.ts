import { labelArea, OVERRUN } from "../layout/cover"
import { SIZES } from "../notebook/sizes"
import type { Notebook } from "../notebook/types"

/** How far important details stay from the trim, and from the fold, in mm. */
const SAFE = 3

const px = (mm: number) => Math.round((mm / 25.4) * 300)

/**
 * The technical half of a prompt for an image AI, at 300 dpi. The Person types the theme
 * after it.
 */
export function coverPrompt({ size, cover }: Notebook): string {
  const page = SIZES[size]
  const width = 2 * page.width + 2 * OVERRUN
  const height = page.height + 2 * OVERRUN
  const box = labelArea(page)
  const across = (mm: number) => px(mm + OVERRUN)
  const label = cover.hideLabel
    ? []
    : [
        `- A white name and date box will be added on top of the front, from x ${across(box.x)} to ${across(box.x + box.width)} px and from y ${across(box.y)} to ${across(box.y + box.height)} px. Keep important details out of that area, and don't draw the box yourself.`,
      ]
  return [
    `Please generate a ${px(width)} × ${px(height)} pixel image (${width} × ${height} mm at 300 dpi) for the cover of my pocket notebook (${page.label} size, ${page.width} × ${page.height} mm). I will print it with a color laser printer.`,
    "",
    "Layout:",
    "- The image is one flat wraparound cover: the left half is the back of the notebook and the right half is the front. The fold is the vertical line in the middle.",
    `- The outer ${OVERRUN} mm (${px(OVERRUN)} px) on all four sides will be cut off. Continue the background color and art all the way to the edges, with no white margin, border or frame.`,
    `- Keep text, faces and other important details at least ${OVERRUN + SAFE} mm (${px(OVERRUN + SAFE)} px) from the edges and ${SAFE} mm (${px(SAFE)} px) from the middle fold.`,
    ...label,
    "- Make only the flat artwork: no mockup of a notebook, and no fold lines, cut marks or guides.",
    "",
    "Theme of the cover: ",
  ].join("\n")
}
