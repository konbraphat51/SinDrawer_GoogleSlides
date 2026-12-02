// Promise-based, typed access to the Apps Script server functions through google.script.run.
import type { ServerAppsScript } from "../Shared/ContractServer"

/** Calls a server function by name and resolves with its result. */
export type CallerServer = <K extends keyof ServerAppsScript>(
  name: K,
  ...args: Parameters<ServerAppsScript[K]>
) => Promise<ReturnType<ServerAppsScript[K]>>

// shape of google.script.run, which Apps Script injects into the sidebar page
interface RunnerGoogleScript {
  withSuccessHandler(handler: (value: unknown) => void): RunnerGoogleScript
  withFailureHandler(handler: (error: unknown) => void): RunnerGoogleScript
  [name: string]: unknown
}

/** Creates a caller backed by google.script.run; throws outside an Apps Script sidebar. */
export function createCallerGoogleScript(): CallerServer {
  const run = (globalThis as { google?: { script?: { run?: RunnerGoogleScript } } }).google?.script
    ?.run
  if (run === undefined) {
    throw new Error("google.script.run is unavailable outside an Apps Script sidebar.")
  }

  return (name, ...args) =>
    new Promise((resolve, reject) => {
      const runner = run
        .withSuccessHandler((value) => resolve(value as ReturnType<ServerAppsScript[typeof name]>))
        .withFailureHandler(reject)
      ;(runner[name] as (...values: unknown[]) => void)(...args)
    })
}
