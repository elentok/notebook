import { Box, Flex } from "@chakra-ui/react"
import { useState } from "react"
import { layoutSheet, sheetPages } from "../layout/sheets"
import { sheetCount } from "../notebook/pages"
import type { Notebook } from "../notebook/types"
import { DrawingView, FONT_FAMILY } from "./DrawingView"
import { NoPages } from "./EmptyPreview"
import { Pager } from "./Pager"

const WIDTH = 330

/** One side of one page sheet, as it will print. */
export function SheetsView({ notebook }: { notebook: Notebook }) {
  const [turned, setTurned] = useState(0)
  const sheets = sheetCount(notebook)
  if (sheets === 0) return <NoPages />

  // Clamped here, as removed pages can leave `turned` past the end.
  const last = 2 * sheets - 1
  const at = Math.min(turned, last)
  const index = Math.floor(at / 2)
  const side = at % 2 === 0 ? "front" : "back"
  const drawing = layoutSheet(notebook, index, side)
  const height = (WIDTH * drawing.height) / drawing.width

  return (
    <>
      {/* Takes the sheet's height, or what the stage has left; the sheet fits inside it. */}
      <Flex
        flex={`0 1 ${height}px`}
        minHeight="0"
        width="100%"
        justify="center"
        align="center"
        css={{ containerType: "size" }}
      >
        <Box
          data-mock-part="sheet"
          position="relative"
          width={`min(${WIDTH}px, 100cqw, ${(100 * drawing.width) / drawing.height}cqh)`}
          background="white"
          boxShadow="0 1px 4px rgba(0,0,0,.3)"
        >
          <DrawingView drawing={drawing} pxPerMm={WIDTH / drawing.width} />
          <PageTags notebook={notebook} index={index} side={side} drawing={drawing} />
        </Box>
      </Flex>
      <Pager
        label={`Sheet ${index + 1} of ${sheets}, ${side}`}
        atStart={at === 0}
        atEnd={at === last}
        onPrevious={() => setTurned(at - 1)}
        onNext={() => setTurned(at + 1)}
      />
    </>
  )
}

type TagsProps = {
  notebook: Notebook
  index: number
  side: "front" | "back"
  drawing: { width: number; height: number }
}

/** The page numbers over a sheet. They are not in its `Drawing`, so they never print. */
function PageTags({ notebook, index, side, drawing }: TagsProps) {
  return (
    <Box asChild position="absolute" inset="0" width="100%" height="100%">
      <svg aria-hidden data-testid="page-tags" viewBox={`0 0 ${drawing.width} ${drawing.height}`}>
        {sheetPages(notebook, index, side).map(({ number, x, y, width, height }) => (
          <g key={number} transform={`translate(${x + width / 2} ${y + height / 2})`}>
            <rect x={-15} y={-7} width={30} height={14} rx={2} fill="#dbeafe" />
            <text
              textAnchor="middle"
              dominantBaseline="central"
              // Not attributes: the page's `* { font: inherit }` would beat them.
              style={{ fontFamily: FONT_FAMILY, fontSize: 9 }}
            >
              p. {number}
            </text>
          </g>
        ))}
      </svg>
    </Box>
  )
}
