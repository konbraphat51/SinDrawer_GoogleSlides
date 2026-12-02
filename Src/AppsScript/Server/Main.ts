// Apps Script entry: the menu triggers and the functions the sidebar calls; the build exposes every export as a global.
import type { ContextSlide, ScopeApply } from "../../Shared/Messages"
import { resolveLanguage, Translator } from "../../Shared/Translator"
import type { ServerAppsScript, TargetsApply } from "../Shared/ContractServer"
import * as ReaderPresentation from "./ReaderPresentation"
import * as SetterBackground from "./SetterBackground"

// HTML file name of the sidebar in the Apps Script project
const NAME_FILE_SIDEBAR = "Sidebar"

function createTranslator(): Translator {
  return new Translator(resolveLanguage("auto", Session.getActiveUserLocale()))
}

/** Adds the SinDrawer item to the Extensions menu when the presentation opens; needs no document access. */
export function onOpen(): void {
  SlidesApp.getUi()
    .createAddonMenu()
    .addItem(createTranslator().translate("menuOpenSidebar"), "showSidebar")
    .addToUi()
}

/** Adds the menu right after installation as an add-on, when onOpen has not run yet. */
export function onInstall(): void {
  onOpen()
}

/** Opens the SinDrawer sidebar next to the slide editor. */
export function showSidebar(): void {
  const html = HtmlService.createHtmlOutputFromFile(NAME_FILE_SIDEBAR).setTitle(
    createTranslator().translate("extensionName"),
  )
  SlidesApp.getUi().showSidebar(html)
}

/** @see ServerAppsScript.getContextSlide */
export function getContextSlide(): ContextSlide {
  return ReaderPresentation.buildContextSlide(SlidesApp.getActivePresentation())
}

/**
 * @see ServerAppsScript.listSlidesTarget
 * @param scope - The selected slide or every slide.
 */
export function listSlidesTarget(scope: ScopeApply): TargetsApply {
  return ReaderPresentation.listSlidesTarget(
    SlidesApp.getActivePresentation(),
    scope === "all" ? "all" : "current",
  )
}

/**
 * @see ServerAppsScript.setBackgroundImage
 * @param slideIds - Object IDs of the target slides.
 * @param pngBase64 - PNG data encoded as base64.
 */
export function setBackgroundImage(slideIds: string[], pngBase64: string): number {
  const valid = SetterBackground.validateArgumentsBackground(slideIds, pngBase64)
  const image = Utilities.newBlob(
    Utilities.base64Decode(valid.pngBase64),
    "image/png",
    "SinDrawer.png",
  )
  return SetterBackground.setBackgroundImage(
    SlidesApp.getActivePresentation(),
    valid.slideIds,
    image,
  )
}

// compile-time check that the exports match what the sidebar expects
const _contract: ServerAppsScript = { getContextSlide, listSlidesTarget, setBackgroundImage }
void _contract
