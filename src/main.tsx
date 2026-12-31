import { ChakraProvider, createSystem, defaultConfig, defineConfig } from "@chakra-ui/react"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./ui/App"

const root = document.getElementById("root")
if (!root) throw new Error("index.html has no #root element")

// DrawingView registers these fonts when `App` is imported.
const appFont = { value: "Saira, Arimo, sans-serif" }
const system = createSystem(
  defaultConfig,
  defineConfig({ theme: { tokens: { fonts: { body: appFont, heading: appFont } } } }),
)

createRoot(root).render(
  <StrictMode>
    <ChakraProvider value={system}>
      <App />
    </ChakraProvider>
  </StrictMode>,
)
