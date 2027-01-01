import { Box, Heading, Text } from "@chakra-ui/react"

/** For the previews of a notebook's pages, when it has none. */
export function NoPages() {
  return (
    <EmptyPreview title="No pages yet" text="Add lined pages, weeks or a habit page on the left." />
  )
}

/** Stands where a preview would, when there is nothing to draw. */
export function EmptyPreview({ title, text }: { title: string; text: string }) {
  return (
    <Box data-mock-part="message" margin="auto" textAlign="center" color="fg.muted">
      <Heading as="h2" size="md" marginBottom="8px">
        {title}
      </Heading>
      <Text>{text}</Text>
    </Box>
  )
}
