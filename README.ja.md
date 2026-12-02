# SinDrawer for Google スライド

[English version](README.md)

[SinDrawer](https://github.com/konbraphat51/SinDrawer) を Google スライドで使えるようにするツールです。
スライドタイトルから同じ正弦波アートを描き、ワンクリックでスライドの背景に設定します。

描画コードと UI を共有する 2 つの形態があります。

|                  | Chrome 拡張機能                                                                | Apps Script サイドバー                                                                         |
| ---------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| 動く場所         | Chrome の拡張機能ポップアップ                                                  | Google スライド内の **拡張機能 → SinDrawer** サイドバー（ブラウザを問わない）                  |
| セットアップ     | ビルド、パッケージ化されていない拡張機能として読み込み、OAuth クライアント作成 | プレゼンテーションごとにコマンド 1 つ、またはテンプレートをコピー（Google Cloud の設定は不要） |
| アクセス範囲     | Slides API + `drive.file`                                                      | 開いているプレゼンテーションのみ（`presentations.currentonly`）                                |
| 画像の受け渡し   | 一時的に公開した Drive ファイル                                                | Slides に直接送信し、共有しない                                                                |
| セットアップ手順 | [Chrome 拡張機能](#セットアップ-chrome-拡張機能git-clone-から)                 | [Apps Script](#セットアップ-apps-script-サイドバーgit-clone-から)                              |

- **ワンクリック**: プレゼンテーションを開いて拡張機能ポップアップかサイドバーを開き、**このスライドに適用** か **全スライドに適用** を押します。
- **SinDrawer と同じアルゴリズム**: XorShift によるシード、ランダムな正弦波の合成、4 種類の配置（右側塗りつぶし・右上塗りつぶし・上部ライン・上部塗りつぶし）をそのまま移植しています。出力頂点がオリジナルと完全に一致することをユニットテストで確認しています。
- **スライドタイトルがシード**: オリジナルでスライドタイトルを入力していたのと同じく、各スライドのタイトルが波のシードになります。**全スライドに適用** ではスライドごとに異なる波になり、同じタイトルのスライドは同じ波になります。
- **ライブプレビュー**: 色・配置・軸位置・振幅・背景・解像度を調整できます。設定は保存されます。
- **コピー / ダウンロード**: Google アカウントを接続しなくても PNG を取得できます。
- UI は英語と日本語に対応しています（既定はブラウザの言語。ポップアップで切り替え可能）。

## セットアップ: Chrome 拡張機能（`git clone` から）

必要なもの: Node.js 20 以上、[pnpm](https://pnpm.io/) 10 以上、Google Chrome。

### 1. ビルドして拡張機能を読み込む

```sh
git clone https://github.com/konbraphat51/SinDrawer_GoogleSlides.git
cd SinDrawer_GoogleSlides
pnpm install
cp .env.example .env
pnpm build
```

1. `chrome://extensions` を開き、**デベロッパー モード** をオンにします。
2. **パッケージ化されていない拡張機能を読み込む** をクリックし、`dist/` フォルダを選びます。
3. 拡張機能カードに表示される **ID** を控えます。次の手順で使います。

この時点でプレビュー・コピー・ダウンロードは使えます。背景の適用には OAuth クライアントが必要です。

### 2. Google OAuth クライアントを作成する（初回のみ）

1. [Google Cloud Console](https://console.cloud.google.com/) でプロジェクトを作成するか、既存のものを選びます。
2. **API とサービス → ライブラリ** で **Google Slides API** と **Google Drive API** を有効にします。
3. **API とサービス → OAuth 同意画面**（Google Auth Platform）で:
   - **外部**（Workspace 内だけで使うなら **内部**）を選び、必須項目を入力します。
   - スコープ `.../auth/presentations` と `.../auth/drive.file` を追加します。
   - テスト中は **テストユーザー** に自分の Google アカウントを追加します。
4. **API とサービス → 認証情報 → 認証情報を作成 → OAuth クライアント ID** で:
   - アプリケーションの種類: **Chrome 拡張機能**
   - アイテム ID: 手順 1 で控えた拡張機能 ID
5. クライアント ID を `.env` に書きます:

   ```sh
   GOOGLE_OAUTH_CLIENT_ID=1234567890-abc...apps.googleusercontent.com
   ```

6. もう一度 `pnpm build` を実行し、`chrome://extensions` で拡張機能カードの再読み込みボタンを押します。

> パッケージ化されていない拡張機能の ID はフォルダのパスで決まります。フォルダを移動したり別の PC で使ったりすると ID が変わり、OAuth クライアントと一致しなくなります。
> ID を固定するには、`.env` の `EXTENSION_KEY` に公開鍵を設定してください（[Chrome ドキュメント: 拡張機能 ID を固定する](https://developer.chrome.com/docs/extensions/reference/manifest/key)）。

### 3. 使う

1. `docs.google.com/presentation/...` のプレゼンテーションを開き、スライドを選びます。
2. SinDrawer アイコンをクリックします。初回は **Google アカウントを接続** を押してアクセスを許可します。サインイン中にポップアップが閉じた場合は、もう一度開いてください。
3. プレビューを見ながら見た目を調整し、**このスライドに適用** か **全 N 枚のスライドに適用** を押します。数秒でエディタに背景が反映されます。

## セットアップ: Apps Script サイドバー（`git clone` から）

必要なもの: Node.js 20 以上、[pnpm](https://pnpm.io/) 10 以上、Google アカウント。Google Cloud プロジェクトや OAuth クライアントは不要です。

```sh
git clone https://github.com/konbraphat51/SinDrawer_GoogleSlides.git
cd SinDrawer_GoogleSlides
pnpm install
```

### 1. clasp を接続する（初回のみ）

1. <https://script.google.com/home/usersettings> で **Google Apps Script API** をオンにします。
2. ログインします。

   ```sh
   pnpm exec clasp login
   ```

3. 「Select what clasp can access」画面では、**Create and update Google Apps Script projects** にチェックするだけで十分です（見えない場合は下にスクロール）。この手順ではスクリプトプロジェクトの作成と更新しか行いません。

   ほかの項目（Drive のファイル、Google API サービスの構成、Google Cloud のデータ、ウェブアプリの公開、ログの閲覧、デプロイ）は、この手順では使わない clasp コマンド用です。clasp はどの項目が許可されたかを確認しないため、ログイン自体はどちらでも成功します。足りない権限は、それを使うコマンドの実行時に権限エラーとして初めて分かります。あとから追加するには `pnpm exec clasp logout` の後に `pnpm exec clasp login` をやり直します。

### 2. プレゼンテーションに入れる（コマンド 1 つ）

ブラウザでプレゼンテーションの URL をコピーし、次を実行します。

```sh
pnpm attach:gas https://docs.google.com/presentation/d/XXXXXXXX/edit
```

`distGas/` をビルドし、そのプレゼンテーションに紐づく **SinDrawer** という名前の Apps Script プロジェクトを作って、SinDrawer をアップロードします。Apps Script エディタを開く必要はありません。

- 複数のプレゼンテーションに一度に入れるには、URL を並べて渡します。
- 新しいプロジェクトは、プレゼンテーションに既にある Apps Script のコードとは別に作られます。既存のスクリプトには触れません。
- プレゼンテーションとプロジェクトの対応は `AppsScriptProjects.json`（git 管理外、このクローン内のみ）に記録されます。同じプレゼンテーションにもう一度実行すると、新しく作らずにそのプロジェクトを更新します。
- `--title <名前>` でプロジェクト名（**拡張機能** の下のサブメニュー名）を変えられます。

### 3. 使う

1. プレゼンテーションを再読み込みし、**拡張機能 → SinDrawer → SinDrawer を開く** を選びます。
2. 初回はスクリプトの承認を求められます。要求するのは開いているプレゼンテーションとサイドバーの権限だけです。
   「このアプリは Google で確認されていません」と表示された場合は、**詳細 → SinDrawer（安全ではないページ）に移動** を選びます。自分のスクリプトです。
3. 見た目を調整し、**このスライドに適用** か **全 N 枚のスライドに適用** を押します。サイドバーはエディタで選んだスライドに追従します。

### 新しいプレゼンテーションはテンプレートから作る

紐づけスクリプトはプレゼンテーションと一緒にコピーされるので、テンプレートを使えば新しい発表資料ではコマンドすら不要です。

1. 空のプレゼンテーション（例: 「SinDrawer テンプレート」）を作り、`pnpm attach:gas <テンプレートの URL>` で SinDrawer を入れます。
2. 発表資料を作るたびに、テンプレートを開いて **ファイル → コピーを作成** を選びます。コピーには最初から **拡張機能 → SinDrawer** があります。コピーごとに一度だけ承認します。

コピーに入っているのはコピー時点の SinDrawer で、そのプロジェクトは `AppsScriptProjects.json` に記録されていません。コピーを新しい SinDrawer に更新するには、最初の一度だけプロジェクト ID を調べ（コピーで **拡張機能 → Apps Script → プロジェクトの設定 → スクリプト ID**）、次を実行します。

```sh
pnpm attach:gas <コピーの URL> --script-id <スクリプト ID>
```

以後は `pnpm attach:gas <コピーの URL>` や `--all` の対象になります。最初に `--script-id` なしでコピーに `attach:gas` を実行しないでください。SinDrawer のプロジェクトが 2 つになり、メニューが二重に表示されます。

### ほかの入れ方

- **`.clasp.json` で 1 つのプロジェクトに固定**: リポジトリ直下の `.clasp.json` に `{ "scriptId": "<スクリプト ID>", "rootDir": "distGas" }` を書き、`pnpm push:gas` を実行します。そのプロジェクトのファイルはすべて置き換わります。
- **手で貼り付ける（clasp なし）**: `pnpm build:gas` を実行します。プレゼンテーションで **拡張機能 → Apps Script** を開き、次の手順で貼り付けます。
  1. **プロジェクトの設定** で **「appsscript.json」マニフェスト ファイルをエディタで表示する** をオンにします。
  2. `Code.gs` の中身を `distGas/Code.js` の内容に置き換えます。
  3. **＋ → HTML** を選んでファイル名を `Sidebar` にし（`.html` は自動で付きます）、中身を `distGas/Sidebar.html` の内容に置き換えます。
  4. `appsscript.json` の中身を `distGas/appsscript.json` の内容に置き換えて保存します（Ctrl+S）。

  プロジェクトに既にある `onOpen` と衝突するので、空のプロジェクトでのみ使ってください。

## 2 回目以降の実行

- Chrome 拡張機能:
  - コードを変更したら: `pnpm build`（または `pnpm watch` を起動したまま）を実行し、`chrome://extensions` で拡張機能を再読み込みします。
  - 使うだけなら: 起動するものはありません。Google スライドを開いて拡張機能アイコンをクリックするだけです。
- Apps Script サイドバー:
  - コードを変更したら: `pnpm attach:gas --all` で、このクローンから入れたすべてのプレゼンテーションを更新し、再読み込みします。
  - 別のプレゼンテーションに入れるには: `pnpm attach:gas <URL>` を実行するか、[テンプレート](#新しいプレゼンテーションはテンプレートから作る) をコピーします。
  - 使うだけなら: プレゼンテーションを開いて **拡張機能 → SinDrawer → SinDrawer を開く** を選びます。

## 主な CLI

| コマンド                   | 内容                                                                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install`             | 依存関係をインストール                                                                                                                 |
| `pnpm build`               | 型チェックをして `dist/` に拡張機能をビルド                                                                                            |
| `pnpm watch`               | 変更のたびに `dist/` を再ビルド（開発モード、ソースマップ付き）                                                                        |
| `pnpm build:gas`           | 型チェックをして `distGas/` に Apps Script 版をビルド                                                                                  |
| `pnpm attach:gas <URL>...` | Apps Script 版をビルドし、各プレゼンテーションに入れる・更新する（`--all`: 記録済みのすべて、`--script-id`: 既存のプロジェクトを登録） |
| `pnpm push:gas`            | Apps Script 版をビルドして clasp でアップロード（`.clasp.json` が必要）                                                                |
| `pnpm dev`                 | UI 開発用に `http://localhost:5173/Popup/Popup.html` でポップアップを配信（スタンドアロン、Google API なし）                           |
| `pnpm test`                | ユニットテスト（Vitest）                                                                                                               |
| `pnpm lint`                | ESLint による静的解析                                                                                                                  |
| `pnpm typecheck`           | `vue-tsc` による型チェック                                                                                                             |
| `pnpm format`              | Prettier で整形                                                                                                                        |
| `pnpm icons`               | `Public/Icons/*.png` を再生成                                                                                                          |

## 適用の仕組みと制限

### Apps Script サイドバー

Apps Script にはキャンバスがないため、サイドバーがブラウザ上で PNG を描画し、base64 でスクリプトに送ります。スクリプトは `setPictureFill` で背景に設定します。Drive へのアップロードや共有は一切行いません。
ブラウザによっては、サイドバーの枠内で **画像をコピー** や **PNG をダウンロード** がブロックされる場合があります。その場合は Chrome 拡張機能かオリジナルの SinDrawer ページを使ってください。

### Chrome 拡張機能

Slides API は背景画像を公開 URL でしか受け付けません。画像を渡すために、拡張機能は次のことを行います。

1. PNG をローカルで描画する
2. あなたの Drive にアップロードする（`drive.file` スコープなので、拡張機能が作成したファイルしか見えません）
3. Slides が画像をコピーする数秒間だけ「リンクを知っている全員」に共有する
4. すぐに削除する

Google Workspace の管理者がリンク共有を禁止している場合、適用はわかりやすいメッセージとともに失敗します。
その場合は **画像をコピー** か **PNG をダウンロード** を使い、**スライド → 背景を変更 → 画像を選択** から手動で設定してください。

設計は [Docs/Architecture.ja.md](Docs/Architecture.ja.md) を参照してください。

## ライセンス

[Boost Software License 1.0](LICENSE)
