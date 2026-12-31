import type { Picture } from "../layout/cover"
import { MAX_FILE_BYTES, MAX_PICTURE_SIDE } from "../notebook/limits"

const TYPES = ["image/jpeg", "image/png", "image/webp"]

export function isAcceptedFile({ type, size }: { type: string; size: number }): boolean {
  return TYPES.includes(type) && size <= MAX_FILE_BYTES
}

/** The picture's size with the long side capped; a smaller picture keeps its own. */
export function storedSize(width: number, height: number) {
  const scale = Math.min(1, MAX_PICTURE_SIDE / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

/** A stored picture as the layout takes it. The caller revokes its `src`. */
export async function toPicture(blob: Blob): Promise<Picture> {
  const bitmap = await createImageBitmap(blob)
  // Read before closing, which zeroes them.
  const { width, height } = bitmap
  bitmap.close()
  return { width, height, src: URL.createObjectURL(blob) }
}

/** The JPEG to store for a picked file, or null when the file is refused. */
export async function storedPicture(file: File): Promise<Blob | null> {
  if (!isAcceptedFile(file)) return null
  // Rejects when the file does not decode.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null)
  if (!bitmap) return null

  const canvas = document.createElement("canvas")
  Object.assign(canvas, storedSize(bitmap.width, bitmap.height))
  const context = canvas.getContext("2d") as CanvasRenderingContext2D
  // JPEG has no transparency, and would turn it black.
  context.fillStyle = "white"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9))
}
