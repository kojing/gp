/* ============================================================
 * 設定
 * テーブルの形・表に出す列・保存先は、ここの既定値か、
 * HTMLマクロの中の <script type="application/json" class="tantou-config"> で変える。
 * JSを書き換えなくても、たいていの変更はマクロ側の設定だけで追従できるようにしてある。
 * ============================================================ */
T.DEFAULTS = {
  // 表の上に出す名前
  title: "担当表",

  // 仕様書を取ってくる配下と、除外する配下（ページIDかページのURL。マクロの data-include / data-exclude でも指定できる）
  include: [],
  exclude: [],

  // リソース・プログラムのテーブル（担当表の「行」になるもの）
  source: {
    // 読み方。T.adapters に登録した名前（confluence-table / csv-attachment / json-attachment）
    type: "confluence-table",
    // テーブルのあるページのID。空ならこのページ
    pageId: "",
    // confluence-table：何番目の表か（0始まり）、または表の直前の見出しの文字
    table: 0,
    // confluence-table：見出し行が何行目か（0始まり）
    headerRow: 0,
    // csv-attachment / json-attachment：添付ファイル名
    file: "",
    // 列の対応。左が中で使う名前、右が表の見出しの候補（どれか一つに一致すればよい）
    fields: {
      resource: ["リソース", "リソース名", "Resource"],
      program: ["プログラム", "プログラム名", "クラス", "Program"],
      designer: ["デザイナー", "UIデザイナー", "担当デザイナー"],
      programmer: ["プログラマー", "UIプログラマー", "担当プログラマー"]
    },
    // 行を見分ける列。紐付けの保存キーになる（値を "::" でつなぐ）
    key: ["resource", "program"],
    // この列が空の行は読み飛ばす
    required: ["resource"]
  },

  // 表に出す列。並べ替え・追加・削除はここだけで済む
  //   type: "spec"（仕様書）/ "planner"（プランナー）/ 省略（source.fields の列）
  //   mono: true で等幅表示
  columns: [
    { type: "spec", label: "仕様書" },
    { type: "planner", label: "プランナー" },
    { field: "designer", label: "デザイナー" },
    { field: "programmer", label: "プログラマー" },
    { field: "resource", label: "リソース", mono: true },
    { field: "program", label: "プログラム", mono: true }
  ],

  // 仕様書のページプロパティで、担当プランナーを書く行の見出し
  planner: { label: "担当プランナー" },

  // 紐付けの保存先（Content Property）。pageId が空ならこのページ
  store: { pageId: "", key: "tantou-links", chunkBytes: 24000 },

  // 仕様書の取得：1回の検索で取る件数と、取る上限
  search: { pageSize: 50, max: 2000 }
};

// 深いマージ（配列は丸ごと置き換え）
T.merge = function merge(base, over) {
  if (over == null) return base;
  if (Array.isArray(base) || Array.isArray(over) || typeof base !== "object" || typeof over !== "object") return over;
  const out = Object.assign({}, base);
  for (const k of Object.keys(over)) out[k] = k in base ? merge(base[k], over[k]) : over[k];
  return out;
};

// ページIDかURLを、カンマ・空白・改行区切りで複数
T.parseIds = function (v) {
  const list = Array.isArray(v) ? v : String(v || "").split(/[\s,、]+/);
  return list.map(String).filter(Boolean).map((x) => {
    const m = /pageId=(\d+)/.exec(x) || /\/pages\/(\d+)/.exec(x);
    return m ? m[1] : x.replace(/\D/g, "");
  }).filter(Boolean);
};

// マクロの要素から設定を作る
T.readConfig = function (host) {
  let json = {};
  const el = host.querySelector("script.tantou-config");
  if (el) {
    try { json = JSON.parse(el.textContent || "{}"); }
    catch (e) { throw new Error("マクロの設定（tantou-config）がJSONとして読めません：" + e.message); }
  }
  const cfg = T.merge(T.DEFAULTS, json);
  const d = host.dataset;
  if (d.include != null) cfg.include = d.include;
  if (d.exclude != null) cfg.exclude = d.exclude;
  if (d.sourcePage) cfg.source.pageId = d.sourcePage;
  if (d.storePage) cfg.store.pageId = d.storePage;
  cfg.include = T.parseIds(cfg.include);
  cfg.exclude = T.parseIds(cfg.exclude);
  cfg.source.pageId = T.parseIds(cfg.source.pageId)[0] || T.env.pageId;
  cfg.store.pageId = T.parseIds(cfg.store.pageId)[0] || T.env.pageId;
  if (!cfg.include.length) throw new Error("仕様書を取ってくる配下（data-include）が指定されていません");
  return cfg;
};
