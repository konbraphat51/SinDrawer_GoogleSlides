// Minimal fakes of SlidesApp objects for testing the Apps Script server modules without Google.
import { vi } from "vitest"

/** Specification of a fake slide. */
export interface SpecSlide {
  objectId: string
  /** Title placeholder text; undefined creates a slide without a title placeholder. */
  title?: string
  placeholderType?: "TITLE" | "CENTERED_TITLE"
}

/** Creates a fake slide whose background records setPictureFill calls. */
export function createSlideFake(spec: SpecSlide) {
  const background = { setPictureFill: vi.fn() }
  const shapes = [
    { getPlaceholderType: () => "BODY", getText: () => ({ asString: () => "body text" }) },
  ]
  if (spec.title !== undefined) {
    shapes.push({
      getPlaceholderType: () => spec.placeholderType ?? "TITLE",
      getText: () => ({ asString: () => spec.title ?? "" }),
    })
  }
  return {
    getObjectId: () => spec.objectId,
    getShapes: () => shapes,
    getBackground: () => background,
    background,
  }
}

/** Fake slide type. */
export type SlideFake = ReturnType<typeof createSlideFake>

/**
 * Creates a fake presentation.
 *
 * @param specs - Slides in order.
 * @param slideIdSelected - ID of the slide selected in the editor, or null for no selection.
 */
export function createPresentationFake(specs: SpecSlide[], slideIdSelected: string | null) {
  const slides = specs.map(createSlideFake)
  const slideSelected = slides.find((slide) => slide.getObjectId() === slideIdSelected)
  const presentation = {
    getId: () => "pres",
    getPageWidth: () => 720,
    getPageHeight: () => 405,
    getSlides: () => slides,
    getSlideById: (id: string) => slides.find((slide) => slide.getObjectId() === id) ?? null,
    getSelection: () => ({
      getCurrentPage: () =>
        slideSelected === undefined
          ? null
          : { getPageType: () => "SLIDE", asSlide: () => slideSelected },
    }),
  }
  return { presentation: presentation as unknown as GoogleAppsScript.Slides.Presentation, slides }
}
