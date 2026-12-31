import { useEffect, useState } from "react"
import type { Notebook } from "../notebook/types"
import { deleteNotebook, listNotebooks, newNotebook, saveNotebook } from "../storage/db"
import { Editor } from "./Editor"
import { NotebookList } from "./NotebookList"

export function App() {
  // Held above both screens, so a screen change loses nothing that is still being saved.
  const [notebooks, setNotebooks] = useState<Notebook[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [hasNavigated, setHasNavigated] = useState(false)

  useEffect(() => {
    listNotebooks().then((stored) => setNotebooks(stored.notebooks))
  }, [])

  const show = (id: string | null) => {
    setOpenId(id)
    setHasNavigated(true)
  }

  /** The screen changes at once; the save follows. */
  const change = (next: Notebook, picture?: Blob | null) => {
    setNotebooks((all) => all?.map((old) => (old.id === next.id ? next : old)) ?? null)
    void saveNotebook(next, picture)
  }

  const open = notebooks?.find((notebook) => notebook.id === openId)
  if (open) return <Editor notebook={open} onChange={change} onBack={() => show(null)} />

  return (
    <NotebookList
      notebooks={notebooks}
      takeFocus={hasNavigated}
      onOpen={show}
      onChange={change}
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
