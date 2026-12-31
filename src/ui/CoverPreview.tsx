import { Box, Flex } from "@chakra-ui/react"
import { useEffect, useState } from "react"
import { toPicture } from "../cover/picture"
import { layoutCover, type Picture } from "../layout/cover"
import type { Shape } from "../layout/shapes"
import type { Notebook } from "../notebook/types"
import { DrawingView } from "./DrawingView"

/** An A6 cover, 210 mm wide, is 600 px. All sizes share the scale. */
const PX_PER_MM = 600 / 210

/** The stored picture as the layout takes it; null with none, and until it is decoded. */
function usePicture(blob: Blob | null): Picture | null {
  const [picture, setPicture] = useState<Picture | null>(null)
  useEffect(() => {
    if (!blob) return
    let stale = false
    const made = toPicture(blob)
    made.then((next) => {
      if (!stale) setPicture(next)
    })
    return () => {
      stale = true
      setPicture(null)
      // The URL can still be on its way.
      made.then(({ src }) => URL.revokeObjectURL(src))
    }
  }, [blob])
  return picture
}

/** The cover as it looks after trimming. */
export function CoverPreview({ notebook, blob }: { notebook: Notebook; blob: Blob | null }) {
  const drawing = layoutCover(notebook, usePicture(blob))
  const { width, height } = drawing
  // Only on screen, so it is not part of the layout, which is also what gets printed.
  const fold: Shape = {
    type: "line",
    x1: width / 2,
    y1: 0,
    x2: width / 2,
    y2: height,
    width: 0.35,
    color: "#888",
  }

  return (
    // Takes the cover's height, or what the stage has left; the cover fits inside it.
    <Flex
      flex={`0 1 ${height * PX_PER_MM}px`}
      minHeight="0"
      width="100%"
      justify="center"
      align="center"
      css={{ containerType: "size" }}
    >
      <Box
        data-mock-part="cover"
        width={`min(${width * PX_PER_MM}px, 100cqw, ${(100 * width) / height}cqh)`}
        boxShadow="0 1px 4px rgba(0,0,0,.3)"
      >
        <DrawingView
          drawing={{ ...drawing, shapes: [...drawing.shapes, fold] }}
          pxPerMm={PX_PER_MM}
        />
      </Box>
    </Flex>
  )
}
