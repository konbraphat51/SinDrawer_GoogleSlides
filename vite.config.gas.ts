// Vite build for the Apps Script version: `--mode sidebar` inlines the Vue sidebar into one HTML file, `--mode server` bundles Code.js.
import { fileURLToPath } from "node:url"
import { defineConfig, type Plugin, type UserConfig } from "vite"
import vue from "@vitejs/plugin-vue"
import { viteSingleFile } from "vite-plugin-singlefile"
import {
  buildManifestAppsScript,
  buildWrappersGlobal,
} from "./BuildTools/ManifestAppsScriptBuilder.ts"

const projectRoot = fileURLToPath(new URL(".", import.meta.url))
const outDir = `${projectRoot}/distGas`
const NAME_GLOBAL_SERVER = "SinDrawerServer"

function exposeExportsGlobally(): Plugin {
  return {
    name: "sindrawer-apps-script-globals",
    renderChunk(code, chunk) {
      return chunk.isEntry
        ? `${code}\n${buildWrappersGlobal(NAME_GLOBAL_SERVER, chunk.exports)}`
        : null
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "appsscript.json",
        source: `${JSON.stringify(buildManifestAppsScript(), null, 2)}\n`,
      })
    },
  }
}

const configSidebar: UserConfig = {
  root: `${projectRoot}/Src/AppsScript/Sidebar`,
  envDir: projectRoot,
  publicDir: false,
  plugins: [vue(), viteSingleFile()],
  build: {
    outDir,
    emptyOutDir: true,
    rollupOptions: { input: `${projectRoot}/Src/AppsScript/Sidebar/Sidebar.html` },
  },
}

const configServer: UserConfig = {
  envDir: projectRoot,
  publicDir: false,
  plugins: [exposeExportsGlobally()],
  build: {
    outDir,
    // the sidebar build runs first and owns cleaning
    emptyOutDir: false,
    minify: false,
    target: "es2020",
    lib: {
      entry: `${projectRoot}/Src/AppsScript/Server/Main.ts`,
      formats: ["iife"],
      name: NAME_GLOBAL_SERVER,
      fileName: () => "Code.js",
    },
  },
}

export default defineConfig(({ mode }) => (mode === "server" ? configServer : configSidebar))
