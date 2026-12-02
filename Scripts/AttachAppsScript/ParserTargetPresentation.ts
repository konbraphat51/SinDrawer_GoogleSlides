// Turns a Google Slides URL or a bare presentation ID typed on the command line into a presentation ID.
import { parseUrlSlides } from "../../Src/Slides/UrlSlides"

// Drive file IDs are long runs of URL-safe characters
const PATTERN_ID_PRESENTATION = /^[\w-]{20,}$/

/**
 * Extracts the presentation ID.
 *
 * @param target - Editor URL (docs.google.com/presentation/d/ID/...) or the ID itself.
 * @returns The presentation ID, or null if the text is neither.
 */
export function parseTargetPresentation(target: string): string | null {
  const text = target.trim()
  if (PATTERN_ID_PRESENTATION.test(text)) {
    return text
  }
  return parseUrlSlides(text)?.presentationId ?? null
}
