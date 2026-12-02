# Architecture

[日本語版](Architecture.ja.md)

## Overview

The project ships the same UI and drawing code in two hosts: a Manifest V3 Chrome extension, and an Apps Script sidebar (see [Apps Script version](#apps-script-version-srcappsscript)). The extension has two runtime contexts:

| Context        | Entry                             | Responsibility                                                   |
| -------------- | --------------------------------- | ---------------------------------------------------------------- |
| Popup (Vue 3)  | `Src/Popup/Main.ts` → `App.vue`   | UI, live preview, preferences, copy/download                     |
| Service worker | `Src/Background/ServiceWorker.ts` | OAuth, reading the active Slides tab, Google API calls, applying |

Both contexts share the pure drawing code in `Src/Core`. Long API work runs in the service worker so it is not cut off if the popup closes, for example during the OAuth consent window.

```text
Src/
  Core/        Pure algorithm ported from SinDrawer (no DOM, no chrome.*)
  Slides/      Google Slides / Drive integration (depends on Core, injected token provider)
  Background/  Service worker: composition root, chrome.identity, message dispatch
  Shared/      Message contract, error type, OffscreenCanvas renderer, Translator, seed grouping
  Popup/       Vue UI shared by both hosts: App.vue, Components/, Services/, Models/, Styles/
  AppsScript/  Apps Script version: Server/ (Code.js), Sidebar/ (bridge, entry), Shared/ (contract)
BuildTools/    Manifest generation used by vite.config.ts and vite.config.gas.ts
Public/        Static files copied as-is: _locales/, Icons/
Scripts/       Dev scripts (icon generator, AttachAppsScript/ for attach:gas)
Tests/         Vitest unit tests mirroring Src/
```

## Drawing algorithm (`Src/Core`)

The pipeline reproduces the original `main.js` `Draw()`. `Tests/Core/Curve.test.ts` compares it vertex-for-vertex with a verbatim copy of the original.

```mermaid
flowchart LR
  T[Slide title] -->|convertTextToSeed: sum of char codes| S[seed]
  S -->|XorShift| W["Waveform.createRandomly<br/>(count, amplitude, velocity, phase ranges per placement)"]
  W -->|sample x = 0..diagonal+16| P[plots]
  P -->|scalePlotsToAmplitude| P2[scaled plots]
  P2 -->|projectPlotsAlongVector along baseline of placement| C[curve points]
  C -->|+ closing corners if filled| SH[Shape]
  SH -->|renderBackground| IMG[Canvas / PNG]
```

- **Placement presets** (`Placement.ts`) hold the original constants: random ranges, baseline start and direction, closing corners, and the default axis position.
- **Resolution independence**: the shape is built in a logical space 1280 px wide (the original default width), with the height taken from the slide aspect ratio. `renderBackground` then scales it to the output width. Changing the output resolution makes the image sharper without changing how it looks.
- **Line width**: the original passes `3` to HotSoupScript's `DrawLine`, but that sets a misspelled `ctx.line_width`, so 1 px is what is actually drawn. The port draws 1 px to match the original output.
- **Exactness**: the norm uses `(x ** 2 + y ** 2) ** 0.5` rather than `Math.hypot`, so floating-point results are bit-identical.

## Class diagram

```mermaid
classDiagram
  direction LR

  class XorShift {
    +next() number
    +nextFloat() number
  }
  class Sinusoid {
    +amplitude
    +velocityAngular
    +phase
    +evaluate(x) number
  }
  class Waveform {
    +createRandomly(seed, parameters)$ Waveform
    +evaluate(x) number
    +sample(count) number[]
  }
  Waveform o-- Sinusoid
  Waveform ..> XorShift

  class ProviderToken {
    <<interface>>
    +getToken(isInteractive) Promise~string~
    +invalidateToken(token)
  }
  class ProviderTokenChrome
  ProviderToken <|.. ProviderTokenChrome

  class RendererImage {
    <<interface>>
    +renderPng(settings, seed, size) Promise~Blob~
  }
  class RendererImageOffscreen
  RendererImage <|.. RendererImageOffscreen

  class ClientGoogleApi {
    +request(url, init)
    +requestJson(url, init)
  }
  class ClientSlides {
    +getPresentation(id)
    +setBackgrounds(id, assignments)
  }
  class ClientDrive {
    +stageImage(png, name) ImageStaged
    +deleteFile(fileId)
  }
  class ApplierBackground {
    +apply(location, request) ResultApply
  }
  class HandlerMessage {
    +handle(message)
  }

  ClientGoogleApi --> ProviderToken
  ClientSlides --> ClientGoogleApi
  ClientDrive --> ClientGoogleApi
  ApplierBackground --> ClientSlides
  ApplierBackground --> ClientDrive
  ApplierBackground --> RendererImage
  HandlerMessage ..> ApplierBackground : creates
  HandlerMessage --> ProviderToken
  HandlerMessage --> RendererImage

  class BridgeExtension {
    <<interface>>
    +isAvailable
    +fetchContextSlide(isInteractive)
    +applyBackground(request)
  }
  class BridgeChrome
  class BridgeStandalone
  BridgeExtension <|.. BridgeChrome
  BridgeExtension <|.. BridgeStandalone
```

Design notes:

- **Dependency inversion**: `Slides/` code depends on the `ProviderToken` and `RendererImage` interfaces, not on `chrome.*`. The service worker wires in the concrete classes, and tests inject fakes.
- **Bridge**: the popup reaches the service worker only through `BridgeExtension`. `BridgeStandalone` makes the popup run as a plain web page (`pnpm dev`) for UI debugging.
- **Settings sanitization**: everything read from storage or received in messages goes through `normalizeSettings` / `normalizePreferences`.

## Sequence: opening the popup

```mermaid
sequenceDiagram
  participant U as User
  participant P as Popup (App.vue)
  participant SW as Service worker
  participant C as chrome.identity
  participant S as Slides API

  U->>P: click extension icon
  P->>P: load preferences (chrome.storage.local)
  P->>SW: fetchContextSlide(isInteractive=false)
  SW->>SW: active tab URL → presentationId, #slide=id.XXX
  SW->>C: getAuthToken(interactive=false)
  alt not yet authorized
    C-->>SW: error
    SW-->>P: notAuthorized
    P-->>U: "Connect Google account" button
    U->>P: click Connect
    P->>SW: fetchContextSlide(isInteractive=true)
    SW->>C: getAuthToken(interactive=true) (consent window)
  end
  SW->>S: GET presentation (pageSize, slide titles)
  SW-->>P: ContextSlide (title, aspect ratio, slide count)
  P-->>U: preview seeded by the current slide title
```

## Sequence: applying a background

```mermaid
sequenceDiagram
  participant P as Popup
  participant SW as Service worker
  participant R as RendererImageOffscreen
  participant D as Drive API
  participant S as Slides API

  P->>SW: applyBackground(settings, scope, textSeedOverride)
  SW->>S: GET presentation
  SW->>SW: group target slides by seed (title or override)
  loop each distinct seed (4 in parallel)
    SW->>R: renderPng(settings, seed, size)
    SW->>D: upload PNG (multipart, drive.file)
    SW->>D: permission anyone/reader
  end
  SW->>S: batchUpdate updatePageProperties.pageBackgroundFill (all slides, atomic)
  S->>D: fetch images (Slides stores its own copy)
  SW->>D: delete staged files (always, in finally)
  SW-->>P: countApplied
```

If any upload fails, the remaining uploads are allowed to finish (`Promise.allSettled`) and every staged file is deleted, so no public file is left behind.

## Apps Script version (`Src/AppsScript`)

The same Vue UI also runs as a Google Slides sidebar. `App.vue` receives its host as a `BridgeExtension` prop, so only the bridge differs:

| Part                 | Entry                                     | Responsibility                                                                               |
| -------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| Sidebar (Vue 3)      | `Src/AppsScript/Sidebar/Main.ts`          | Same `App.vue` with `BridgeAppsScript`; renders PNGs with `OffscreenCanvas`                  |
| Server (Apps Script) | `Src/AppsScript/Server/Main.ts`           | Menu (`onOpen`), opening the sidebar, reading slides and setting backgrounds via `SlidesApp` |
| Contract             | `Src/AppsScript/Shared/ContractServer.ts` | `ServerAppsScript`: the functions the sidebar may call through `google.script.run`           |

```mermaid
classDiagram
  direction LR
  class BridgeExtension {
    <<interface>>
  }
  class BridgeAppsScript {
    +intervalPollContextMs = 3000
    +fetchContextSlide()
    +applyBackground(request)
  }
  class CallerServer {
    <<function type>>
  }
  class ServerAppsScript {
    <<interface>>
    +getContextSlide() ContextSlide
    +listSlidesTarget(scope) TargetsApply
    +setBackgroundImage(slideIds, pngBase64) number
  }
  BridgeExtension <|.. BridgeAppsScript
  BridgeAppsScript --> CallerServer
  BridgeAppsScript --> RendererImage
  BridgeAppsScript ..> groupSlideIdsBySeed
  CallerServer ..> ServerAppsScript : google.script.run
  ServerAppsScript <|.. ServerMain
  ServerMain ..> ReaderPresentation
  ServerMain ..> SetterBackground
```

```mermaid
sequenceDiagram
  participant SB as Sidebar (BridgeAppsScript)
  participant GS as Apps Script (Code.js)
  participant SA as SlidesApp

  SB->>GS: listSlidesTarget(scope)
  GS->>SA: selection / slides / titles / page size
  GS-->>SB: slides {objectId, title}, ratioAspect
  SB->>SB: groupSlideIdsBySeed
  loop each distinct seed
    SB->>SB: renderPng → base64
    SB->>GS: setBackgroundImage(slideIds, pngBase64)
    GS->>GS: validate, Utilities.newBlob
    GS->>SA: slide.getBackground().setPictureFill(blob)
  end
  GS-->>SB: count per call → countApplied
```

- **No public file**: `setPictureFill` accepts a blob, so nothing is uploaded to Drive or shared, unlike the extension.
- **Minimal scopes**: `presentations.currentonly` and `script.container.ui` only.
- **Rendering in the browser**: Apps Script has no canvas, so the sidebar renders; the server validates the slide IDs and base64 it receives.
- **Following the editor**: the sidebar stays open while the user changes slides, so `App.vue` re-reads the context every `intervalPollContextMs` (3 s). The extension popup uses `null` (no polling).
- **Shared logic**: seed grouping (`Src/Shared/GroupingSeed.ts`) and localization (`Src/Shared/Translator.ts`) are used by both versions; the server localizes the menu with `Session.getActiveUserLocale()`.

### Apps Script build

`vite.config.gas.ts` runs twice (`pnpm build:gas`):

- `--mode sidebar`: `vite-plugin-singlefile` inlines the Vue app, CSS and logo into `distGas/Sidebar.html`, because `HtmlService.createHtmlOutputFromFile` serves one file.
- `--mode server`: bundles `Server/Main.ts` as an IIFE into `distGas/Code.js`. The `sindrawer-apps-script-globals` plugin appends a top-level `function name() {...}` wrapper for each export, because Apps Script only finds triggers and `google.script.run` targets declared at the top level. It also emits `appsscript.json` from `BuildTools/ManifestAppsScriptBuilder.ts`.

`clasp push` (`pnpm push:gas`) uploads `distGas/` as set in the git-ignored `.clasp.json`.

### Installing into presentations (`Scripts/AttachAppsScript`)

`pnpm attach:gas <URL>...` (after `build:gas`) installs or updates SinDrawer in presentations without opening the Apps Script editor. It uses the Apps Script API's `projects.create` with `parentId` (through `clasp create-script --parentId`), which creates a project bound to the presentation.

```mermaid
classDiagram
  direction LR
  class AttacherPresentation {
    +attach(presentationId, scriptIdExisting) ResultAttach
  }
  class ClientClasp {
    <<interface>>
    +createProjectBound(presentationId, title) string
    +pushFiles(scriptId)
  }
  class RegistryProjects {
    <<interface>>
    +find(presentationId) string
    +save(presentationId, scriptId)
    +listPresentationIds() string[]
  }
  ClientClasp <|.. ClientClaspCli
  RegistryProjects <|.. RegistryProjectsFile
  AttacherPresentation --> ClientClasp
  AttacherPresentation --> RegistryProjects
```

```mermaid
sequenceDiagram
  participant M as Main.ts
  participant A as AttacherPresentation
  participant R as AppsScriptProjects.json
  participant C as clasp CLI

  M->>M: parseTargetPresentation(URL) → presentationId
  M->>A: attach(presentationId, --script-id or null)
  A->>R: find(presentationId)
  alt unknown
    A->>C: create-script --parentId (in a temp dir)
    C-->>A: scriptId (from the temp .clasp.json)
  end
  A->>R: save(presentationId, scriptId)
  A->>C: push --force -P distGas/.clasp.json
```

- **No duplicates**: the registry is saved before pushing, so a failed push is retried on the same project. A presentation copied from a template has an unrecorded project, which `--script-id` registers.
- **Temp directory for creation**: `create-script` pulls the new project's default files, so it runs outside `distGas/`.
- **Project file inside `distGas/`**: clasp refuses a content directory outside the folder that holds `.clasp.json`, and needs an absolute `-P` path. clasp does not push `.clasp.json` itself.
- **Cross-platform**: clasp is spawned as `node <clasp>/build/src/index.js`, so no shell or `.cmd` shim is involved on Windows.
- The scripts are type-checked with `tsconfig.scripts.json` (Node types), separately from the browser code, and run with `tsx`.

## Build

`vite.config.ts` builds the popup HTML and the module service worker in one Rollup build. The `sindrawer-manifest` plugin generates `dist/manifest.json` from `BuildTools/ManifestBuilder.ts`, injecting:

- `version` from `package.json`
- `oauth2.client_id` from `GOOGLE_OAUTH_CLIENT_ID` in `.env` (a placeholder if missing; the popup then shows a setup hint)
- `key` from the optional `EXTENSION_KEY`

## Localization

`Public/_locales/{en,ja}/messages.json` are the single source of text. Chrome uses them for the extension name and description. The popup bundles both files through `Translator`, so the language can be switched at runtime without reloading the extension. `Tests/Shared/Translator.test.ts` makes sure both catalogs have the same keys.
