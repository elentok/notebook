import { Button, Flex, Text } from "@chakra-ui/react"

type Props = {
  label: string
  atStart: boolean
  atEnd: boolean
  onPrevious: () => void
  onNext: () => void
}

/** The arrows around a preview's place, each off at its end. */
export function Pager({ label, atStart, atEnd, onPrevious, onNext }: Props) {
  return (
    <Flex align="center" gap="8px">
      <Button
        aria-label="Previous"
        variant="outline"
        size="xs"
        background="white"
        disabled={atStart}
        onClick={onPrevious}
      >
        ‹
      </Button>
      <Text fontSize="12px" color="#71717a">
        {label}
      </Text>
      <Button
        aria-label="Next"
        variant="outline"
        size="xs"
        background="white"
        disabled={atEnd}
        onClick={onNext}
      >
        ›
      </Button>
    </Flex>
  )
}
