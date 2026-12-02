// Contract of the Apps Script server functions the sidebar calls through google.script.run.
import type { SlideSeedable } from "../../Shared/GroupingSeed"
import type { ContextSlide, ScopeApply } from "../../Shared/Messages"

/** Slides a background is about to be applied to, with what the sidebar needs to render it. */
export interface TargetsApply {
  slides: SlideSeedable[]
  /** Page width divided by page height. */
  ratioAspect: number
}

/** Server functions exposed to the sidebar; every argument and result must be JSON-like. */
export interface ServerAppsScript {
  /** Reads the active presentation and the slide selected in the editor. */
  getContextSlide(): ContextSlide
  /**
   * Lists the slides to apply a background to.
   *
   * @param scope - The selected slide or every slide.
   */
  listSlidesTarget(scope: ScopeApply): TargetsApply
  /**
   * Sets one PNG as the background of the given slides and returns how many were updated.
   *
   * @param slideIds - Object IDs of the target slides.
   * @param pngBase64 - PNG data encoded as base64, without a data URL prefix.
   */
  setBackgroundImage(slideIds: string[], pngBase64: string): number
}
