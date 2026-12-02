// CLI entry of `pnpm attach:gas <URL or ID>... | --all`: installs or updates SinDrawer in each presentation (run after build:gas).
import path from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { AttacherPresentation } from "./AttacherPresentation"
import { ClientClaspCli } from "./ClientClasp"
import { parseTargetPresentation } from "./ParserTargetPresentation"
import { RegistryProjectsFile } from "./RegistryProjects"

const DIRECTORY_ROOT = fileURLToPath(new URL("../../", import.meta.url))
const USAGE = "Usage: pnpm attach:gas <presentation URL or ID>... [--title <project title>] [--script-id <ID> (one presentation only)]\n       pnpm attach:gas --all (update every presentation installed from this clone)"

async function main(): Promise<void> {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      title: { type: "string", default: "SinDrawer" },
      "script-id": { type: "string" },
      all: { type: "boolean", default: false },
    },
  })
  const registry = new RegistryProjectsFile(path.join(DIRECTORY_ROOT, "AppsScriptProjects.json"))

  const presentationIds = positionals.map((target) => {
    const id = parseTargetPresentation(target)
    if (id === null) {
      throw new Error(`Not a Google Slides URL or presentation ID: ${target}\n${USAGE}`)
    }
    return id
  })
  if (values.all) {
    presentationIds.push(...(await registry.listPresentationIds()))
  }
  if (presentationIds.length === 0) {
    throw new Error(USAGE)
  }
  const scriptIdExisting = values["script-id"] ?? null
  if (scriptIdExisting !== null && presentationIds.length > 1) {
    throw new Error(`--script-id works with one presentation only.\n${USAGE}`)
  }

  const attacher = new AttacherPresentation(new ClientClaspCli(path.join(DIRECTORY_ROOT, "node_modules/@google/clasp/build/src/index.js"), path.join(DIRECTORY_ROOT, "distGas")), registry, values.title)

  // one at a time so clasp output and any sign-in prompt stay readable
  for (const presentationId of presentationIds) {
    const result = await attacher.attach(presentationId, scriptIdExisting)
    console.log(`${result.isCreated ? "Installed" : "Updated"} SinDrawer in https://docs.google.com/presentation/d/${presentationId}/edit (script ${result.scriptId}).`)
  }
  console.log(`Reload the presentation, then choose Extensions → ${values.title} → Open SinDrawer.`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
