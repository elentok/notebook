import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { type Refusal, readBackup } from "../backup/backup"
import { copyName } from "../notebook/copyName"
import { loadDemo } from "../notebook/demo"
import type { Notebook } from "../notebook/types"
import {
  addNotebook,
  deleteNotebook,
  type Entry,
  hasUnsaved,
  newestFirst,
  newNotebook,
  openNotebooks,
  pictureOf,
  type Start,
  saveFailed,
  saveNotebook,
  subscribe,
  watch,
} from "../storage/db"
import { AlertBar } from "./AlertBar"
import { BlockedStart } from "./BlockedStart"
import { BookmarkNote, useMayBeDeleted } from "./BookmarkNote"
import { Editor } from "./Editor"
import { NotebookList } from "./NotebookList"
import { SaveWarning } from "./SaveWarning"

const CHANGED =
  "This notebook was changed in another tab. It was reloaded, and your last change was not saved."

const REFUSALS = {
  "not-a-notebook": "It is not a notebook file, or it is damaged.",
  newer: "A newer version of this tool saved it.",
  "over-limit": "It holds more than a notebook can, such as more than 128 pages.",
  "too-big": "It is larger than 30 MB.",
  "storage-full": "The browser storage is full. Delete a notebook or free space on the Mac.",
} satisfies Record<Refusal["refused"] | "storage-full", string>

/** The one blue or red message of this screen. */
type Notice = { tone: "info" | "error"; content: ReactNode }

const info = (content: string): Notice => ({ tone: "info", content })

const notLoaded = (reason: keyof typeof REFUSALS): Notice => ({
  tone: "error",
  content: (
    <>
      <b>This file was not loaded.</b> {REFUSALS[reason]}
    </>
  ),
})

const NOT_DUPLICATED: Notice = {
  tone: "error",
  content: (
    <>
      <b>This notebook was not duplicated.</b> {REFUSALS["storage-full"]}
    </>
  ),
}

/** The list with what storage holds now for `id`; a null `entry` is deleted. */
function replaced(all: Entry[], id: string, entry: Entry | null): Entry[] {
  if (!entry) return all.filter((old) => old.id !== id)
  if (all.some((old) => old.id === id)) return all.map((old) => (old.id === id ? entry : old))
  return [...all, entry].sort(newestFirst)
}

export function App() {
  // The third argument is for the server render in the smoke test.
  const unsaved = useSyncExternalStore(subscribe, saveFailed, saveFailed)
  const mayBeDeleted = useMayBeDeleted()
  useEffect(() => {
    const ask = (event: BeforeUnloadEvent) => {
      if (hasUnsaved()) event.preventDefault()
    }
    window.addEventListener("beforeunload", ask)
    return () => window.removeEventListener("beforeunload", ask)
  }, [])

  // Held above both screens, so a screen change loses nothing that is still being saved.
  const [notebooks, setNotebooks] = useState<Entry[] | null>(null)
  const [failure, setFailure] = useState<Extract<Start, { failure: string }>["failure"]>()
  const [openId, setOpenId] = useState<string | null>(null)
  const [hasNavigated, setHasNavigated] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [reloads, setReloads] = useState(0)

  const show = useCallback((id: string | null) => {
    setOpenId(id)
    setHasNavigated(true)
    setNotice(null)
    setReloads(0)
  }, [])

  // For the watcher, which must see what is on screen now.
  const onScreen = useRef({ notebooks, openId })
  onScreen.current = { notebooks, openId }

  useEffect(
    () =>
      watch(({ id, entry, lost }) => {
        const { notebooks, openId } = onScreen.current
        const open = id === openId ? notebooks?.find((old) => old.id === id) : undefined
        setNotebooks((all) => all && replaced(all, id, entry))
        if (!entry) {
          if (!open) return
          show(null)
          setNotice(info(`“${open.name}” was deleted in another tab.`))
          return
        }
        if (open) setReloads((count) => count + 1)
        const dialog = open && document.querySelector('[role$="dialog"][data-state="open"]')
        if (lost || dialog) setNotice(info(CHANGED))
      }),
    [show],
  )

  useEffect(() => {
    openNotebooks(loadDemo).then((start) => {
      if ("failure" in start) setFailure(start.failure)
      else setNotebooks(start.entries)
    })
  }, [])

  /** The screen changes at once; the save follows. */
  const change = (next: Notebook, picture?: Blob | null) => {
    setNotebooks((all) => all?.map((old) => (old.id === next.id ? next : old)) ?? null)
    void saveNotebook(next, picture)
  }

  const load = async (file: File) => {
    setNotice(null)
    const read = await readBackup(file)
    if ("refused" in read) return setNotice(notLoaded(read.refused))
    const added = await addNotebook(read.notebook, read.picture)
    if (!added) return setNotice(notLoaded("storage-full"))
    setNotebooks((all) => all && replaced(all, added.id, added))
    setNotice(info(`“${added.name}” was loaded as a new notebook.`))
  }

  const duplicate = async (notebook: Notebook) => {
    setNotice(null)
    const names = notebooks?.map((old) => old.name) ?? []
    const copy = { ...notebook, name: copyName(notebook.name, names) }
    const added = await addNotebook(copy, pictureOf(notebook.id))
    if (!added) return setNotice(NOT_DUPLICATED)
    setNotebooks((all) => all && replaced(all, added.id, added))
  }

  if (failure) return <BlockedStart failure={failure} />

  const alerts = (
    <>
      {mayBeDeleted && <BookmarkNote />}
      {unsaved && <SaveWarning />}
      {notice && (
        <AlertBar tone={notice.tone} role="alert" data-mock-part="message">
          {notice.content}
        </AlertBar>
      )}
    </>
  )

  const open = notebooks?.find((notebook) => notebook.id === openId)
  if (open && !("unreadable" in open)) {
    return (
      <Editor
        notebook={open}
        alerts={alerts}
        reloads={reloads}
        onChange={change}
        onBack={() => show(null)}
      />
    )
  }

  return (
    <NotebookList
      alerts={alerts}
      notebooks={notebooks}
      takeFocus={hasNavigated}
      onOpen={show}
      onChange={change}
      onDuplicate={(notebook) => void duplicate(notebook)}
      onLoad={(file) => void load(file)}
      onDelete={(id) => {
        setNotebooks((all) => all?.filter((notebook) => notebook.id !== id) ?? null)
        void deleteNotebook(id)
      }}
      onCreate={(input) => {
        const notebook = newNotebook(input)
        setNotebooks([notebook, ...(notebooks ?? [])])
        show(notebook.id)
        void saveNotebook(notebook)
      }}
    />
  )
}
