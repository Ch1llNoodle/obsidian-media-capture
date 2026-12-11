### Douban

[[Capture Sample/Start|言語を選択]]

#### 準備

Douban 同期を有効にします。Douban プラグインをインストールしてログインしてください。書籍・シリーズ・映画・音楽を選んで新しい順に同期できます。シリーズ記録が有効な場合、視聴済みシリーズの同期時に視聴中の話数進捗も自動で完了記録されます。件数が多い場合は時間がかかることがあります。

出力先：下部のマーカー範囲内。書影は image 配下に保存されます。マーカー外の手書きメモは保持されます。

上記のパスは Capture Sample からの相対パスです。

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "douban", lang: "ja", path: dv.current().file.path });
```

<!-- douban:start -->

<!-- douban:end -->

### メモ

[[Capture Sample/ja/はじめに|サンプルガイドに戻る]]
