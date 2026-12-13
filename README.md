# 担当表（Confluence用）

仕様書・プランナー・デザイナー・プログラマー・リソース・プログラムの担当をまとめた表。ConfluenceのHTMLマクロと、ページに添付した `tantou.js` で動く。

- 設置：[docs/setup.md](docs/setup.md)
- 設定（テーブルの形・列の並び）：[docs/config.md](docs/config.md)
- これまでの指示の履歴：[docs/prompts.md](docs/prompts.md)

## しくみ

- **行**：リソース・プログラムのテーブルの1行が、担当表の1行になる。デザイナー・プログラマーもこのテーブルから読む
- **仕様書**：行ごとに手動で紐付ける（複数可）。ふだんは閲覧用の表で、「編集」を押したときだけ変更できる
- **プランナー**：紐付けた仕様書のページプロパティ「担当プランナー」行にあるメンションから読む。読めなければ「不明」
- **未紐付け**：仕様書がない行。仕様書が削除された行、範囲外になった行も含む
- **保存**：手動の紐付けだけを Content Property に保存する。量が多いときは分けて保存する

## HTMLマクロ

```html
<div id="tantou-table" data-include="100, 200" data-exclude="190, 195">
  <script type="application/json" class="tantou-config">
  { "source": { "fields": { "resource": ["リソース名"], "program": ["プログラム名"] } } }
  </script>
</div>
<script src="/download/attachments/このページのID/tantou.js"></script>
```

仕様書の候補は、`data-include` / `data-exclude` から作ったCQL 1本で取る。

```
type=page AND ancestor IN (100,200) AND NOT ancestor IN (190,195) AND id NOT IN (190,195)
```

## 構成

テーブルの形が変わりやすいので、「どこから読むか」「どの列をどう出すか」は設定で、「どう読むか」はアダプタで差し替えられるようにしてある。画面は列の中身を知らない。

```
src/
  00-config.js   設定の既定値と、マクロからの読み込み        ← テーブルの形・列の並びはここ（またはマクロ側）
  10-api.js      Confluence REST API（ページ・検索・ユーザー・Content Property）
  20-source.js   リソース・プログラムのテーブルを読む（アダプタ：表 / CSV / JSON）
  30-specs.js    仕様書の取得と、担当プランナーの読み取り
  40-store.js    紐付けの保存（分割・競合の検出）
  50-view.js     画面（Shadow DOM。cfg.columns の順に描く）
  90-main.js     起動
build.js         src/ をつなげて dist/tantou.js を作る（node build.js、依存なし）
dist/tantou.js   ページに添付するファイル
confluence/macro.html  HTMLマクロに貼る内容
dev/preview.html       Confluenceなしで動作を確認するページ（REST APIを架空のデータに差し替え）
prototype/index.html   最初のプロトタイプ（見た目の確認用）
```

## 残っていること

- まとめるためだけの親ページ（例：「アウトゲーム」）を、仕様書の候補から外すかどうか
- 実際のConfluenceでの確認（REST API の応答・権限・件数が多いときの速さ）
