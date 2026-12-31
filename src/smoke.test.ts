import { ChakraProvider, defaultSystem } from "@chakra-ui/react"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, test } from "vitest"
import { App } from "./ui/App"

test("the app renders the Notebooks heading", () => {
  const markup = renderToStaticMarkup(
    // biome-ignore lint/correctness/noChildrenProp: the props type requires `children`.
    createElement(ChakraProvider, { value: defaultSystem, children: createElement(App) }),
  )

  expect(markup).toMatch(/<h1[^>]*>Notebooks<\/h1>/)
})
