// Bridge for the Apps Script sidebar: renders PNGs in the browser and lets the server set them as backgrounds.
import { computeSizeOutput } from "../../Core/Renderer"
import { groupSlideIdsBySeed } from "../../Shared/GroupingSeed"
import type { ContextSlide, RequestApply, Response, ResultApply } from "../../Shared/Messages"
import type { BridgeExtension } from "../../Popup/Services/BridgeExtension"
import type { RendererImage } from "../../Slides/ApplierBackground"
import type { CallerServer } from "./CallerServer"
import { encodeBlobToBase64 } from "./EncoderBase64"

// the sidebar stays open while the user switches slides in the editor
const INTERVAL_POLL_CONTEXT_MS = 3000

/** Bridge that reaches the bound presentation through google.script.run. */
export class BridgeAppsScript implements BridgeExtension {
  readonly isAvailable = true
  readonly intervalPollContextMs = INTERVAL_POLL_CONTEXT_MS

  /**
   * @param callServer - Calls Apps Script server functions.
   * @param renderer - PNG renderer; Apps Script itself has no canvas.
   */
  constructor(
    private readonly callServer: CallerServer,
    private readonly renderer: RendererImage,
  ) {}

  /** Reads the selected slide; the add-on is already authorized when the sidebar is open. */
  fetchContextSlide(): Promise<Response<ContextSlide>> {
    return this.wrap(() => this.callServer("getContextSlide"))
  }

  /**
   * Renders one image per distinct seed and sends each to the server, one at a time.
   *
   * @param request - What to apply and where.
   */
  applyBackground(request: RequestApply): Promise<Response<ResultApply>> {
    return this.wrap(async () => {
      const targets = await this.callServer("listSlidesTarget", request.scope)
      const size = computeSizeOutput(request.settings.widthOutput, targets.ratioAspect)
      const slideIdsBySeed = groupSlideIdsBySeed(targets.slides, request.textSeedOverride)

      let countApplied = 0
      for (const [seed, slideIds] of slideIdsBySeed) {
        const png = await this.renderer.renderPng(request.settings, seed, size)
        countApplied += await this.callServer(
          "setBackgroundImage",
          slideIds,
          await encodeBlobToBase64(png),
        )
      }
      return { countApplied }
    })
  }

  private async wrap<T>(task: () => Promise<T>): Promise<Response<T>> {
    try {
      return { ok: true, value: await task() }
    } catch (error) {
      return {
        ok: false,
        error: {
          code: "appsScript",
          detail: error instanceof Error ? error.message : String(error),
        },
      }
    }
  }
}
