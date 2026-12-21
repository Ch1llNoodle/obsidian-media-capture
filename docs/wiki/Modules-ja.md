> [English](Modules.md) · [简体中文](Modules-zh-CN.md) · [Français](Modules-fr.md) · **日本語** · [Deutsch](Modules-de.md)

**設定 → Media Capture → 機能** で必要なモジュールだけを有効化してください。アプリ内ヘルプガイドでは各機能の準備・操作・結果を解説しており、設定画面はスイッチと構成に集中できるよう整理されています。

読書記録または豆瓣同期を有効にすると **書籍情報** が表示されます。版の表記を整理しても巻数と副題は残ります。微信読書から著者を取得できます。保管庫のスクリプトは豆瓣の詳細情報から空欄の著者と翻訳者を補完できます。

> [!NOTE]
> モジュールを無効化しても設定や既存の記録は保持され、新しい記録操作のみが停止されます。

## モジュール一覧

| モジュール | 操作入口 | 必要な準備 |
| --- | --- | --- |
| **メディアキャプチャ** | リボンアイコンまたは **メディアをキャプチャ** コマンド | 共有リンク（サービスキー不要） |
| **タスク完了ログ** | 通常の Markdown タスクを完了する | コア **デイリーノート** + ログ用見出しの設定 |
| **シリーズ記録** | 対応するシリーズ／コースページ | TMDB API Read Access Token（TV シリーズ）；任意の YouTube API Key（プレイリスト；Bilibili はキー不要） |
| **読書記録** | 対応する読書ページ | 書籍タイトルとページ範囲（キー不要）；任意の WeRead API Key（`wereadApiKey`、QR 取得対応）でハイライト同期 |
| **場所記録** | 対応する場所ページ | Amap Web Service Key |
| **学習同期** | 対応する学習同期ボタン | Maimemo Open API Token |
| **運動記録** | 対応する運動ページ | 動画 ID と筋肉部位の選択（サービスキー不要） |
| **Douban 同期** | 本・ドラマ・映画・音楽・ゲーム・舞台のコレクションを一括同期できます。リンクから本、映画、ドラマ、音楽、ゲーム、舞台、日記を個別に追加できます。 | `doubanCookie` |
| **デイリーノートソース** | 対応テンプレートから新しいノートを作成 | 有効化したソース + それぞれの認証情報 |

## 対応ページについて

Media Capture は記録・書き込み処理を提供し、インタラクティブなページや表示レイアウトは保管庫側で用意します。

> [!IMPORTANT]
> モジュールをオンにしたりトークンを入力したりするだけでは、本棚・地図・デイリーテンプレートは自動生成されません。スクリプトを書かずに各モジュールを試すには、[サンプル保管庫](Sample-vault-ja.md) からすぐ使えるサンプルページをコピーしてください。

### モジュールごとの挙動

- **シリーズ記録:** あるエピソードにチェックを入れると、その話数までの未視聴エピソードもまとめて完了扱いになります。チェックを外した場合はその 1 話のみが対象です。
- **読書記録:** 日ごとのページ範囲をそれぞれ独立して保存します。
- **学習同期:** 常にページのタイムゾーン（サンプル保管庫では `Asia/Shanghai`）における当日のみを対象とします。

## デイリーノートソース

位置情報、天気、月相、あいさつ、詩はそれぞれ独立して有効化でき、デフォルトはすべて **オフ** です。

- **月相はキー不要:** 認証情報なしで `wttr.in` を利用します。
- **安全なフォールバック:** 無効または取得失敗したソースは空の内容を返すため、テンプレート側でデフォルト値へフォールバックできます。
- **既存ノートを変更しない:** ソースを有効化しても既存のデイリーノートが書き換わることはありません。

### Douban API

キーワード検索は `{ title, url }` のリストを返します。検索が制限された場合は項目のリンクを直接入力してください。`imageFolder` を指定すると検証済みのカバーを保存します。取得結果には `id`、`kind`、`title`、`url`、`cover`、`date` が含まれます。

```js
const { services } = plugin.records;
const results = await services.searchDouban(keyword);
const item = await services.fetchDoubanItem(url, { imageFolder });
```

### WeRead API

**読書記録**と任意の WeRead API Key（`wrk-...`、**サービス接続**の「QR で取得」または手動入力）が必要です。正規化された書籍一覧（`bookId`、`title`、`author`、`cover`、`noteCount`、`reviewCount`、`sort`、`bookType`）と章順に並んだハイライト・メモ（`id`、`text`、`thought`、`chapterTitle`、`range`、`date`）を返します。

```js
const { services } = plugin.records;
const books = await services.fetchWereadNotebooks();
const { highlights } = await services.fetchWereadHighlights(books[0].bookId);
```

---

[← 保存レイアウト](Save-layouts-ja.md) · [サービス認証情報 →](Service-connections-ja.md)
