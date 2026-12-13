# 設定

HTMLマクロの中の `<script type="application/json" class="tantou-config">` にJSONで書く。
書かなかった項目は既定値（`src/00-config.js` の `T.DEFAULTS`）になる。オブジェクトは項目ごとに混ぜ合わせ、配列は丸ごと置き換える。

## リソース・プログラムのテーブルが変わったとき

担当表の「行」は、このテーブルの1行。テーブルの形が変わっても、たいていは設定だけで追従できる。

| 変わったこと | 直すところ |
|---|---|
| 見出しの名前が変わった | `source.fields` に新しい見出しを足す（候補はいくつ書いてもよい） |
| 列が増えた・表に出したい | `source.fields` に足して、`columns` に並べる |
| 表が別のページに移った | `source.pageId` |
| ページ内の何番目の表かが変わった | `source.table`（0始まりの番号、または表の直前の見出しの文字） |
| 見出しが1行目ではない | `source.headerRow` |
| 表ではなくCSVやJSONの添付になった | `source.type` と `source.file` |
| 行を見分ける列が変わった | `source.key`（変えると、保存済みの紐付けは「紐付け切れ」になる） |
| まったく別の形になった | `src/20-source.js` の `T.adapters` に読み方を1つ足す |

結合セル（rowspan / colspan）は展開して読むので、グループ化のために縦に結合した列もそのまま使える。
セルにメンションがあれば、ユーザーの表示名にして出す。

### 例：見出しが「リソース名」「プログラム名」で、画面の列も出したい

```json
{
  "source": {
    "table": "リソース一覧",
    "fields": {
      "resource":   ["リソース名"],
      "program":    ["プログラム名"],
      "designer":   ["UIデザイナー"],
      "programmer": ["UIプログラマー"],
      "screen":     ["画面"]
    }
  },
  "columns": [
    { "type": "spec", "label": "仕様書" },
    { "type": "planner", "label": "プランナー" },
    { "field": "screen", "label": "画面" },
    { "field": "designer", "label": "デザイナー" },
    { "field": "programmer", "label": "プログラマー" },
    { "field": "resource", "label": "リソース", "mono": true },
    { "field": "program", "label": "プログラム", "mono": true }
  ]
}
```

### 例：添付のCSVから読む

```json
{ "source": { "type": "csv-attachment", "pageId": "12345", "file": "resources.csv" } }
```

## 項目

| 項目 | 既定値 | 内容 |
|---|---|---|
| `include` | `[]` | 仕様書を取ってくる配下。マクロの `data-include` が優先 |
| `exclude` | `[]` | 除外する配下。マクロの `data-exclude` が優先 |
| `title` | `"担当表"` | 表の上に出す名前 |
| `source.type` | `"confluence-table"` | 読み方：`confluence-table` / `csv-attachment` / `json-attachment` |
| `source.pageId` | このページ | テーブル（または添付）のあるページ。マクロの `data-source-page` でも指定できる |
| `source.table` | `0` | 何番目の表か、または表の直前の見出しの文字 |
| `source.headerRow` | `0` | 見出し行が何行目か |
| `source.file` | `""` | 添付ファイル名（csv / json のとき） |
| `source.fields` | リソース・プログラム・デザイナー・プログラマー | 中で使う列名と、表の見出しの候補 |
| `source.key` | `["resource","program"]` | 行を見分ける列。紐付けの保存キーになる（値を `::` でつなぐ） |
| `source.required` | `["resource"]` | この列が空の行は読み飛ばす |
| `columns` | 仕様書・プランナー・デザイナー・プログラマー・リソース・プログラム | 表に出す列。`type` は `spec` / `planner`、ほかは `field` で `source.fields` の列名を指定。`mono: true` で等幅 |
| `planner.label` | `"担当プランナー"` | 仕様書のページプロパティで担当プランナーを書く行の見出し |
| `store.pageId` | このページ | 紐付けを保存するページ。マクロの `data-store-page` でも指定できる |
| `store.key` | `"tantou-links"` | Content Property の名前。同じページに担当表を2つ置くときは別の名前にする |
| `store.chunkBytes` | `24000` | Content Property 1つに入れる量の目安。超えると分けて保存する |
| `search.pageSize` / `search.max` | `50` / `2000` | 仕様書の検索で1回に取る件数と上限 |

## 保存データ

```
tantou-links      … { "version": 2, "chunks": 2, "updated": "2026-12-13" }
tantou-links-0    … { "links": { "リソース::プログラム": ["ページID", …], … } }
tantou-links-1    … （量が多いときに続く）
```

保存は「保存して終了」のときだけ。読み込んだあとに誰かが保存していたら、上書きせずに止める。
削除された仕様書や範囲外の仕様書への紐付けは、表では未紐付けとして扱うが、データからは消さない（一時的に見えないだけのこともあるため）。
