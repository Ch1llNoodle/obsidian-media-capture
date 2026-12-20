> [English](Getting-started.md) · [简体中文](Getting-started-zh-CN.md) · [Français](Getting-started-fr.md) · **日本語** · [Deutsch](Getting-started-de.md)

**Obsidian 1.11.4** 以降が必要です。

## インストール

### 方法 1: BRAT（推奨）

1. Obsidian の **コミュニティプラグイン** ブラウザから **BRAT** をインストールして有効化します。
2. リポジトリ `Ch1llNoodle/obsidian-media-capture` を追加し、公開されているリリースを選択します。
3. **設定 → コミュニティプラグイン** で **Media Capture** を有効化します。

### 方法 2: 手動インストール

1. [リリースページ](https://github.com/Ch1llNoodle/obsidian-media-capture/releases) から `main.js`、`manifest.json`、`styles.css` をダウンロードします。
2. 3 つのファイルを `<保管庫>/.obsidian/plugins/media-capture/` に配置します。
3. Obsidian を再読み込みし、**設定 → コミュニティプラグイン** で **Media Capture** を有効化します。

> [!IMPORTANT]
> 手動アップデート時は `main.js`、`manifest.json`、`styles.css` のみを置き換えてください。設定とキャプチャ履歴を保持するため、`data.json` と `records.json` はそのまま残します。

## 最初のアイテムを保存する

1. **Xiaoyuzhou**、**Apple Podcasts**、**Douban Podcasts** のエピソード共有リンク、または **YouTube** / **Bilibili** の完全な動画リンクをコピーします。
2. Obsidian 左リボンのキャプチャアイコンをクリックするか、コマンドパレットから **Media Capture: メディアをキャプチャ** を実行します。
3. リンクを貼り付けて **メディア情報を取得** を選択し、タイトル・ステータス・日付を確認します（取得に失敗した場合はタイトルを手動入力できます）。
4. フォーム下部の保存先プレビューを確認します。初回はデフォルトのログレイアウトのまま **保存して開く** を選択します。
5. 保存先のログまたはノートが自動で開きます。カバー画像が取得できなくても保存は妨げられず、ファイルエクスプローラーで保存場所を確認できます。

> [!NOTE]
> - **Apple Podcasts:** `i` クエリパラメータを含む個別エピソードのリンクを使用してください。
> - **Bilibili:** 短縮リンクは先にブラウザで開き、展開後の完全な URL をコピーしてください。

## 次のステップ

- **出力形式をカスタマイズする:** 集約ログから個別ノートや番組別ファイルへ切り替える方法は [保存レイアウト](Save-layouts-ja.md) を参照してください。
- **完了タスクを記録する:** 先に Obsidian のコアプラグイン **デイリーノート** を設定し、**タスク完了ログ** を有効化してから、通常の Markdown タスクを完了して当日のデイリーノートを開きます。
- **アプリ内ヘルプ:** 設定はデフォルトで **機能** タブが開きます。タイトル横のヘルプアイコンと **スタートガイドを開く** コマンドはいつでも利用できます。

> [!NOTE]
> モバイル環境でのキャプチャおよび外部再生の動作については、お使いの実機での確認が必要です。

---

[← ホーム](Home-ja.md) · [保存レイアウト →](Save-layouts-ja.md)
