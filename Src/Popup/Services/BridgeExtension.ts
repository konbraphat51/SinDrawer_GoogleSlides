// UI-side access to the host (service worker or Apps Script), with a standalone fallback for debugging.
import type {
  ContextSlide,
  MapResponse,
  Message,
  RequestApply,
  Response,
  ResultApply,
} from "../../Shared/Messages"

/** Operations the UI delegates to its host. */
export interface BridgeExtension {
  /** False when running as a plain web page, where only preview and export work. */
  readonly isAvailable: boolean
  /** Interval for re-reading the slide context, or null when the UI is reopened per use. */
  readonly intervalPollContextMs: number | null
  /**
   * Reads the presentation open in the active tab.
   *
   * @param isInteractive - Allow the Google sign-in prompt.
   */
  fetchContextSlide(isInteractive: boolean): Promise<Response<ContextSlide>>
  /**
   * Applies the background to slides of the active presentation.
   *
   * @param request - What to apply and where.
   */
  applyBackground(request: RequestApply): Promise<Response<ResultApply>>
}

/** Bridge that talks to the service worker via chrome.runtime messaging. */
export class BridgeChrome implements BridgeExtension {
  readonly isAvailable = true
  // the popup closes whenever the user goes back to the editor
  readonly intervalPollContextMs = null

  fetchContextSlide(isInteractive: boolean): Promise<Response<ContextSlide>> {
    return this.send({ type: "fetchContextSlide", isInteractive })
  }

  applyBackground(request: RequestApply): Promise<Response<ResultApply>> {
    return this.send({ type: "applyBackground", request })
  }

  private async send<T extends Message>(message: T): Promise<Response<MapResponse[T["type"]]>> {
    try {
      return (await chrome.runtime.sendMessage(message)) as Response<MapResponse[T["type"]]>
    } catch (error) {
      return {
        ok: false,
        error: { code: "unknown", detail: error instanceof Error ? error.message : String(error) },
      }
    }
  }
}

/** Bridge used when the popup page is opened directly in a browser (e.g. the Vite dev server). */
export class BridgeStandalone implements BridgeExtension {
  readonly isAvailable = false
  readonly intervalPollContextMs = null

  async fetchContextSlide(): Promise<Response<ContextSlide>> {
    return { ok: false, error: { code: "notSlides", detail: "Standalone mode" } }
  }

  async applyBackground(): Promise<Response<ResultApply>> {
    return { ok: false, error: { code: "notSlides", detail: "Standalone mode" } }
  }
}

/** Picks the bridge matching the current runtime. */
export function createBridge(): BridgeExtension {
  const isExtension = typeof chrome !== "undefined" && chrome.runtime?.id !== undefined
  return isExtension ? new BridgeChrome() : new BridgeStandalone()
}
