import { Checkbox, chakra, Flex, Input } from "@chakra-ui/react"
import { type ReactNode, useId } from "react"
import { MAX_COVER_BOX_LENGTH, MAX_COVER_SHIFT, MAX_ZOOM, MIN_ZOOM } from "../notebook/limits"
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
  ["x", "Left and right", -MAX_COVER_SHIFT, MAX_COVER_SHIFT],
  ["y", "Up and down", -MAX_COVER_SHIFT, MAX_COVER_SHIFT],
  ["zoom", "Zoom", MIN_ZOOM, MAX_ZOOM],
] as const

/** The words on the cover, and where the picture sits. */
export function CoverFields({ cover, onChange, chooseId, hasPicture }: Props) {
  /** Why the two boxes are off, for a screen reader. */
  const showId = useId()
  return (
    <Flex gap="24px">
      <Column>
        <Checkbox.Root
          marginTop="10px"
          checked={!cover.hideLabel}
          onCheckedChange={({ checked }) => onChange({ ...cover, hideLabel: checked !== true })}
        >
          <Checkbox.HiddenInput />
          <Checkbox.Control />
          <Checkbox.Label id={showId} fontSize="12px" fontWeight="bold">
            Show name and date box
          </Checkbox.Label>
        </Checkbox.Root>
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
              disabled={cover.hideLabel}
              aria-describedby={cover.hideLabel ? showId : undefined}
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
