import { Box } from "@chakra-ui/react"
import type { ReactNode } from "react"

const TONES = {
  warn: { background: "#fef9c3", border: "#eab308" },
  error: { background: "#fee2e2", border: "#ef4444" },
  info: { background: "#dbeafe", border: "#60a5fa" },
}

type Props = {
  tone: keyof typeof TONES
  role: "alert" | "note"
  id?: string
  "data-mock-part"?: string
  children: ReactNode
}

/** A full-width message under the top bar. */
export function AlertBar({ tone, role, id, "data-mock-part": part, children }: Props) {
  const { background, border } = TONES[tone]
  return (
    <Box
      id={id}
      data-mock-part={part}
      role={role}
      background={background}
      borderBottom={`1px solid ${border}`}
      padding="10px 16px"
      fontSize="14px"
    >
      {children}
    </Box>
  )
}
