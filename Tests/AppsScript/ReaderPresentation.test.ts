// Verifies title extraction, selection handling, and target listing of the Apps Script server.
import { describe, expect, it } from "vitest"
import { buildContextSlide, listSlidesTarget } from "../../Src/AppsScript/Server/ReaderPresentation"
import { createPresentationFake } from "./FakeSlidesApp"

const SPECS = [
  { objectId: "s1", title: "  Intro\n" },
  { objectId: "s2", title: "Method", placeholderType: "CENTERED_TITLE" as const },
  { objectId: "s3" },
]

describe("ReaderPresentation", () => {
  it("builds the context from the selected slide", () => {
    const { presentation } = createPresentationFake(SPECS, "s2")

    expect(buildContextSlide(presentation)).toEqual({
      presentationId: "pres",
      slideIdCurrent: "s2",
      titleCurrent: "Method",
      ratioAspect: 16 / 9,
      countSlide: 3,
    })
  })

  it("falls back to the first slide without a selection", () => {
    const { presentation } = createPresentationFake(SPECS, null)

    expect(buildContextSlide(presentation).titleCurrent).toBe("Intro")
  })

  it("rejects an empty presentation", () => {
    const { presentation } = createPresentationFake([], null)

    expect(() => buildContextSlide(presentation)).toThrow("no slides")
  })

  it("lists every slide with its title for the all scope", () => {
    const { presentation } = createPresentationFake(SPECS, "s2")

    expect(listSlidesTarget(presentation, "all")).toEqual({
      slides: [
        { objectId: "s1", title: "Intro" },
        { objectId: "s2", title: "Method" },
        { objectId: "s3", title: "" },
      ],
      ratioAspect: 16 / 9,
    })
  })

  it("lists only the selected slide for the current scope", () => {
    const { presentation } = createPresentationFake(SPECS, "s3")

    expect(listSlidesTarget(presentation, "current").slides).toEqual([
      { objectId: "s3", title: "" },
    ])
  })
})
