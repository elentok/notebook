import {
  clip,
  degrees,
  drawText,
  Duplex,
  endPath,
  PDFDocument,
  type PDFFont,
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
import { FONTS, fontRuns, measureText } from "../layout/font"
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

async function newDocument() {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit as never)
  // Embedded when first used, so that a file holds only the fonts it needs.
  const embedded = new Map<Uint8Array, PDFFont>()
  const embed = async (bytes: Uint8Array) => {
    const font = embedded.get(bytes) ?? (await doc.embedFont(bytes, { subset: true }))
    embedded.set(bytes, font)
    return font
  }

  /** Adds a page with the drawing on it. `images` holds each image shape's `src`. */
  async function draw(drawing: Drawing, images = new Map<string, PDFImage>()) {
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
    const keys = new Map<PDFFont, ReturnType<PDFPage["node"]["newFontDictionary"]>>()
    const keyOf = (font: PDFFont) => {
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
        const turn = ((shape.angle ?? 0) * Math.PI) / 180
        // How far along the baseline the next run starts.
        let along = 0
        for (const run of fontRuns(shape.text, shape.bold)) {
          const font = await embed(FONTS[run.font]![shape.bold ? "bold" : "regular"])
          page.pushOperators(
            ...drawText(font.encodeText(run.text), {
              font: keyOf(font),
              size: pt(shape.size),
              color: color(shape.color),
              x: pt(shape.x + along * Math.cos(turn)),
              y: up(shape.y + along * Math.sin(turn)),
              // PDF turns the other way round.
              rotate: degrees(-(shape.angle ?? 0)),
              xSkew: degrees(0),
              ySkew: degrees(0),
            }),
          )
          along += measureText(run.text, shape.size, shape.bold)
        }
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
export async function makePagesPdf(notebook: Notebook): Promise<Uint8Array> {
  const { draw, save } = await newDocument()
  for (let sheet = 0; sheet < sheetCount(notebook); sheet++) {
    await draw(layoutSheet(notebook, sheet, "front"))
    await draw(layoutSheet(notebook, sheet, "back"))
  }
  return save(Duplex.DuplexFlipLongEdge)
}

/** The one A4 landscape page with the cover. `picture.src` is a JPEG. */
export async function makeCoverPdf(
  notebook: Notebook,
  picture: Picture | null,
): Promise<Uint8Array> {
  const { doc, draw, save } = await newDocument()
  const images = new Map<string, PDFImage>()
  if (picture) {
    const jpeg = await (await fetch(picture.src)).arrayBuffer()
    images.set(picture.src, await doc.embedJpg(jpeg))
  }
  await draw(layoutCoverSheet(notebook, picture), images)
  return save(Duplex.Simplex)
}
