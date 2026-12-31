import { describe, expect, it } from "vitest"
import { type Shape, turnShapes } from "./shapes"

// A group in a box 40 wide and 20 high.
const box = { width: 40, height: 20 }
const group: Shape[] = [
  { type: "line", x1: 1, y1: 2, x2: 11, y2: 2, width: 0.3, color: "#444" },
  { type: "rect", x: 3, y: 4, width: 10, height: 5, stroke: "#444", strokeWidth: 0.3 },
  { type: "text", x: 6, y: 7, text: "Mon", size: 3, bold: true, color: "#222" },
]

describe("turnShapes", () => {
  it.each([
    [
      "clockwise",
      "counterclockwise",
      [
        { x1: 18, y1: 1, x2: 18, y2: 11 },
        { x: 11, y: 3, width: 5, height: 10 },
        { x: 13, y: 6, angle: 90 },
      ],
    ],
    [
      "counterclockwise",
      "clockwise",
      [
        { x1: 2, y1: 39, x2: 2, y2: 29 },
        { x: 4, y: 27, width: 5, height: 10 },
        { x: 7, y: 34, angle: 270 },
      ],
    ],
  ] as const)("turns %s, and %s gives the start again", (turn, back, expected) => {
    const turned = turnShapes(group, turn, box)

    expect(turned).toMatchObject(expected)
    expect(turnShapes(turned, back, { width: box.height, height: box.width })).toEqual(group)
  })

  it("turns an image's clip with it", () => {
    const image: Shape = {
      type: "image",
      x: 0,
      y: 0,
      width: 40,
      height: 20,
      src: "data:picture",
      clip: { x: 3, y: 4, width: 10, height: 5 },
    }

    expect(turnShapes([image], "clockwise", box)).toMatchObject([
      { clip: { x: 11, y: 3, width: 5, height: 10 } },
    ])
  })
})
