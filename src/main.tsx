import { ChakraProvider, createSystem, defaultConfig, defineConfig, Text } from "@chakra-ui/react"
import { type ReactNode, StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { loadFonts } from "./layout/font"
import { App } from "./ui/App"
import { colorsConfig } from "./ui/theme"

const root = document.getElementById("root")
if (!root) throw new Error("index.html has no #root element")

// `loadFonts` registers these fonts.
const appFont = { value: "Saira, Arimo, sans-serif" }
const system = createSystem(
  defaultConfig,
  defineConfig({ theme: { tokens: { fonts: { body: appFont, heading: appFont } } } }),
  colorsConfig,
)

const reactRoot = createRoot(root)
const show = (page: ReactNode) =>
  reactRoot.render(
    <StrictMode>
      <ChakraProvider value={system}>{page}</ChakraProvider>
    </StrictMode>,
  )

show(<Text padding="24px">Loading…</Text>)
loadFonts().then(
  () => show(<App />),
  (error) => {
    console.error(error)
    show(
      <Text role="alert" padding="24px">
        The page could not load its fonts. Reload to try again.
      </Text>,
    )
  },
)
