// Installs or updates SinDrawer in one presentation: reuse or create its bound project, then push the build.
import type { ClientClasp } from "./ClientClasp"
import type { RegistryProjects } from "./RegistryProjects"

/** Result of attaching to one presentation. */
export interface ResultAttach {
  presentationId: string
  scriptId: string
  /** True when a new bound project was created; false when an existing one was updated. */
  isCreated: boolean
}

/** Orchestrates the attach flow over injected clasp and registry access. */
export class AttacherPresentation {
  /**
   * @param clasp - clasp operations.
   * @param registry - Known bound projects.
   * @param titleProject - Title of newly created projects (the submenu name under Extensions).
   */
  constructor(
    private readonly clasp: ClientClasp,
    private readonly registry: RegistryProjects,
    private readonly titleProject: string,
  ) {}

  /**
   * Pushes SinDrawer into the presentation's bound project, creating the project only when none is known.
   *
   * @param presentationId - Target presentation ID.
   * @param scriptIdExisting - Bound project created elsewhere (e.g. by copying a template); null to look it up.
   */
  async attach(presentationId: string, scriptIdExisting: string | null): Promise<ResultAttach> {
    let scriptId = scriptIdExisting ?? (await this.registry.find(presentationId))
    const isCreated = scriptId === undefined
    if (scriptId === undefined) {
      scriptId = await this.clasp.createProjectBound(presentationId, this.titleProject)
    }

    // record before pushing so a failed push is retried on the same project instead of creating another
    await this.registry.save(presentationId, scriptId)
    await this.clasp.pushFiles(scriptId)
    return { presentationId, scriptId, isCreated }
  }
}
