import { backupFileName, writeBackup } from "../backup/backup"
import type { Notebook } from "../notebook/types"
import { pictureOf } from "../storage/db"

/** Downloads the notebook as the tab has it, with the changes that are not saved. */
export async function saveToFile(notebook: Notebook) {
  const file = await writeBackup(notebook, pictureOf(notebook.id))
  const link = document.createElement("a")
  link.href = URL.createObjectURL(file)
  link.download = backupFileName(notebook.name)
  link.click()
  // After the click has started the download.
  setTimeout(() => URL.revokeObjectURL(link.href))
}
