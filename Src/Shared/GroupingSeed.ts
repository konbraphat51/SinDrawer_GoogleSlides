// Groups target slides by the seed their background is drawn from, so each distinct image is rendered once.
import { convertTextToSeed } from "../Core/Seed"

/** Slide reduced to what seeding needs. */
export interface SlideSeedable {
  objectId: string
  /** Title text of the slide; empty if it has none. */
  title: string
}

/**
 * Maps each distinct seed to the IDs of the slides that use it, in slide order.
 *
 * @param slides - Target slides.
 * @param textSeedOverride - Seed text for every slide; null uses each slide's own title.
 */
export function groupSlideIdsBySeed(
  slides: readonly SlideSeedable[],
  textSeedOverride: string | null,
): Map<number, string[]> {
  const slideIdsBySeed = new Map<number, string[]>()
  for (const slide of slides) {
    const seed = convertTextToSeed(textSeedOverride ?? slide.title)
    const slideIds = slideIdsBySeed.get(seed)
    if (slideIds === undefined) {
      slideIdsBySeed.set(seed, [slide.objectId])
    } else {
      slideIds.push(slide.objectId)
    }
  }
  return slideIdsBySeed
}
