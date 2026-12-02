// Verifies that slides are grouped by seed, honoring the seed text override.
import { describe, expect, it } from "vitest"
import { convertTextToSeed } from "../../Src/Core/Seed"
import { groupSlideIdsBySeed } from "../../Src/Shared/GroupingSeed"

const SLIDES = [
  { objectId: "s1", title: "Intro" },
  { objectId: "s2", title: "Method" },
  { objectId: "s3", title: "Intro" },
]

describe("groupSlideIdsBySeed", () => {
  it("shares one seed between slides with the same title", () => {
    const groups = groupSlideIdsBySeed(SLIDES, null)

    expect([...groups]).toEqual([
      [convertTextToSeed("Intro"), ["s1", "s3"]],
      [convertTextToSeed("Method"), ["s2"]],
    ])
  })

  it("uses the override text for every slide", () => {
    const groups = groupSlideIdsBySeed(SLIDES, "Fixed")

    expect([...groups]).toEqual([[convertTextToSeed("Fixed"), ["s1", "s2", "s3"]]])
  })
})
