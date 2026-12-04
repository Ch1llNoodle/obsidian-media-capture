### Douban

[[Capture Sample/Start|言語を選択]]

#### 準備

Douban 同期を有効にします。Douban プラグインをインストールしてログインしてください。このサンプルでは読了・読書中・読みたい書籍コレクションを同期します。冊数が多い場合は同期に時間がかかることがあります。

出力先：下部のマーカー範囲内。書影は image 配下に保存されます。マーカー外の手書きメモは保持されます。

上記のパスは Capture Sample からの相対パスです。

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "douban", lang: "ja", path: dv.current().file.path });
```

<!-- douban:start -->

<!-- douban:end -->

### メモ

[[Capture Sample/ja/はじめに|サンプルガイドに戻る]]
