import { Button } from "@chakra-ui/react"
import { useRef } from "react"

/** "Load from file…", which opens the browser's file picker. */
export function LoadButton({ onPick }: { onPick: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <Button variant="outline" data-mock-part="load-button" onClick={() => input.current?.click()}>
        Load from file…
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Or the same file could not be picked again.
          event.target.value = ""
          if (file) onPick(file)
        }}
      />
    </>
  )
}
