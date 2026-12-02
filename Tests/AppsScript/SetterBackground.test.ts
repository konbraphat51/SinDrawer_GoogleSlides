// Verifies input validation and background assignment of the Apps Script server.
import { describe, expect, it } from "vitest"
import {
  setBackgroundImage,
  validateArgumentsBackground,
} from "../../Src/AppsScript/Server/SetterBackground"
import { createPresentationFake } from "./FakeSlidesApp"

const IMAGE = {} as GoogleAppsScript.Base.BlobSource

describe("validateArgumentsBackground", () => {
  it("accepts slide IDs and base64 data", () => {
    expect(validateArgumentsBackground(["s1"], "iVBORw0KGgo=")).toEqual({
      slideIds: ["s1"],
      pngBase64: "iVBORw0KGgo=",
    })
  })

  it.each([
    [[], "AAAA"],
    ["s1", "AAAA"],
    [[1], "AAAA"],
    [["s1"], ""],
    [["s1"], "data:image/png;base64,AAAA"],
    [["s1"], 42],
  ])("rejects %j with %j", (slideIds, pngBase64) => {
    expect(() => validateArgumentsBackground(slideIds, pngBase64)).toThrow()
  })
})

describe("setBackgroundImage", () => {
  it("sets the image on every listed slide", () => {
    const { presentation, slides } = createPresentationFake(
      [{ objectId: "s1" }, { objectId: "s2" }, { objectId: "s3" }],
      null,
    )

    expect(setBackgroundImage(presentation, ["s1", "s3"], IMAGE)).toBe(2)
    expect(slides[0]?.background.setPictureFill).toHaveBeenCalledWith(IMAGE)
    expect(slides[1]?.background.setPictureFill).not.toHaveBeenCalled()
    expect(slides[2]?.background.setPictureFill).toHaveBeenCalledWith(IMAGE)
  })

  it("changes nothing when a slide has been deleted", () => {
    const { presentation, slides } = createPresentationFake([{ objectId: "s1" }], null)

    expect(() => setBackgroundImage(presentation, ["s1", "gone"], IMAGE)).toThrow("gone")
    expect(slides[0]?.background.setPictureFill).not.toHaveBeenCalled()
  })
})
