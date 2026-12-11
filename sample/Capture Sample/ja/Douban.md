### Douban

[[Capture Sample/Start|言語を選択]]

#### 準備

Douban 同期を有効にし、Media Capture のサービス接続に `dbcl2` を含む Cookie を貼り付けて「ログイン状態を確認」を選びます。 書籍・シリーズ・映画・音楽を選んで新しい順に同期できます。シリーズ記録が有効な場合、視聴済みシリーズの同期時に視聴中の話数進捗も自動で完了記録されます。件数が多い場合は時間がかかることがあります。 リンクから本、映画、ドラマ、音楽、ゲーム、舞台、日記を個別に追加できます。

出力先：下部のマーカー範囲内。書影は image 配下に保存されます。マーカー外の手書きメモは保持されます。

上記のパスは Capture Sample からの相対パスです。

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "douban", lang: "ja", path: dv.current().file.path });
```

<!-- douban:start -->

<!-- douban:end -->

#### 個別の項目

<!-- douban:items -->

<!-- douban:/items -->

### メモ

[[Capture Sample/ja/はじめに|サンプルガイドに戻る]]
