import { chakra, Flex, Input } from "@chakra-ui/react"
import type { ReactNode } from "react"
import { MAX_COVER_BOX_LENGTH } from "../notebook/limits"
import type { CoverSettings } from "../notebook/types"

type Props = {
  cover: CoverSettings
  onChange: (cover: CoverSettings) => void
  /** With no picture there is nothing to move; the sliders point to this button. */
  chooseId: string
  hasPicture: boolean
}

const BOXES = [
  ["name", "Name on the cover"],
  ["date", "Date on the cover"],
] as const

const SLIDERS = [
  ["x", "Left and right", -1, 1],
  ["y", "Up and down", -1, 1],
  ["zoom", "Zoom", 1, 2.5],
] as const

/** The words on the cover, and where the picture sits. */
export function CoverFields({ cover, onChange, chooseId, hasPicture }: Props) {
  return (
    <Flex gap="24px">
      <Column>
        {BOXES.map(([key, label]) => (
          <Label key={key} text={label}>
            <Input
              display="block"
              marginTop="4px"
              fontSize="14px"
              fontWeight="normal"
              background="white"
              borderColor="#d4d4d8"
              borderRadius="6px"
              value={cover[key]}
              maxLength={MAX_COVER_BOX_LENGTH}
              onChange={(event) => onChange({ ...cover, [key]: event.target.value })}
            />
          </Label>
        ))}
      </Column>
      <Column>
        {SLIDERS.map(([key, label, min, max]) => (
          <Label key={key} text={label}>
            <chakra.input
              type="range"
              display="block"
              width="100%"
              marginTop="4px"
              accentColor="#18181b"
              _disabled={{ opacity: 0.4 }}
              min={min}
              max={max}
              step={0.01}
              value={cover[key]}
              disabled={!hasPicture}
              aria-describedby={hasPicture ? undefined : chooseId}
              onChange={(event) => onChange({ ...cover, [key]: Number(event.target.value) })}
            />
          </Label>
        ))}
      </Column>
    </Flex>
  )
}

function Column({ children }: { children: ReactNode }) {
  return (
    <chakra.div flex="1" minWidth="0">
      {children}
    </chakra.div>
  )
}

/** A label around its control, which names it. */
function Label({ text, children }: { text: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is in `children`
    <chakra.label display="block" fontSize="12px" fontWeight="bold" margin="10px 0 4px">
      {text}
      {children}
    </chakra.label>
  )
}
