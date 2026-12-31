import { useId } from "react"
import { FONTS, fontRuns } from "../layout/font"
import type { Area, Drawing, Shape } from "../layout/shapes"

/** One scale for all sizes: an A6 page, 105 mm wide, is 330 px. */
export const PX_PER_MM = 330 / 105

/** The CSS for the drawings' fonts, in the order the layout tries them. */
export const FONT_FAMILY = FONTS.map((face) => face.family).join(", ")

// The files the layout measures with and the PDF embeds. jsdom has no FontFace.
if (typeof FontFace !== "undefined") {
  for (const { family, regular, bold } of FONTS) {
    document.fonts.add(new FontFace(family, regular as BufferSource, { weight: "400" }))
    document.fonts.add(new FontFace(family, bold as BufferSource, { weight: "700" }))
  }
}

type Props = {
  drawing: Drawing
  /** The part of the drawing to show, in mm. */
  area?: Area
  pxPerMm?: number
}

export function DrawingView({ drawing, area, pxPerMm = PX_PER_MM }: Props) {
  const { x, y, width, height } = area ?? { x: 0, y: 0, ...drawing }
  return (
    <svg
      aria-hidden
      viewBox={`${x} ${y} ${width} ${height}`}
      width={width * pxPerMm}
      height={height * pxPerMm}
      // Shrinks with its container and keeps its shape.
      // Kerning is off, as the PDF writer draws the words.
      // The font is here too: the page's CSS beats a `font-family` attribute.
      style={{
        display: "block",
        maxWidth: "100%",
        height: "auto",
        fontFamily: FONT_FAMILY,
        fontKerning: "none",
      }}
    >
      {drawing.shapes.map((shape, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: shapes have no id and no state
        <ShapeView key={index} shape={shape} />
      ))}
    </svg>
  )
}

const turn = (angle: number | undefined, x: number, y: number) =>
  angle ? `rotate(${angle} ${x} ${y})` : undefined

function ShapeView({ shape }: { shape: Shape }) {
  switch (shape.type) {
    case "line": {
      const { x1, y1, x2, y2, width, color } = shape
      return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width} />
    }
    case "rect": {
      const { x, y, width, height, fill, stroke, strokeWidth, radius } = shape
      return (
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          rx={radius}
          fill={fill ?? "none"}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )
    }
    case "text":
      return (
        <text
          x={shape.x}
          y={shape.y}
          // Not attributes: the page's `* { font: inherit }` would beat them.
          style={{ fontSize: shape.size, fontWeight: shape.bold ? 700 : 400 }}
          fill={shape.color}
          transform={turn(shape.angle, shape.x, shape.y)}
          // Keeps runs of spaces, which the PDF draws too.
          xmlSpace="preserve"
        >
          {/* Each backup run names its font, so the browser picks what the PDF does. */}
          {fontRuns(shape.text, shape.bold).map((run, index) =>
            run.font === 0 ? (
              run.text
            ) : (
              // biome-ignore lint/suspicious/noArrayIndexKey: runs have no id and no state
              <tspan key={index} style={{ fontFamily: FONTS[run.font]!.family }}>
                {run.text}
              </tspan>
            ),
          )}
        </text>
      )
    case "image":
      return <ImageView shape={shape} />
  }
}

function ImageView({ shape }: { shape: Extract<Shape, { type: "image" }> }) {
  const clipId = useId()
  const { src, angle, clip } = shape
  const centerX = shape.x + shape.width / 2
  const centerY = shape.y + shape.height / 2
  // The box is the space after the turn, so a quarter turn starts with the sides swapped.
  const sideways = angle === 90 || angle === 270
  const width = sideways ? shape.height : shape.width
  const height = sideways ? shape.width : shape.height
  return (
    // The clip is on the group, so that it does not turn with the image.
    <g clipPath={clip && `url(#${clipId})`}>
      {clip && (
        <clipPath id={clipId}>
          <rect x={clip.x} y={clip.y} width={clip.width} height={clip.height} />
        </clipPath>
      )}
      <image
        href={src}
        x={centerX - width / 2}
        y={centerY - height / 2}
        width={width}
        height={height}
        preserveAspectRatio="none"
        transform={turn(angle, centerX, centerY)}
      />
    </g>
  )
}
