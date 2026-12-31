import {
  clip,
  degrees,
  drawText,
  Duplex,
  endPath,
  PDFDocument,
  type PDFImage,
  type PDFPage,
  popGraphicsState,
  PrintScaling,
  pushGraphicsState,
  rectangle,
  rgb,
} from "@cantoo/pdf-lib"
import * as fontkit from "fontkit"
import type { Picture } from "../layout/cover"
import type { Fonts } from "../layout/font"
import type { Area, Drawing } from "../layout/shapes"
import { layoutCoverSheet, layoutSheet } from "../layout/sheets"
import { sheetCount } from "../notebook/pages"
import type { Notebook } from "../notebook/types"

/** Millimetres to PDF points. */
const pt = (mm: number) => (mm * 72) / 25.4

/** `hex` is #rgb or #rrggbb. */
function color(hex: string) {
  const digits = hex.length === 4 ? [...hex.slice(1)].map((d) => d + d).join("") : hex.slice(1)
  const [r, g, b] = [0, 2, 4].map((at) => Number.parseInt(digits.slice(at, at + 2), 16) / 255)
  return rgb(r!, g!, b!)
}

async function newDocument(fonts: Fonts) {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit as never)
  const regular = await doc.embedFont(fonts.regular, { subset: true })
  const bold = await doc.embedFont(fonts.bold, { subset: true })

  /** Adds a page with the drawing on it. `images` holds each image shape's `src`. */
  function draw(drawing: Drawing, images = new Map<string, PDFImage>()) {
    const page: PDFPage = doc.addPage([pt(drawing.width), pt(drawing.height)])
    // PDF counts from the bottom left. This is the only place that turns the drawing over.
    const up = (y: number) => pt(drawing.height - y)
    const box = ({ x, y, width, height }: Area) => ({
      x: pt(x),
      y: up(y + height),
      width: pt(width),
      height: pt(height),
    })
    // Not `page.setFont`: it adds a new font entry to the page on every change.
    const keys = new Map<typeof regular, ReturnType<PDFPage["node"]["newFontDictionary"]>>()
    const keyOf = (font: typeof regular) => {
      const key = keys.get(font) ?? page.node.newFontDictionary(font.name, font.ref)
      keys.set(font, key)
      return key
    }

    for (const shape of drawing.shapes) {
      if (shape.type === "line") {
        page.drawLine({
          start: { x: pt(shape.x1), y: up(shape.y1) },
          end: { x: pt(shape.x2), y: up(shape.y2) },
          thickness: pt(shape.width),
          color: color(shape.color),
        })
      } else if (shape.type === "rect") {
        const radius = pt(shape.radius ?? 0)
        page.drawRectangle({
          ...box(shape),
          rx: radius,
          ry: radius,
          color: shape.fill ? color(shape.fill) : undefined,
          borderColor: shape.stroke ? color(shape.stroke) : undefined,
          borderWidth: pt(shape.strokeWidth ?? 0),
        })
      } else if (shape.type === "text") {
        const font = shape.bold ? bold : regular
        page.pushOperators(
          ...drawText(font.encodeText(shape.text), {
            font: keyOf(font),
            size: pt(shape.size),
            color: color(shape.color),
            x: pt(shape.x),
            y: up(shape.y),
            // PDF turns the other way round.
            rotate: degrees(-(shape.angle ?? 0)),
            xSkew: degrees(0),
            ySkew: degrees(0),
          }),
        )
      } else {
        const area = box(shape.clip ?? shape)
        page.pushOperators(
          pushGraphicsState(),
          rectangle(area.x, area.y, area.width, area.height),
          clip(),
          endPath(),
        )
        page.drawImage(images.get(shape.src)!, box(shape))
        page.pushOperators(popGraphicsState())
      }
    }
  }

  async function save(duplex: Duplex) {
    const preferences = doc.catalog.getOrCreateViewerPreferences()
    preferences.setDuplex(duplex)
    preferences.setPrintScaling(PrintScaling.None)
    return doc.save()
  }

  return { doc, draw, save }
}

/** One A4 portrait page for each sheet side: sheet 1 front, sheet 1 back, sheet 2 front and so on. */
export async function makePagesPdf(notebook: Notebook, fonts: Fonts): Promise<Uint8Array> {
  const { draw, save } = await newDocument(fonts)
  for (let sheet = 0; sheet < sheetCount(notebook); sheet++) {
    draw(layoutSheet(notebook, sheet, "front"))
    draw(layoutSheet(notebook, sheet, "back"))
  }
  return save(Duplex.DuplexFlipLongEdge)
}

/** The one A4 landscape page with the cover. `picture.src` is a JPEG. */
export async function makeCoverPdf(
  notebook: Notebook,
  picture: Picture | null,
  fonts: Fonts,
): Promise<Uint8Array> {
  const { doc, draw, save } = await newDocument(fonts)
  const images = new Map<string, PDFImage>()
  if (picture) {
    const jpeg = await (await fetch(picture.src)).arrayBuffer()
    images.set(picture.src, await doc.embedJpg(jpeg))
  }
  draw(layoutCoverSheet(notebook, picture), images)
  return save(Duplex.Simplex)
}
