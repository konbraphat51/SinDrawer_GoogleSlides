// Verifies that presentation IDs are read from editor URLs and bare IDs.
import { describe, expect, it } from "vitest"
import { parseTargetPresentation } from "../../Scripts/AttachAppsScript/ParserTargetPresentation"

const ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz_0123456789-ab"

describe("parseTargetPresentation", () => {
  it.each([
    [`https://docs.google.com/presentation/d/${ID}/edit#slide=id.p`, ID],
    [`https://docs.google.com/presentation/u/1/d/${ID}/edit`, ID],
    [`  ${ID}  `, ID],
    ["https://docs.google.com/document/d/abc/edit", null],
    ["short", null],
  ])("parses %s", (target, expected) => {
    expect(parseTargetPresentation(target)).toBe(expected)
  })
})
