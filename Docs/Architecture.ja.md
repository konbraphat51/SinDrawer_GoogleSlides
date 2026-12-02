# アーキテクチャ

[English](Architecture.md)

## 概要

同じ UI と描画コードを 2 つのホストで提供します。Manifest V3 の Chrome 拡張機能と、Apps Script のサイドバーです（[Apps Script 版](#apps-script-版-srcappsscript) を参照）。拡張機能には 2 つの実行コンテキストがあります。

| コンテキスト         | エントリ                          | 役割                                                                 |
| -------------------- | --------------------------------- | -------------------------------------------------------------------- |
| ポップアップ (Vue 3) | `Src/Popup/Main.ts` → `App.vue`   | UI、ライブプレビュー、設定の保存、コピー/ダウンロード                |
| Service Worker       | `Src/Background/ServiceWorker.ts` | OAuth、アクティブな Slides タブの読み取り、Google API 呼び出し、適用 |

両者は `Src/Core` の純粋な描画コードを共有します。時間のかかる API 処理は Service Worker で実行します。これにより、OAuth 同意画面などでポップアップが閉じても処理が途切れません。

```text
Src/
  Core/        SinDrawer から移植した純粋なアルゴリズム（DOM・chrome.* 非依存）
  Slides/      Google Slides / Drive 連携（Core に依存、トークン提供元は注入）
  Background/  Service Worker: コンポジションルート、chrome.identity、メッセージ振り分け
  Shared/      メッセージ契約、エラー型、OffscreenCanvas レンダラ、Translator、シードのグルーピング
  Popup/       両ホスト共通の Vue UI: App.vue、Components/、Services/、Models/、Styles/
  AppsScript/  Apps Script 版: Server/（Code.js）、Sidebar/（ブリッジ、エントリ）、Shared/（契約）
BuildTools/    vite.config.ts と vite.config.gas.ts が使う manifest 生成
Public/        そのままコピーされる静的ファイル: _locales/、Icons/
Scripts/       開発用スクリプト（アイコン生成、attach:gas 用の AttachAppsScript/）
Tests/         Src/ と同じ構成の Vitest ユニットテスト
```

## 描画アルゴリズム (`Src/Core`)

オリジナルの `main.js` の `Draw()` を再現しています。`Tests/Core/Curve.test.ts` でオリジナルのコピーと頂点単位で比較しています。

```mermaid
flowchart LR
  T[スライドタイトル] -->|convertTextToSeed: 文字コードの和| S[seed]
  S -->|XorShift| W["Waveform.createRandomly<br/>(配置ごとの個数・振幅・角速度・位相の範囲)"]
  W -->|x = 0..対角線+16 でサンプリング| P[plots]
  P -->|scalePlotsToAmplitude| P2[スケール済み plots]
  P2 -->|projectPlotsAlongVector 配置の基準線に沿って| C[曲線の点列]
  C -->|塗りつぶし時は角を追加| SH[Shape]
  SH -->|renderBackground| IMG[Canvas / PNG]
```

- **配置プリセット** (`Placement.ts`) はオリジナルの定数をそのまま保持しています（乱数の範囲、基準線の始点と方向、閉じるための角、軸位置の既定値）。
- **解像度非依存**: 形状は幅 1280 px（オリジナルの既定幅）の論理座標で作り、高さはスライドの縦横比から決めます。`renderBackground` がこれを出力幅に合わせて拡大します。出力解像度を変えても見た目は変わらず、精細になるだけです。
- **線幅**: オリジナルは HotSoupScript の `DrawLine` に `3` を渡していますが、`ctx.line_width`（綴り違い）を設定しているため、実際の描画は 1 px です。移植版も出力を合わせるため 1 px で描きます。
- **完全一致**: ノルム計算は `Math.hypot` ではなく `(x ** 2 + y ** 2) ** 0.5` を使い、浮動小数点の結果までオリジナルと一致させています。

## クラス図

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

設計上のポイント:

- **依存性逆転**: `Slides/` のコードは `chrome.*` ではなく `ProviderToken` と `RendererImage` インターフェースに依存します。Service Worker が具体クラスを組み立て、テストではフェイクを注入します。
- **ブリッジ**: ポップアップは `BridgeExtension` を通してのみ Service Worker にアクセスします。`BridgeStandalone` を使うと、UI デバッグ用にポップアップを普通の Web ページとして動かせます（`pnpm dev`）。
- **設定のサニタイズ**: ストレージから読んだ値やメッセージで受け取った値は、すべて `normalizeSettings` / `normalizePreferences` を通します。

## シーケンス: ポップアップを開く

```mermaid
sequenceDiagram
  participant U as ユーザー
  participant P as ポップアップ (App.vue)
  participant SW as Service Worker
  participant C as chrome.identity
  participant S as Slides API

  U->>P: 拡張機能アイコンをクリック
  P->>P: 設定を読み込み (chrome.storage.local)
  P->>SW: fetchContextSlide(isInteractive=false)
  SW->>SW: アクティブタブの URL → presentationId, #slide=id.XXX
  SW->>C: getAuthToken(interactive=false)
  alt 未認可
    C-->>SW: エラー
    SW-->>P: notAuthorized
    P-->>U: 「Google アカウントを接続」ボタン
    U->>P: 接続をクリック
    P->>SW: fetchContextSlide(isInteractive=true)
    SW->>C: getAuthToken(interactive=true)（同意画面）
  end
  SW->>S: GET presentation (pageSize, スライドタイトル)
  SW-->>P: ContextSlide (タイトル、縦横比、スライド数)
  P-->>U: 現在のスライドタイトルをシードにしたプレビュー
```

## シーケンス: 背景を適用する

```mermaid
sequenceDiagram
  participant P as ポップアップ
  participant SW as Service Worker
  participant R as RendererImageOffscreen
  participant D as Drive API
  participant S as Slides API

  P->>SW: applyBackground(settings, scope, textSeedOverride)
  SW->>S: GET presentation
  SW->>SW: 対象スライドをシード（タイトルまたは上書き文字列）でグループ化
  loop 異なるシードごと（4 並列）
    SW->>R: renderPng(settings, seed, size)
    SW->>D: PNG をアップロード (multipart, drive.file)
    SW->>D: 権限 anyone/reader を付与
  end
  SW->>S: batchUpdate updatePageProperties.pageBackgroundFill（全スライドを一括・アトミック）
  S->>D: 画像を取得（Slides 側に複製が保存される）
  SW->>D: 一時ファイルを削除（finally で必ず実行）
  SW-->>P: countApplied
```

アップロードが 1 つでも失敗した場合、残りのアップロードは完了を待ち（`Promise.allSettled`）、作成したファイルはすべて削除します。公開状態のファイルは残りません。

## Apps Script 版 (`Src/AppsScript`)

同じ Vue UI が Google スライドのサイドバーとしても動きます。`App.vue` はホストを `BridgeExtension` 型の prop として受け取るので、違うのはブリッジだけです。

| 部分                   | エントリ                                  | 役割                                                                                  |
| ---------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------- |
| サイドバー (Vue 3)     | `Src/AppsScript/Sidebar/Main.ts`          | `BridgeAppsScript` を渡した同じ `App.vue`。`OffscreenCanvas` で PNG を描画            |
| サーバー (Apps Script) | `Src/AppsScript/Server/Main.ts`           | メニュー (`onOpen`)、サイドバーの表示、`SlidesApp` によるスライドの読み取りと背景設定 |
| 契約                   | `Src/AppsScript/Shared/ContractServer.ts` | `ServerAppsScript`: サイドバーが `google.script.run` で呼べる関数                     |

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
  participant SB as サイドバー (BridgeAppsScript)
  participant GS as Apps Script (Code.js)
  participant SA as SlidesApp

  SB->>GS: listSlidesTarget(scope)
  GS->>SA: 選択中スライド / スライド一覧 / タイトル / ページサイズ
  GS-->>SB: slides {objectId, title}, ratioAspect
  SB->>SB: groupSlideIdsBySeed
  loop シードごと
    SB->>SB: renderPng → base64
    SB->>GS: setBackgroundImage(slideIds, pngBase64)
    GS->>GS: 検証、Utilities.newBlob
    GS->>SA: slide.getBackground().setPictureFill(blob)
  end
  GS-->>SB: 呼び出しごとの件数 → countApplied
```

- **公開ファイルなし**: `setPictureFill` は Blob を受け付けるため、拡張機能と違って Drive へのアップロードや共有を行いません。
- **最小限のスコープ**: `presentations.currentonly` と `script.container.ui` のみです。
- **ブラウザで描画**: Apps Script にはキャンバスがないため、サイドバーで描画します。サーバーは受け取ったスライド ID と base64 を検証します。
- **エディタへの追従**: ユーザーがスライドを切り替えてもサイドバーは開いたままなので、`App.vue` は `intervalPollContextMs`（3 秒）ごとにコンテキストを読み直します。拡張機能のポップアップは `null`（ポーリングなし）です。
- **共通ロジック**: シードのグルーピング (`Src/Shared/GroupingSeed.ts`) とローカライズ (`Src/Shared/Translator.ts`) は両方の形態で使います。サーバーは `Session.getActiveUserLocale()` でメニューをローカライズします。

### Apps Script 版のビルド

`vite.config.gas.ts` を 2 回実行します（`pnpm build:gas`）。

- `--mode sidebar`: `HtmlService.createHtmlOutputFromFile` は 1 ファイルしか配信しないため、`vite-plugin-singlefile` で Vue アプリ・CSS・ロゴを `distGas/Sidebar.html` にインライン化します。
- `--mode server`: `Server/Main.ts` を IIFE として `distGas/Code.js` にバンドルします。Apps Script はトップレベルで宣言された関数しかトリガーや `google.script.run` の呼び出し先として認識しないため、`sindrawer-apps-script-globals` プラグインが export ごとにトップレベルの `function name() {...}` ラッパーを追記します。また `BuildTools/ManifestAppsScriptBuilder.ts` から `appsscript.json` を出力します。

`clasp push`（`pnpm push:gas`）が、git 管理外の `.clasp.json` の設定に従って `distGas/` をアップロードします。

### プレゼンテーションへのインストール (`Scripts/AttachAppsScript`)

`pnpm attach:gas <URL>...`（`build:gas` の後に実行）は、Apps Script エディタを開かずに SinDrawer をプレゼンテーションに入れたり更新したりします。Apps Script API の `projects.create` に `parentId` を渡し（`clasp create-script --parentId` 経由）、プレゼンテーションに紐づくプロジェクトを作ります。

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
  M->>A: attach(presentationId, --script-id または null)
  A->>R: find(presentationId)
  alt 未登録
    A->>C: create-script --parentId（一時フォルダで実行）
    C-->>A: scriptId（一時フォルダの .clasp.json から読む）
  end
  A->>R: save(presentationId, scriptId)
  A->>C: push --force -P distGas/.clasp.json
```

- **重複を作らない**: push の前に記録を保存するので、push に失敗しても再実行時は同じプロジェクトに入れます。テンプレートからコピーしたプレゼンテーションのプロジェクトは未記録なので、`--script-id` で登録します。
- **作成は一時フォルダで**: `create-script` は新しいプロジェクトの初期ファイルを取得するため、`distGas/` の外で実行します。
- **プロジェクトファイルは `distGas/` の中**: clasp は `.clasp.json` のあるフォルダより外をアップロード元にできず、`-P` には絶対パスが必要です。`.clasp.json` 自体はアップロードされません。
- **クロスプラットフォーム**: clasp は `node <clasp>/build/src/index.js` として起動するため、Windows でもシェルや `.cmd` を経由しません。
- これらのスクリプトはブラウザ側のコードとは別に `tsconfig.scripts.json`（Node の型）で型チェックし、`tsx` で実行します。

## ビルド

`vite.config.ts` は、ポップアップ HTML とモジュール形式の Service Worker を 1 回の Rollup ビルドで生成します。`sindrawer-manifest` プラグインが `BuildTools/ManifestBuilder.ts` から `dist/manifest.json` を生成し、次の値を埋め込みます。

- `version`: `package.json` から
- `oauth2.client_id`: `.env` の `GOOGLE_OAUTH_CLIENT_ID` から（未設定ならプレースホルダーになり、ポップアップに設定方法が表示されます）
- `key`: 任意の `EXTENSION_KEY` から

## ローカライズ

`Public/_locales/{en,ja}/messages.json` が UI テキストの唯一の定義元です。Chrome は拡張機能の名前と説明に、これらのファイルを使います。ポップアップは `Translator` で両方のファイルをバンドルしており、拡張機能を再読み込みせずに言語を切り替えられます。`Tests/Shared/Translator.test.ts` で両カタログのキーが一致することを確認しています。
