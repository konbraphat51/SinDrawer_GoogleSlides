// Runs the locally installed clasp CLI to create bound script projects and push the built files.
import { spawn } from "node:child_process"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

/** clasp operations the attach flow needs. */
export interface ClientClasp {
  /**
   * Creates an Apps Script project bound to the presentation and returns its script ID.
   *
   * @param presentationId - Drive ID of the presentation.
   * @param title - Project title, shown as the submenu under Extensions.
   */
  createProjectBound(presentationId: string, title: string): Promise<string>
  /**
   * Uploads the built files to the project, replacing its files and manifest.
   *
   * @param scriptId - Target script ID.
   */
  pushFiles(scriptId: string): Promise<void>
}

/** ClientClasp that spawns clasp with the current Node executable, so it works the same on Windows and Unix. */
export class ClientClaspCli implements ClientClasp {
  /**
   * @param pathClaspCli - Path to clasp's JavaScript entry (build/src/index.js).
   * @param directoryBuild - Absolute path of distGas/.
   */
  constructor(
    private readonly pathClaspCli: string,
    private readonly directoryBuild: string,
  ) {}

  async createProjectBound(presentationId: string, title: string): Promise<string> {
    // clasp pulls the new project's default files, so create it away from distGas/
    const directoryWork = await mkdtemp(path.join(tmpdir(), "sindrawer-clasp-"))
    try {
      await this.run(["create-script", "--parentId", presentationId, "--title", title, "--rootDir", "."], directoryWork)
      const config = JSON.parse(await readFile(path.join(directoryWork, ".clasp.json"), "utf-8")) as { scriptId?: unknown }
      if (typeof config.scriptId !== "string") {
        throw new Error("clasp did not report the new script ID.")
      }
      return config.scriptId
    } finally {
      await rm(directoryWork, { recursive: true, force: true })
    }
  }

  async pushFiles(scriptId: string): Promise<void> {
    // the project file lives inside distGas/ because clasp refuses content outside the project root
    const pathProject = path.join(this.directoryBuild, ".clasp.json")
    await writeFile(pathProject, `${JSON.stringify({ scriptId, rootDir: "." }, null, 2)}\n`)
    await this.run(["push", "--force", "-P", pathProject], this.directoryBuild)
  }

  private run(args: readonly string[], cwd: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [this.pathClaspCli, ...args], { cwd, stdio: "inherit" })
      child.on("error", reject)
      child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`clasp ${args[0]} exited with code ${code}.`))))
    })
  }
}
