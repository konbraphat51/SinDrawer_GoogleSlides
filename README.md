# SinDrawer for Google Slides

[日本語版はこちら](README.ja.md)

Brings [SinDrawer](https://github.com/konbraphat51/SinDrawer) to Google Slides.
It draws the same sine-wave art from the slide title and sets it as the slide background in one click.

It comes in two forms that share the same drawing code and UI:

|                | Chrome extension                                           | Apps Script sidebar                                                    |
| -------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------- |
| Where it runs  | Extension popup in Chrome                                  | **Extensions → SinDrawer** sidebar inside Google Slides, any browser   |
| Setup          | Build, load unpacked, create an OAuth client               | Push to the presentation's Apps Script project (no Google Cloud setup) |
| Access         | Slides API + `drive.file`                                  | Only the open presentation (`presentations.currentonly`)               |
| Image handover | Temporary public Drive file                                | Sent directly to Slides, never shared                                  |
| Setup section  | [Chrome extension](#setup-chrome-extension-from-git-clone) | [Apps Script](#setup-apps-script-sidebar-from-git-clone)               |

- **One click**: open a presentation, open the extension popup or the sidebar, then press **Apply to this slide** or **Apply to all slides**.
- **Same algorithm as SinDrawer**: the XorShift seeding, the random sine sum and the four placements (right fill, right top fill, top line, top fill) are ported unchanged. Unit tests check that the output vertices match the original exactly.
- **Slide titles as seeds**: each slide's title seeds its wave, just as the original asks you to type the slide title. With **Apply to all slides**, every slide gets its own wave, and slides with the same title get the same one.
- **Live preview** with color, position, axis, amplitude, background and resolution controls. Settings are remembered.
- **Copy / Download** the PNG, even without a Google account connection.
- UI in English and Japanese (follows the browser by default; switchable in the popup).

## Setup: Chrome extension (from `git clone`)

Requirements: Node.js 20+, [pnpm](https://pnpm.io/) 10+, Google Chrome.

### 1. Build and load the extension

```sh
git clone https://github.com/konbraphat51/SinDrawer_GoogleSlides.git
cd SinDrawer_GoogleSlides
pnpm install
cp .env.example .env
pnpm build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. Copy the **ID** shown on the extension card. You need it in the next step.

At this point preview, copy and download already work. Applying backgrounds needs an OAuth client.

### 2. Create a Google OAuth client (one time)

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project or pick an existing one.
2. Under **APIs & Services → Library**, enable the **Google Slides API** and the **Google Drive API**.
3. Under **APIs & Services → OAuth consent screen** (Google Auth Platform):
   - Choose **External** (or **Internal** for a Workspace-only tool) and fill in the required fields.
   - Add the scopes `.../auth/presentations` and `.../auth/drive.file`.
   - While the app is in testing, add your own Google account under **Test users**.
4. Under **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Chrome Extension**.
   - Item ID: the extension ID from step 1.
5. Put the client ID in `.env`:

   ```sh
   GOOGLE_OAUTH_CLIENT_ID=1234567890-abc...apps.googleusercontent.com
   ```

6. Run `pnpm build` again and click the reload icon on the extension card in `chrome://extensions`.

> The ID of an unpacked extension depends on the folder path. If you move the folder or use another machine, the ID changes and the OAuth client stops matching.
> To pin the ID, put a public key in `EXTENSION_KEY` in `.env` (see [Chrome docs: keep a consistent extension ID](https://developer.chrome.com/docs/extensions/reference/manifest/key)).

### 3. Use it

1. Open a presentation at `docs.google.com/presentation/...` and select a slide.
2. Click the SinDrawer icon. The first time, click **Connect Google account** and allow access. If the popup closes during sign-in, just open it again.
3. Adjust the look in the preview, then press **Apply to this slide** or **Apply to all N slides**. The background appears in the editor within a few seconds.

## Setup: Apps Script sidebar (from `git clone`)

Requirements: Node.js 20+, [pnpm](https://pnpm.io/) 10+, a Google account. No Google Cloud project or OAuth client is needed.

```sh
git clone https://github.com/konbraphat51/SinDrawer_GoogleSlides.git
cd SinDrawer_GoogleSlides
pnpm install
```

### 1. Connect clasp (one time)

1. Turn on **Google Apps Script API** at <https://script.google.com/home/usersettings>.
2. Log in:

   ```sh
   pnpm exec clasp login
   ```

3. On the "Select what clasp can access" screen, you only need to check the minimum:

   | Permission                                                                                   | Needed for                                                       |
   | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
   | **Create and update Google Apps Script projects** (scroll down if it is not visible)         | Always: `pnpm push:gas` reads and replaces the project files     |
   | **See, edit, create, and delete only the specific Google Drive files you use with this app** | Only when creating a new presentation with `clasp create-script` |

   The other items (Drive file information, Google API service configuration, Google Cloud data, publishing web apps, log data, deployments) are for clasp commands these steps do not use. clasp does not check which items you granted, so login succeeds either way; a missing one only shows up as a permission error when a command needs it. To grant more later, run `pnpm exec clasp logout`, then `pnpm exec clasp login` again.

### 2. Pick the presentation's script project

Either create a new presentation with a bound script:

```sh
pnpm exec clasp create-script --type slides --title "SinDrawer" --rootDir distGas
```

or use an existing presentation as described in [Adding SinDrawer to an existing presentation](#adding-sindrawer-to-an-existing-presentation).

### 3. Build and push

```sh
pnpm push:gas
```

This builds `distGas/` (`Code.js`, `Sidebar.html`, `appsscript.json`) and uploads it, replacing the project's files.

Without clasp, you can also paste the files by hand; see [Paste by hand](#2b-paste-by-hand-no-clasp).

### 4. Use it

1. Reload the presentation. Open **Extensions → SinDrawer → Open SinDrawer** (the submenu carries the script project's name, e.g. "Untitled project" for an existing presentation; rename the project to change it).
2. The first time, Google asks you to authorize the script. It only asks for the open presentation and the sidebar.
   If Google shows "Google hasn't verified this app", choose **Advanced → Go to (project name)**; it is your own script.
3. Adjust the look, then press **Apply to this slide** or **Apply to all N slides**. The sidebar follows the slide you select in the editor.

To use it in other presentations, either follow [Adding SinDrawer to an existing presentation](#adding-sindrawer-to-an-existing-presentation) for each one, or deploy the project as an editor add-on test deployment (**Deploy → Test deployments** in the Apps Script editor).

### Adding SinDrawer to an existing presentation

Use these steps for a presentation you already have, such as a talk you are working on. SinDrawer lives in that presentation's own Apps Script project, so repeat them for each presentation.

> **Before you start:** if the presentation already has Apps Script code (**Extensions → Apps Script** shows anything besides an empty `myFunction`), `pnpm push:gas` replaces all of it, and pasting by hand clashes with any existing `onOpen`. Use a copy of the presentation, or merge the code by hand.

#### 1. Create the presentation's script project and get its ID

1. Open the presentation in Google Slides.
2. Choose **Extensions → Apps Script**. A new tab opens with a script project bound to this presentation.
3. Optional: click the title **Untitled project** and rename it to `SinDrawer`. The name becomes the submenu under **Extensions**.
4. Open **Project Settings** (gear icon) and copy the **Script ID**.

#### 2a. Upload with clasp (recommended)

Requires the one-time [clasp connection](#1-connect-clasp-one-time).

1. Create or edit `.clasp.json` in the repository root and set the ID you copied:

   ```json
   { "scriptId": "PASTE_THE_SCRIPT_ID", "rootDir": "distGas" }
   ```

2. Build and upload:

   ```sh
   pnpm push:gas
   ```

   If clasp asks whether to overwrite the manifest, answer **yes**.

`.clasp.json` points at one presentation at a time; change `scriptId` to switch to another.

#### 2b. Paste by hand (no clasp)

1. Run `pnpm build:gas` to produce `distGas/`.
2. In the Apps Script editor, open **Project Settings** and turn on **Show "appsscript.json" manifest file in editor**.
3. In **Editor**, replace the content of `Code.gs` with `distGas/Code.js`.
4. Click **+ → HTML**, name the file `Sidebar` (the editor adds `.html`), and replace its content with `distGas/Sidebar.html`.
5. Replace the content of `appsscript.json` with `distGas/appsscript.json`.
6. Save (Ctrl+S).

#### 3. Open it in the presentation

1. Go back to the presentation tab and reload it.
2. Choose **Extensions → SinDrawer** (or your project's name) **→ Open SinDrawer**.
3. Authorize the script the first time, then apply backgrounds as in [Use it](#4-use-it).

## Running for the second time and later

- Chrome extension:
  - After changing code: `pnpm build` (or keep `pnpm watch` running), then click reload on the extension card in `chrome://extensions`.
  - To use it: there is nothing to start. Open Google Slides and click the extension icon.
- Apps Script sidebar:
  - After changing code: `pnpm push:gas`, then reload the presentation.
  - To use it: open the presentation and choose **Extensions → SinDrawer → Open SinDrawer**.

## Important CLIs

| Command          | What it does                                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| `pnpm install`   | Install dependencies                                                                                     |
| `pnpm build`     | Type-check and build the extension into `dist/`                                                          |
| `pnpm watch`     | Rebuild `dist/` on every change (development mode, with source maps)                                     |
| `pnpm build:gas` | Type-check and build the Apps Script version into `distGas/`                                             |
| `pnpm push:gas`  | Build the Apps Script version and upload it with clasp (needs `.clasp.json`)                             |
| `pnpm dev`       | Serve the popup at `http://localhost:5173/Popup/Popup.html` for UI work (standalone mode, no Google API) |
| `pnpm test`      | Run the unit tests (Vitest)                                                                              |
| `pnpm lint`      | Lint with ESLint                                                                                         |
| `pnpm typecheck` | Type-check with `vue-tsc`                                                                                |
| `pnpm format`    | Format with Prettier                                                                                     |
| `pnpm icons`     | Regenerate `Public/Icons/*.png`                                                                          |

## How applying works, and its limits

### Apps Script sidebar

The sidebar renders the PNG in the browser (Apps Script has no canvas), sends it to the script as base64, and the script sets it with `setPictureFill`. Nothing is uploaded to Drive or shared.
Copy image and Download PNG may be blocked inside the sidebar frame by some browsers; the Chrome extension or the original SinDrawer page can be used for those.

### Chrome extension

The Slides API only accepts background images by public URL. To hand the image over, the extension:

1. renders the PNG locally,
2. uploads it to your Drive (`drive.file` scope, so the extension only sees files it created),
3. shares it as "anyone with the link" for a few seconds while Slides copies it,
4. deletes it right away.

If your Google Workspace admin forbids link sharing, applying fails with a clear message.
In that case use **Copy image** or **Download PNG**, then set the background by hand with **Slide → Change background → Choose image**.

See [Docs/Architecture.md](Docs/Architecture.md) for the design.

## License

[Boost Software License 1.0](LICENSE)
