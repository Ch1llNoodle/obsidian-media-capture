### Media Capture

> [English](README.md) · [简体中文](README.zh-CN.md) · [Français](README.fr.md) · **日本語** · [Deutsch](README.de.md)  
> [ユーザーガイド (Wiki)](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-ja) · [サンプル保管庫](sample/README.md) · [リリース](https://github.com/Ch1llNoodle/obsidian-media-capture/releases)

**Douban**、**Xiaoyuzhou**、**Apple Podcasts** のポッドキャストおよび **YouTube**、**Bilibili** の動画を、Obsidian 内に Markdown として直接保存します。共有ログ、個別ノート、番組／チャンネル別ファイルから保存先を選択できます。デフォルトではポッドキャストは `Podcasts.md`、動画は `Videos.md` に書き込まれます。

#### インストール

Media Capture 1.0.0 には **Obsidian 1.13.0** 以降が必要です。

- **BRAT（推奨）：** [BRAT](https://github.com/TfTHacker/obsidian42-brat) をインストールして有効化し、`Ch1llNoodle/obsidian-media-capture` を追加して公開リリースを選択したあと、**Media Capture** を有効化してください。
- **手動インストール：** [リリース](https://github.com/Ch1llNoodle/obsidian-media-capture/releases) から `main.js`、`manifest.json`、`styles.css` をダウンロードし、`<保管庫>/.obsidian/plugins/media-capture/` に配置して **設定 → コミュニティプラグイン** で有効化してください。

> [!IMPORTANT]
> 手動更新時はこの 3 ファイルのみを置き換えてプラグインを再読み込みしてください。`data.json` と `records.json` は保持してください。

#### はじめに

1. リボンのキャプチャアイコンを選択するか、**Media Capture: メディアをキャプチャ** を実行します。
2. ポッドキャストのエピソードリンクまたは動画の完全なリンクを貼り付け、メタデータを取得します。
3. タイトル、ステータス、日付、保存先プレビューを確認し、**保存して開く** を選択します。

> [!TIP]
> 基本のメディアキャプチャに**サービス認証情報は不要**です。Apple Podcasts は `i` パラメータ付きのエピソードリンクを使用し、Bilibili の短縮リンクは先に展開してください。取得に失敗した場合はタイトルを手入力でき、カバー画像がなくても保存できます。

[保存レイアウト](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Save-layouts-ja) は **機能 → 機能設定** で設定します。設定タイトル横のヘルプアイコンからいつでもアプリ内ガイドを開けます。

Obsidian の設定で **カバーフォルダ**、**認証情報の同期**、**よく使うプリセット** を検索すると、該当の設定ページを開けます。シリーズ記録が無効な場合は TMDB を検索すると機能のスイッチが見つかります。

#### 機能とサンプル保管庫

| 領域 | 概要 |
| --- | --- |
| **メディア記録** | カスタム書き込みルールと Markdown テンプレート、ローカルカバー画像、作品関連付け、任意のデイリーノート連携。保管庫内再生には対応プレイヤーの別途設定が必要です。 |
| **タスク記録** | 完了した Markdown タスクとソースリンクを、コアの**デイリーノート**設定に従って当日ノートへ記録します。チェックを外しても記録は残り、再完了でタイムスタンプが更新されます。 |
| **トラッキングと同期** | シリーズ、読書、場所、学習、運動、Douban コレクション、デイリーソース用の任意モジュール。入口と依存関係は [機能モジュール](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Modules-ja) を参照してください。 |

コードを書かずにインタラクティブなトラッカーを試すには、[Capture Sample](sample/README.md) フォルダ全体を保管庫のルートにコピーし、`Start.md` を開いて言語を選択してください（日本語ガイド `ja/はじめに.md` やドイツ語ガイド `de/Starten.md` を含む 5 言語を収録）：

- インタラクティブなトラッカーには **Dataview** と **Enable JavaScript Queries** の有効化が必要です。
- デイリーソーステンプレートには **Templater**、タスク記録にはコアの**デイリーノート**を使用します。
- 運動サンプルには人体図が含まれるため、スクリプトとアセットをすべてフォルダごとコピーしてください。

有効化した機能に必要な [サービス認証情報](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Service-connections-ja) は **サービス** で設定します（各 API キー／トークンは手動入力、Douban および任意の WeRead は **サービス** 画面から QR コードで取得できます）。

#### 端末間での認証情報の同期

暗号化同期は 0.25.0 以降で利用できます。全端末でプラグインのバージョンを揃えてください。初期設定では新しい認証情報を端末内に保存します。

1. 認証情報が一番揃っている端末で **サービス接続 → 暗号化同期を有効にする** を開き、専用のパスフレーズを12文字以上で設定して確認します。
2. `.obsidian/plugins/media-capture/data.json` を同期します。他の端末でファイルを受信したら **サービス接続 → 認証情報のロックを解除** を選び、同じパスフレーズを入力します。

認証情報は AES-256-GCM で暗号化され、解除鍵は端末のシークレットストレージに保存されます。パスフレーズは同期ファイルに含まれません。変更と削除も同期されます。パスフレーズは別に保管してください。

#### データとネットワーク

- **ローカルファイルと保管庫の範囲：** プラグインは現在の Obsidian 保管庫内のファイルのみを読み書きし、保管庫外のファイルにはアクセスしません。`data.json` には設定、`records.json` には取得済みメタデータと出力インデックスが保存されます。API キーやトークンは初期設定で Obsidian の端末内シークレットストレージに保存されます（暗号化同期を有効にした場合は AES-256-GCM で暗号化して `data.json` に保存）。端末間で同期する際は両方を保持し、設定を共有する前に認証情報を削除してください。サンプルのトラッキングデータは `Capture Sample` 内に保存されます。
- **保管庫スキャンと一括書き換え：** 基本のメディア取得では保管庫全体をスキャンしません。任意の**タスク記録**を有効にすると、完了タスク検出の基準を作るため Obsidian のキャッシュ経由で Markdown ノートを読み取ります。**既存記録へのテンプレート適用**は対象ノートを走査して書き換える前に全文プレビューを表示し、同フォルダに `.media-capture-backup` を保存しますが、一括更新前に保管庫をバックアップすることを推奨します。
- **アカウントとネットワークリクエスト：** 基本のメディア取得は無料で、アカウントや API キーは不要です。キャプチャとカバー修復ではメディアプラットフォーム、公開ディレクトリ、画像サービスへ接続します。任意の検索、同期、デイリーソースは利用者自身の外部アカウントまたは API キーを使用し、それぞれのプロバイダーにのみ接続します。DeepSeek にはテンプレートのプロンプトが送信され、Douban コレクションのリクエストにはログイン Cookie、任意の WeRead ハイライト同期には API Key が使用されます。**プラグインにテレメトリは含まれません。** プロバイダーの詳細とトラブルシューティングは [ユーザーガイド](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-ja) を参照してください。
- **言語とプラットフォーム：** UI は Obsidian の言語設定に追従し、5 言語（簡体字中国語・英語・フランス語・日本語・ドイツ語：`zh`、`en`、`fr`、`ja`、`de`）に対応しています。デスクトップとモバイルの両方で有効化できます。Windows 上の Chromium と WebKit で Obsidian の動作を模擬し、幅 320～1280 ピクセルでの取り込み画面と QR コード表示、エンジン間での認証情報のロック解除を確認しました。Android、iOS、macOS でのログイン、ファイル同期、再生は実機では未検証です。

#### 開発

```sh
npm ci
npm run check
```

ビルド出力は `release/media-capture/` に書き出されます。ローカルデプロイを行うには、`.deploy.example.json` を `.deploy.local.json` にコピーし、`vaultPath` に保管庫の絶対パスを設定して `npm run deploy` を実行してください。デプロイは設定と記録を保持したまま実行ファイルのみを更新します。ソースリポジトリはプラグインのインストール先ディレクトリと分けて管理してください。

#### ライセンス

[GNU General Public License v3.0 (`GPL-3.0-only`)](LICENSE)。サンプル人体図の出典と MIT ライセンスは [assets](sample/Capture%20Sample/assets/SOURCE.md) に記載されています。
