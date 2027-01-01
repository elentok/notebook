import { Box, Flex, Tabs } from "@chakra-ui/react"
import type { ReactNode } from "react"
import { layoutPage } from "../layout/page"
import { type BookPage, bookPages } from "../notebook/pages"
import { SIZES } from "../notebook/sizes"
import type { Notebook } from "../notebook/types"
import { CoverPanel } from "./CoverPanel"
import { DrawingView, PX_PER_MM } from "./DrawingView"
import { NoPages } from "./EmptyPreview"
import { Pager } from "./Pager"
import { SheetsView } from "./SheetsView"

type Props = {
  notebook: Notebook
  picture: Blob | null
  onChange: (notebook: Notebook, picture?: Blob | null) => void
  selectedId: string | null
  /** The spread the pager was turned to; null shows the selected entry's. */
  turned: number | null
  onTurn: (spread: number) => void
}

/** The editor's right side: the preview tabs and what they show. */
export function Preview(props: Props) {
  const empty = props.notebook.pages.length === 0
  return (
    <Tabs.Root
      defaultValue="pages"
      // A tab that is left forgets what it showed, such as a refused file.
      lazyMount
      unmountOnExit
      variant="enclosed"
      size="sm"
      display="flex"
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      gap="14px"
      flex="1"
      minWidth="0"
      padding="14px"
      background="bg.subtle"
    >
      <Tabs.List
        data-mock-part="views"
        flexShrink="0"
        // The chosen tab is tinted blue, as gx's chosen segment is.
        css={{ "& [data-selected]": { background: "blue.subtle", color: "blue.fg" } }}
      >
        <Tabs.Trigger value="pages">Pages</Tabs.Trigger>
        <Tabs.Trigger value="cover">Cover</Tabs.Trigger>
        <Tabs.Trigger value="sheets">A4 sheets</Tabs.Trigger>
      </Tabs.List>
      <PagedPanel value="pages" empty={empty}>
        <PagesView {...props} />
      </PagedPanel>
      <Tabs.Content
        value="cover"
        // Its buttons are the Tab stops.
        tabIndex={-1}
        display="flex"
        flexDirection="column"
        alignItems="center"
        gap="14px"
        width="100%"
        minHeight="0"
        flex="0 1 auto"
        padding="0"
      >
        <CoverPanel notebook={props.notebook} picture={props.picture} onChange={props.onChange} />
      </Tabs.Content>
      <PagedPanel value="sheets" empty={empty}>
        <SheetsView notebook={props.notebook} />
      </PagedPanel>
    </Tabs.Root>
  )
}

/** A tab's panel that shows one part of the pages at a time, with a pager. */
function PagedPanel(props: { value: string; empty: boolean; children: ReactNode }) {
  return (
    <Tabs.Content
      value={props.value}
      // With a pager inside, the panel is no Tab stop. Chakra finds that out only a frame late.
      tabIndex={props.empty ? 0 : -1}
      display="flex"
      flexDirection="column"
      alignItems="center"
      gap="14px"
      width="100%"
      minHeight="0"
      // Fills the stage, so that the empty state can sit in the middle of it.
      flex={props.empty ? "1" : "0 1 auto"}
      padding="0"
    >
      {props.children}
    </Tabs.Content>
  )
}

/** One spread of the book: two facing pages, or the first or last page on its own side. */
function PagesView({ notebook, selectedId, turned, onTurn }: Props) {
  const book = bookPages(notebook)
  if (book.length === 0) return <NoPages />

  // Spread 0 is page 1 alone; after it, spread n starts at page 2n.
  const end = book.length / 2
  const selected = book.find((page) => page.entry?.id === selectedId)?.number ?? 1
  // Clamped here, as removed pages can leave `turned` past the end.
  const spread = Math.min(turned ?? Math.floor(selected / 2), end)
  const left = book[spread * 2 - 1]
  const right = book[spread * 2]
  const numbers =
    left && right ? `Pages ${left.number} – ${right.number}` : `Page ${(left ?? right).number}`

  const { width, height } = SIZES[notebook.size]
  const fullWidth = 2 * width * PX_PER_MM + 2

  return (
    <>
      {/* Takes a page's height, or what the stage has left; the spread fits inside it. */}
      <Flex
        flex={`0 1 ${height * PX_PER_MM}px`}
        minHeight="0"
        width="100%"
        justify="center"
        align="center"
        css={{ containerType: "size" }}
      >
        <Flex
          data-mock-part="spread"
          gap="2px"
          align="flex-start"
          width={`min(${fullWidth}px, 100cqw, calc(${(200 * width) / height}cqh + 2px))`}
        >
          <Side notebook={notebook} page={left} />
          <Side notebook={notebook} page={right} />
        </Flex>
      </Flex>
      <Pager
        label={`${numbers} of ${book.length}`}
        atStart={spread === 0}
        atEnd={spread === end}
        onPrevious={() => onTurn(spread - 1)}
        onNext={() => onTurn(spread + 1)}
      />
    </>
  )
}

/** The mock's name for each kind of page. A filler page is drawn as a lined one. */
const PARTS = {
  lined: "lined-page",
  week: "weekly-spread",
  graph: "habit-graph",
  calendar: "habit-calendar",
} as const

/** Half of a spread. With no page it is a dashed outline of one. */
function Side({ notebook, page }: { notebook: Notebook; page: BookPage | undefined }) {
  const { width, height } = SIZES[notebook.size]
  if (!page) {
    return <Box flex="1" minWidth="0" aspectRatio={width / height} border="1px dashed #a1a1aa" />
  }
  return (
    <Box
      data-mock-part={PARTS[page.entry?.kind ?? "lined"]}
      flex="1"
      minWidth="0"
      background="white"
      boxShadow="0 1px 4px rgba(0,0,0,.3)"
    >
      <DrawingView drawing={layoutPage(notebook, page)} />
    </Box>
  )
}
