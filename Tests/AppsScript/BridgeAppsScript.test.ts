// Verifies the sidebar bridge: one render and one server call per distinct seed, and error wrapping.
import { describe, expect, it, vi } from "vitest"
import { BridgeAppsScript } from "../../Src/AppsScript/Sidebar/BridgeAppsScript"
import type { CallerServer } from "../../Src/AppsScript/Sidebar/CallerServer"
import { encodeBlobToBase64 } from "../../Src/AppsScript/Sidebar/EncoderBase64"
import { convertTextToSeed } from "../../Src/Core/Seed"
import { SETTINGS_DEFAULT } from "../../Src/Core/Settings"

const TARGETS = {
  slides: [
    { objectId: "s1", title: "Intro" },
    { objectId: "s2", title: "Method" },
    { objectId: "s3", title: "Intro" },
  ],
  ratioAspect: 2,
}

function createFixture(isSetFailing = false) {
  const server = {
    getContextSlide: vi.fn(),
    listSlidesTarget: vi.fn().mockReturnValue(TARGETS),
    setBackgroundImage: vi.fn((slideIds: string[]) => {
      if (isSetFailing) {
        throw new Error("Slides refused")
      }
      return slideIds.length
    }),
  }
  const callServer = (async (name: keyof typeof server, ...args: unknown[]) =>
    (server[name] as (...values: unknown[]) => unknown)(...args)) as CallerServer
  const renderer = {
    renderPng: vi.fn(async (_settings: unknown, seed: number) => new Blob([`png${seed}`])),
  }
  return { bridge: new BridgeAppsScript(callServer, renderer), server, renderer }
}

describe("BridgeAppsScript", () => {
  it("renders once per seed and sends each image with its slides", async () => {
    const { bridge, server, renderer } = createFixture()

    const response = await bridge.applyBackground({
      settings: SETTINGS_DEFAULT,
      scope: "all",
      textSeedOverride: null,
    })

    expect(response).toEqual({ ok: true, value: { countApplied: 3 } })
    expect(server.listSlidesTarget).toHaveBeenCalledWith("all")
    expect(renderer.renderPng).toHaveBeenCalledTimes(2)
    expect(renderer.renderPng).toHaveBeenCalledWith(SETTINGS_DEFAULT, convertTextToSeed("Intro"), {
      width: 1920,
      height: 960,
    })
    expect(server.setBackgroundImage).toHaveBeenCalledWith(
      ["s1", "s3"],
      btoa(`png${convertTextToSeed("Intro")}`),
    )
    expect(server.setBackgroundImage).toHaveBeenCalledWith(
      ["s2"],
      btoa(`png${convertTextToSeed("Method")}`),
    )
  })

  it("reports server failures as appsScript errors", async () => {
    const { bridge } = createFixture(true)

    const response = await bridge.applyBackground({
      settings: SETTINGS_DEFAULT,
      scope: "current",
      textSeedOverride: "x",
    })

    expect(response).toEqual({ ok: false, error: { code: "appsScript", detail: "Slides refused" } })
  })
})

describe("encodeBlobToBase64", () => {
  it("round-trips data larger than one chunk", async () => {
    const bytes = Uint8Array.from({ length: 70000 }, (_, i) => i % 256)
    const encoded = await encodeBlobToBase64(new Blob([bytes]))

    expect(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0))).toEqual(bytes)
  })
})
