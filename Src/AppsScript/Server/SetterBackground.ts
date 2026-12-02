// Sets a rendered PNG as the background of slides, validating the untrusted sidebar input first.
type Presentation = GoogleAppsScript.Slides.Presentation
type BlobSource = GoogleAppsScript.Base.BlobSource

// Slides rejects images of 50 MB or more; base64 inflates data by 4/3
const LENGTH_BASE64_MAX = Math.floor(((50 * 1024 * 1024) / 3) * 4)
const PATTERN_BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

/**
 * Checks the arguments received from the sidebar and returns them typed.
 *
 * @param slideIds - Expected to be a non-empty array of strings.
 * @param pngBase64 - Expected to be a base64 string within the Slides size limit.
 */
export function validateArgumentsBackground(
  slideIds: unknown,
  pngBase64: unknown,
): { slideIds: string[]; pngBase64: string } {
  if (
    !Array.isArray(slideIds) ||
    slideIds.length === 0 ||
    !slideIds.every((id) => typeof id === "string")
  ) {
    throw new Error("slideIds must be a non-empty array of strings.")
  }
  if (
    typeof pngBase64 !== "string" ||
    pngBase64.length > LENGTH_BASE64_MAX ||
    !PATTERN_BASE64.test(pngBase64)
  ) {
    throw new Error("pngBase64 must be base64 data under 50 MB.")
  }
  return { slideIds: slideIds as string[], pngBase64 }
}

/**
 * Sets the image as the background of every listed slide.
 *
 * @param presentation - Active presentation.
 * @param slideIds - Object IDs of the target slides.
 * @param image - PNG image.
 * @returns Number of slides updated.
 */
export function setBackgroundImage(
  presentation: Presentation,
  slideIds: readonly string[],
  image: BlobSource,
): number {
  // resolve every slide first so a stale ID changes nothing
  const slides = slideIds.map((slideId) => {
    const slide = presentation.getSlideById(slideId)
    if (slide === null) {
      throw new Error(`Slide ${slideId} no longer exists.`)
    }
    return slide
  })

  for (const slide of slides) {
    slide.getBackground().setPictureFill(image)
  }
  return slides.length
}
