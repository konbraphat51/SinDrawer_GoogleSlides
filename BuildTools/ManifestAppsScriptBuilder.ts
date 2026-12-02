// Builds appsscript.json, the Apps Script project manifest, for the Google Slides sidebar version.

/** Apps Script manifest fields this project sets. */
export interface ManifestAppsScript {
  timeZone: string
  runtimeVersion: "V8"
  exceptionLogging: "STACKDRIVER"
  oauthScopes: string[]
}

/** Returns the manifest with the narrowest scopes: the open presentation and the sidebar UI only. */
export function buildManifestAppsScript(): ManifestAppsScript {
  return {
    timeZone: "Etc/UTC",
    runtimeVersion: "V8",
    exceptionLogging: "STACKDRIVER",
    oauthScopes: [
      "https://www.googleapis.com/auth/presentations.currentonly",
      "https://www.googleapis.com/auth/script.container.ui",
    ],
  }
}

/**
 * Generates top-level function declarations that forward to the bundled exports.
 * Apps Script only discovers triggers and google.script.run targets declared at the top level.
 *
 * @param nameGlobal - Name of the global variable holding the IIFE exports.
 * @param namesExport - Exported function names.
 */
export function buildWrappersGlobal(nameGlobal: string, namesExport: readonly string[]): string {
  return namesExport
    .map(
      (name) => `function ${name}() {\n  return ${nameGlobal}.${name}.apply(this, arguments)\n}\n`,
    )
    .join("\n")
}
