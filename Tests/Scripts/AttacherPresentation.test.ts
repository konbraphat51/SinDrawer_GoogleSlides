// Verifies the attach flow: reuse known projects, create only when unknown, and record before pushing.
import { describe, expect, it, vi } from "vitest"
import { AttacherPresentation } from "../../Scripts/AttachAppsScript/AttacherPresentation"

function createFixture(known: Record<string, string> = {}, isPushFailing = false) {
  const saved: Record<string, string> = { ...known }
  const registry = {
    find: vi.fn(async (id: string) => saved[id]),
    save: vi.fn(async (id: string, scriptId: string) => {
      saved[id] = scriptId
    }),
    listPresentationIds: vi.fn(async () => Object.keys(saved)),
  }
  const clasp = {
    createProjectBound: vi.fn().mockResolvedValue("script-new"),
    pushFiles: vi.fn(async () => {
      if (isPushFailing) {
        throw new Error("push failed")
      }
    }),
  }
  return { attacher: new AttacherPresentation(clasp, registry, "SinDrawer"), clasp, saved }
}

describe("AttacherPresentation", () => {
  it("creates a bound project for an unknown presentation", async () => {
    const { attacher, clasp, saved } = createFixture()

    expect(await attacher.attach("pres", null)).toEqual({ presentationId: "pres", scriptId: "script-new", isCreated: true })
    expect(clasp.createProjectBound).toHaveBeenCalledWith("pres", "SinDrawer")
    expect(clasp.pushFiles).toHaveBeenCalledWith("script-new")
    expect(saved).toEqual({ pres: "script-new" })
  })

  it("updates the known project without creating another", async () => {
    const { attacher, clasp } = createFixture({ pres: "script-old" })

    expect(await attacher.attach("pres", null)).toMatchObject({ scriptId: "script-old", isCreated: false })
    expect(clasp.createProjectBound).not.toHaveBeenCalled()
    expect(clasp.pushFiles).toHaveBeenCalledWith("script-old")
  })

  it("registers an explicitly given project, e.g. from a template copy", async () => {
    const { attacher, clasp, saved } = createFixture({ pres: "script-old" })

    expect(await attacher.attach("pres", "script-copy")).toMatchObject({ scriptId: "script-copy", isCreated: false })
    expect(clasp.createProjectBound).not.toHaveBeenCalled()
    expect(saved).toEqual({ pres: "script-copy" })
  })

  it("keeps the created project recorded when the push fails", async () => {
    const { attacher, saved } = createFixture({}, true)

    await expect(attacher.attach("pres", null)).rejects.toThrow("push failed")
    expect(saved).toEqual({ pres: "script-new" })
  })
})
