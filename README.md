# SinDrawer for Google Slides

[日本語版はこちら](README.ja.md)

Brings [SinDrawer](https://github.com/konbraphat51/SinDrawer) to Google Slides.
It draws the same sine-wave art from the slide title and sets it as the slide background in one click.

It comes in two forms that share the same drawing code and UI:

|                | Chrome extension                                           | Apps Script sidebar                                                      |
| -------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------ |
| Where it runs  | Extension popup in Chrome                                  | **Extensions → SinDrawer** sidebar inside Google Slides, any browser     |
| Setup          | Build, load unpacked, create an OAuth client               | One command per presentation, or copy a template (no Google Cloud setup) |
| Access         | Slides API + `drive.file`                                  | Only the open presentation (`presentations.currentonly`)                 |
| Image handover | Temporary public Drive file                                | Sent directly to Slides, never shared                                    |
| Setup section  | [Chrome extension](#setup-chrome-extension-from-git-clone) | [Apps Script](#setup-apps-script-sidebar-from-git-clone)                 |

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

3. On the "Select what clasp can access" screen, checking **Create and update Google Apps Script projects** is enough (scroll down if it is not visible). These steps create and update script projects only.

   The other items (Drive files, Google API service configuration, Google Cloud data, publishing web apps, log data, deployments) are for clasp commands these steps do not use. clasp does not check which items you granted, so login succeeds either way; a missing one only shows up as a permission error when a command needs it. To grant more later, run `pnpm exec clasp logout`, then `pnpm exec clasp login` again.

### 2. Install into a presentation (one command)

Copy the presentation's URL from the browser and run:

```sh
pnpm attach:gas https://docs.google.com/presentation/d/XXXXXXXX/edit
```

This builds `distGas/`, creates an Apps Script project named **SinDrawer** bound to that presentation, and uploads SinDrawer into it. You do not need to open the Apps Script editor.

- Several presentations at once: pass several URLs.
- The new project is separate from any Apps Script code the presentation already has, so existing scripts are left untouched.
- The pairs of presentation and project are recorded in `AppsScriptProjects.json` (git-ignored, local to this clone). Running the command again for the same presentation updates its project instead of creating another one.
- `--title <name>` changes the project name, which is the submenu name under **Extensions**.

### 3. Use it

1. Reload the presentation. Open **Extensions → SinDrawer → Open SinDrawer**.
2. The first time, Google asks you to authorize the script. It only asks for the open presentation and the sidebar.
   If Google shows "Google hasn't verified this app", choose **Advanced → Go to SinDrawer**; it is your own script.
3. Adjust the look, then press **Apply to this slide** or **Apply to all N slides**. The sidebar follows the slide you select in the editor.

### New presentations from a template

A bound script is copied together with its presentation, so a template saves even the one command for new talks.

1. Create a blank presentation, e.g. "SinDrawer template", and install SinDrawer into it with `pnpm attach:gas <template URL>`.
2. For each new talk, open the template and choose **File → Make a copy**. The copy already has **Extensions → SinDrawer**; authorize it once in the copy.

The copy holds a snapshot of SinDrawer, and its project is not in `AppsScriptProjects.json`. To update a copy to a newer SinDrawer, look up its project ID once (in the copy, **Extensions → Apps Script → Project Settings → Script ID**) and run:

```sh
pnpm attach:gas <copy URL> --script-id <Script ID>
```

After that, `pnpm attach:gas <copy URL>` and `--all` include the copy. Do not run `attach:gas` on a copy without `--script-id` the first time: it would add a second SinDrawer project, and the menu would appear twice.

### Other ways to install

- **One fixed project with `.clasp.json`**: put `{ "scriptId": "<Script ID>", "rootDir": "distGas" }` in `.clasp.json` at the repository root and run `pnpm push:gas`. This replaces all files of that project.
- **Paste by hand (no clasp)**: run `pnpm build:gas`. In the presentation, open **Extensions → Apps Script**, then:
  1. In **Project Settings**, turn on **Show "appsscript.json" manifest file in editor**.
  2. Replace the content of `Code.gs` with `distGas/Code.js`.
  3. Click **+ → HTML**, name the file `Sidebar` (the editor adds `.html`), and replace its content with `distGas/Sidebar.html`.
  4. Replace the content of `appsscript.json` with `distGas/appsscript.json`, and save (Ctrl+S).

  This clashes with any `onOpen` the project already has; use it only in an empty project.

## Running for the second time and later

- Chrome extension:
  - After changing code: `pnpm build` (or keep `pnpm watch` running), then click reload on the extension card in `chrome://extensions`.
  - To use it: there is nothing to start. Open Google Slides and click the extension icon.
- Apps Script sidebar:
  - After changing code: `pnpm attach:gas --all` updates every presentation installed from this clone; then reload them.
  - To add it to another presentation: `pnpm attach:gas <URL>`, or copy the [template](#new-presentations-from-a-template).
  - To use it: open the presentation and choose **Extensions → SinDrawer → Open SinDrawer**.

## Important CLIs

| Command                    | What it does                                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm install`             | Install dependencies                                                                                                                                   |
| `pnpm build`               | Type-check and build the extension into `dist/`                                                                                                        |
| `pnpm watch`               | Rebuild `dist/` on every change (development mode, with source maps)                                                                                   |
| `pnpm build:gas`           | Type-check and build the Apps Script version into `distGas/`                                                                                           |
| `pnpm attach:gas <URL>...` | Build the Apps Script version and install or update it in each presentation (`--all`: every recorded one; `--script-id`: register an existing project) |
| `pnpm push:gas`            | Build the Apps Script version and upload it with clasp (needs `.clasp.json`)                                                                           |
| `pnpm dev`                 | Serve the popup at `http://localhost:5173/Popup/Popup.html` for UI work (standalone mode, no Google API)                                               |
| `pnpm test`                | Run the unit tests (Vitest)                                                                                                                            |
| `pnpm lint`                | Lint with ESLint                                                                                                                                       |
| `pnpm typecheck`           | Type-check with `vue-tsc`                                                                                                                              |
| `pnpm format`              | Format with Prettier                                                                                                                                   |
| `pnpm icons`               | Regenerate `Public/Icons/*.png`                                                                                                                        |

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
