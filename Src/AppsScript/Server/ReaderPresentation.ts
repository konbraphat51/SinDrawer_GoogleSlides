// Reads slide titles, the selected slide, and the page size from a presentation through SlidesApp objects.
import type { SlideSeedable } from "../../Shared/GroupingSeed"
import type { ContextSlide, ScopeApply } from "../../Shared/Messages"
import type { TargetsApply } from "../Shared/ContractServer"

type Presentation = GoogleAppsScript.Slides.Presentation
type Slide = GoogleAppsScript.Slides.Slide

// compared by name so the code does not need the SlidesApp enum at load time
const TYPES_PLACEHOLDER_TITLE = new Set(["TITLE", "CENTERED_TITLE"])

/**
 * Returns the text of the first title placeholder on the slide, like the extension does.
 *
 * @param slide - Slide to read.
 * @returns Title text with surrounding whitespace removed, or an empty string.
 */
export function extractTitleSlide(slide: Slide): string {
  for (const shape of slide.getShapes()) {
    if (TYPES_PLACEHOLDER_TITLE.has(String(shape.getPlaceholderType()))) {
      return shape.getText().asString().trim()
    }
  }
  return ""
}

/**
 * Finds the slide selected in the editor, falling back to the first slide.
 *
 * @param presentation - Active presentation.
 */
export function findSlideCurrent(presentation: Presentation): Slide {
  const page = presentation.getSelection()?.getCurrentPage() ?? null
  if (page !== null && String(page.getPageType()) === "SLIDE") {
    return page.asSlide()
  }

  const slide = presentation.getSlides()[0]
  if (slide === undefined) {
    throw new Error("The presentation has no slides.")
  }
  return slide
}

/**
 * Computes page width / height.
 *
 * @param presentation - Active presentation.
 */
export function computeRatioAspect(presentation: Presentation): number {
  return presentation.getPageWidth() / presentation.getPageHeight()
}

/**
 * Builds the context shown in the sidebar.
 *
 * @param presentation - Active presentation.
 */
export function buildContextSlide(presentation: Presentation): ContextSlide {
  const slide = findSlideCurrent(presentation)
  return {
    presentationId: presentation.getId(),
    slideIdCurrent: slide.getObjectId(),
    titleCurrent: extractTitleSlide(slide),
    ratioAspect: computeRatioAspect(presentation),
    countSlide: presentation.getSlides().length,
  }
}

/**
 * Lists the target slides of an application with their titles.
 *
 * @param presentation - Active presentation.
 * @param scope - The selected slide or every slide.
 */
export function listSlidesTarget(presentation: Presentation, scope: ScopeApply): TargetsApply {
  const slides = scope === "all" ? presentation.getSlides() : [findSlideCurrent(presentation)]
  return {
    slides: slides.map((slide): SlideSeedable => ({
      objectId: slide.getObjectId(),
      title: extractTitleSlide(slide),
    })),
    ratioAspect: computeRatioAspect(presentation),
  }
}
