import { Flex, Heading } from "@chakra-ui/react"
import { type ReactNode, useEffect, useRef } from "react"

export function TopBar({ gap = "12px", children }: { gap?: string; children: ReactNode }) {
  return (
    <Flex
      align="center"
      gap={gap}
      padding="10px 16px"
      minHeight="57px"
      borderBottomWidth="1px"
      borderColor="#e4e4e7"
    >
      {children}
    </Flex>
  )
}

/** `takeFocus` is set after a screen change, not on first load. */
export function ScreenHeading({ takeFocus, children }: { takeFocus: boolean; children: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (takeFocus) ref.current?.focus()
  }, [takeFocus])
  return (
    <Heading as="h1" ref={ref} tabIndex={-1} fontSize="18px" minWidth="0" truncate>
      {children}
    </Heading>
  )
}
