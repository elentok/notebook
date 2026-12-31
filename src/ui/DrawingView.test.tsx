// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server"
import { expect, test } from "vitest"
import type { Drawing } from "../layout/shapes"
import { DrawingView } from "./DrawingView"

const drawing: Drawing = {
  width: 105,
  height: 148,
  shapes: [
    { type: "text", x: 10, y: 20, text: "Mon", size: 4, bold: true, color: "#222", angle: 90 },
  ],
}

function render(element: React.ReactElement) {
  const host = document.createElement("div")
  host.innerHTML = renderToStaticMarkup(element)
  return host.querySelector("svg")
}

test("turned text turns around the start of its baseline", () => {
  const text = render(<DrawingView drawing={drawing} />)?.querySelector("text")

  expect(text?.textContent).toBe("Mon")
  expect(text?.getAttribute("transform")).toBe("rotate(90 10 20)")
})

test("only the given rectangle of the drawing shows, at the one scale", () => {
  const svg = render(
    <DrawingView drawing={drawing} area={{ x: 5, y: 10, width: 52.5, height: 74 }} />,
  )

  expect(svg?.getAttribute("viewBox")).toBe("5 10 52.5 74")
  expect(svg?.getAttribute("width")).toBe("165")
})
