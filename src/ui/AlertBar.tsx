import { Box } from "@chakra-ui/react"
import type { ReactNode } from "react"

const TONES = { warn: "yellow", error: "red", info: "blue" }

type Props = {
  tone: keyof typeof TONES
  role: "alert" | "note"
  id?: string
  "data-mock-part"?: string
  children: ReactNode
}

/** A full-width message under the top bar. */
export function AlertBar({ tone, role, id, "data-mock-part": part, children }: Props) {
  return (
    <Box
      id={id}
      data-mock-part={part}
      role={role}
      colorPalette={TONES[tone]}
      background="colorPalette.subtle"
      borderBottomWidth="1px"
      borderColor="colorPalette.emphasized"
      padding="10px 16px"
      fontSize="14px"
    >
      {children}
    </Box>
  )
}
