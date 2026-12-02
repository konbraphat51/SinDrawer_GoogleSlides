// Verifies that the registry file is created, updated, and tolerant of missing files.
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { RegistryProjectsFile } from "../../Scripts/AttachAppsScript/RegistryProjects"

const directories: string[] = []

async function createRegistry() {
  const directory = await mkdtemp(path.join(tmpdir(), "registry-"))
  directories.push(directory)
  const pathFile = path.join(directory, "AppsScriptProjects.json")
  return { registry: new RegistryProjectsFile(pathFile), pathFile }
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

describe("RegistryProjectsFile", () => {
  it("returns undefined before anything is saved", async () => {
    const { registry } = await createRegistry()

    expect(await registry.find("pres")).toBeUndefined()
  })

  it("saves and finds entries, keeping others", async () => {
    const { registry, pathFile } = await createRegistry()

    await registry.save("a", "script-a")
    await registry.save("b", "script-b")
    await registry.save("a", "script-a2")

    expect(await registry.find("a")).toBe("script-a2")
    expect(JSON.parse(await readFile(pathFile, "utf-8"))).toEqual({ a: "script-a2", b: "script-b" })
    expect(await registry.listPresentationIds()).toEqual(["a", "b"])
  })
})
