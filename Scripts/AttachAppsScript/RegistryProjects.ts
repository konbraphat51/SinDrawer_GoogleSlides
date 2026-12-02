// Remembers which Apps Script project is bound to each presentation, so re-attaching updates instead of duplicating.
import { readFile, writeFile } from "node:fs/promises"

/** Lookup and update of presentation ID → bound script ID. */
export interface RegistryProjects {
  /**
   * Returns the script ID bound to the presentation, or undefined if unknown.
   *
   * @param presentationId - Presentation ID.
   */
  find(presentationId: string): Promise<string | undefined>
  /**
   * Records the script ID bound to the presentation.
   *
   * @param presentationId - Presentation ID.
   * @param scriptId - Bound script ID.
   */
  save(presentationId: string, scriptId: string): Promise<void>
  /** Returns the IDs of every recorded presentation. */
  listPresentationIds(): Promise<string[]>
}

/** Registry stored as a JSON object in a local, git-ignored file. */
export class RegistryProjectsFile implements RegistryProjects {
  /**
   * @param pathFile - JSON file path; created on first save.
   */
  constructor(private readonly pathFile: string) {}

  async find(presentationId: string): Promise<string | undefined> {
    return (await this.readAll())[presentationId]
  }

  async save(presentationId: string, scriptId: string): Promise<void> {
    const entries = await this.readAll()
    entries[presentationId] = scriptId
    await writeFile(this.pathFile, `${JSON.stringify(entries, null, 2)}\n`)
  }

  async listPresentationIds(): Promise<string[]> {
    return Object.keys(await this.readAll())
  }

  private async readAll(): Promise<Record<string, string>> {
    let text: string
    try {
      text = await readFile(this.pathFile, "utf-8")
    } catch {
      return {}
    }

    const parsed: unknown = JSON.parse(text)
    const entries: Record<string, string> = {}
    if (typeof parsed === "object" && parsed !== null) {
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") {
          entries[key] = value
        }
      }
    }
    return entries
  }
}
