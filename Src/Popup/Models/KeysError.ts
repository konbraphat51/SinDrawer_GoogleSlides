// Maps transportable error codes to localized message keys.
import type { CodeError } from "../../Shared/Messages"
import type { KeyMessage } from "../../Shared/Translator"

/** Message key for each error code. */
export const KEYS_ERROR: Readonly<Record<CodeError, KeyMessage>> = {
  notSlides: "errorNotSlides",
  oauthUnconfigured: "errorOauthUnconfigured",
  notAuthorized: "errorNotAuthorized",
  sharingBlocked: "errorSharingBlocked",
  api: "errorApi",
  appsScript: "errorAppsScript",
  unknown: "errorUnknown",
}
