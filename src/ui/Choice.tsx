import { Box, SegmentGroup, Text } from "@chakra-ui/react"
import { useId } from "react"
import { SIZES } from "../notebook/sizes"

export const SIZE_ITEMS = Object.entries(SIZES).map(([value, { label }]) => ({ value, label }))

export const DAY_ITEMS = [
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday" },
]

/** A labelled segmented control. `inline` puts the label before it, for a bar. */
export function Choice<T extends string>(props: {
  label: string
  items: { value: string; label: string }[]
  value: T
  onChange: (value: T) => void
  inline?: boolean
}) {
  const labelId = useId()
  return (
    <Box {...(props.inline && { display: "flex", alignItems: "center", gap: "9px" })}>
      <Text
        id={labelId}
        whiteSpace="nowrap"
        {...(props.inline
          ? { fontSize: "12px", color: "#71717a" }
          : { textStyle: "sm", fontWeight: "medium", marginBottom: "1" })}
      >
        {props.label}
      </Text>
      <SegmentGroup.Root
        aria-labelledby={labelId}
        value={props.value}
        onValueChange={(details) => props.onChange(details.value as T)}
        background="white"
        borderWidth="1px"
        borderColor="#d4d4d8"
        borderRadius="6px"
        padding="0"
        overflow="hidden"
        css={{
          "--segment-indicator-bg": "#18181b",
          "--segment-indicator-shadow": "none",
          "--segment-radius": "0",
          "& [data-part=item]": { padding: "6px 12px", height: "auto", whiteSpace: "nowrap" },
          "& [data-state=checked]": { color: "white" },
        }}
      >
        <SegmentGroup.Indicator />
        <SegmentGroup.Items items={props.items} />
      </SegmentGroup.Root>
    </Box>
  )
}
