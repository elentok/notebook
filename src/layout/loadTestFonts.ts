import { readFile } from "node:fs/promises"
import { loadFonts } from "./font"

// In tests a font's URL is its path from the project root.
await loadFonts(async (url) => new Uint8Array(await readFile(`.${url}`)))
