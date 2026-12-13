/*! tantou.js 0.1.0 — 担当表（Confluence HTMLマクロ用）。src/ から node build.js で生成。直接編集しない */
(function () {
"use strict";
if (window.Tantou && window.Tantou.loaded) return;
const T = { loaded: true, version: "0.1.0" };
// ---- 00-config.js ----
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

// ---- 10-api.js ----
/* ============================================================
 * Confluence（Server / Data Center）の REST API
 * 画面やテーブルの形には関わらない。通信はすべてここを通す。
 * ============================================================ */
T.env = (function () {
  const meta = (n) => (document.querySelector('meta[name="' + n + '"]') || {}).content || "";
  const ajs = window.AJS && window.AJS.params || {};
  const base = (window.AJS && typeof window.AJS.contextPath === "function" ? window.AJS.contextPath() : meta("ajs-context-path")) || "";
  return {
    base: base.replace(/\/+$/, ""),
    pageId: String(ajs.pageId || meta("ajs-page-id") || ""),
    pageUrl: (id) => base.replace(/\/+$/, "") + "/pages/viewpage.action?pageId=" + encodeURIComponent(id)
  };
})();

T.api = (function () {
  const url = (p) => T.env.base + p;

  async function req(method, path, body) {
    const opt = { method, credentials: "same-origin", headers: { Accept: "application/json" } };
    if (body !== undefined) {
      opt.headers["Content-Type"] = "application/json";
      opt.headers["X-Atlassian-Token"] = "no-check";
      opt.body = JSON.stringify(body);
    }
    const r = await fetch(url(path), opt);
    if (r.status === 404) return null;
    if (!r.ok) {
      const e = new Error(method + " " + path + " → " + r.status);
      e.status = r.status;
      throw e;
    }
    const ct = r.headers.get("content-type") || "";
    return ct.includes("json") ? r.json() : r.text();
  }

  // 同時に走らせる数を絞って順に処理する
  async function pool(items, n, fn) {
    const out = new Array(items.length);
    let i = 0;
    const run = async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } };
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, run));
    return out;
  }

  return {
    req, pool,

    // ページ本文（storage形式）
    async page(id) {
      const j = await req("GET", "/rest/api/content/" + encodeURIComponent(id) + "?expand=body.storage,version");
      if (!j) throw new Error("ページ " + id + " が見つかりません（権限がない可能性もあります）");
      return { id: j.id, title: j.title, storage: (j.body && j.body.storage && j.body.storage.value) || "" };
    },

    // 添付ファイルの中身（テキスト）
    async attachment(pageId, file) {
      const t = await req("GET", "/download/attachments/" + encodeURIComponent(pageId) + "/" + encodeURIComponent(file) + "?api=v2");
      if (t == null) throw new Error("添付ファイル " + file + " が見つかりません");
      return typeof t === "string" ? t : JSON.stringify(t);
    },

    // CQL検索（全件をページングして取る）
    async search(cql, expand, pageSize, max) {
      const out = [];
      for (let start = 0; start < max; start += pageSize) {
        const j = await req("GET", "/rest/api/content/search?cql=" + encodeURIComponent(cql) +
          "&expand=" + encodeURIComponent(expand) + "&limit=" + pageSize + "&start=" + start);
        const rs = (j && j.results) || [];
        out.push(...rs);
        if (rs.length < pageSize) break;
      }
      return out;
    },

    // ユーザーキー → 表示名（同じキーは一度だけ問い合わせる）
    users: (function () {
      const cache = new Map();
      return async function (keys) {
        const need = [...new Set(keys)].filter((k) => k && !cache.has(k));
        await pool(need, 4, async (k) => {
          try {
            const j = await req("GET", "/rest/api/user?key=" + encodeURIComponent(k));
            cache.set(k, j ? (j.displayName || j.username || k) : null);
          } catch (e) { cache.set(k, null); }
        });
        const m = {};
        keys.forEach((k) => { m[k] = cache.get(k) || null; });
        return m;
      };
    })(),

    // Content Property
    async getProp(pageId, key) {
      return req("GET", "/rest/api/content/" + encodeURIComponent(pageId) + "/property/" + encodeURIComponent(key));
    },
    async putProp(pageId, key, value, prev) {
      if (prev) return req("PUT", "/rest/api/content/" + encodeURIComponent(pageId) + "/property/" + encodeURIComponent(key),
        { key, value, version: { number: prev.version.number + 1, minorEdit: true } });
      return req("POST", "/rest/api/content/" + encodeURIComponent(pageId) + "/property", { key, value });
    }
  };
})();

// ---- 20-source.js ----
/* ============================================================
 * リソース・プログラムのテーブルを読む
 *
 * 流れ：アダプタ（表の読み方）→ 見出しで列を対応付け → 行（キー付き）にする
 * テーブルの置き場所や形が変わったときは、
 *   - 見出しの名前が変わった  → 設定の source.fields に候補を足す
 *   - 表の位置が変わった      → 設定の source.table / headerRow / pageId
 *   - 表ではなくファイルになった → source.type を csv-attachment / json-attachment に
 *   - まったく別の形になった    → T.adapters に読み方を1つ足す（records を返すだけ）
 * ============================================================ */

// storage形式（XHTML）を読む。HTMLとして読むので &nbsp; などの文字参照もそのまま通る
T.parseStorage = function (storage) {
  return new DOMParser().parseFromString("<body>" + (storage || "") + "</body>", "text/html");
};
// セルの中身：文字と、メンションされたユーザーのキー
T.cellOf = function (el) {
  if (!el) return { text: "", users: [] };
  const users = [...el.getElementsByTagName("ri:user")].map((u) => u.getAttribute("ri:userkey") || u.getAttribute("ri:username")).filter(Boolean);
  return { text: (el.textContent || "").replace(/\s+/g, " ").trim(), users };
};
const norm = (s) => String(s || "").replace(/[\s　]+/g, "").toLowerCase();

// ---------- アダプタ：どれも { headers: [...], records: [ { 見出し: {text, users} } ] } を返す ----------
T.adapters = {
  // Confluenceのページにある表
  "confluence-table": async function (src) {
    const page = await T.api.page(src.pageId);
    const doc = T.parseStorage(page.storage);
    const tables = [...doc.getElementsByTagName("table")];
    if (!tables.length) throw new Error("ページ「" + page.title + "」に表がありません");
    let table;
    if (typeof src.table === "number") table = tables[src.table];
    else {
      // 見出しの文字で探す：その見出しより後にある最初の表
      const h = [...doc.querySelectorAll("h1,h2,h3,h4,h5,h6")].find((x) => norm(x.textContent).includes(norm(src.table)));
      table = h && tables.find((t) => h.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING);
    }
    if (!table) throw new Error("ページ「" + page.title + "」で、指定した表（" + src.table + "）が見つかりません");

    // 結合セル（rowspan / colspan）を展開して、マス目にする
    const grid = [];
    [...table.rows].forEach((tr, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      [...tr.cells].forEach((td) => {
        while (grid[r][c]) c++;
        const cell = T.cellOf(td);
        const rs = Math.max(1, +td.rowSpan || 1), cs = Math.max(1, +td.colSpan || 1);
        for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) {
          grid[r + i] = grid[r + i] || [];
          grid[r + i][c + j] = cell;
        }
        c += cs;
      });
    });
    const head = (grid[src.headerRow] || []).map((x) => (x ? x.text : ""));
    const records = grid.slice(src.headerRow + 1).map((row) => {
      const o = {};
      head.forEach((h, i) => { if (h) o[h] = row[i] || { text: "", users: [] }; });
      return o;
    });
    return { headers: head.filter(Boolean), records, from: page.title };
  },

  // 添付のCSV（1行目が見出し）
  "csv-attachment": async function (src) {
    const rows = T.parseCsv(await T.api.attachment(src.pageId, src.file));
    const head = (rows.shift() || []).map((x) => x.trim());
    const records = rows.filter((r) => r.some((x) => x.trim())).map((r) => {
      const o = {};
      head.forEach((h, i) => { if (h) o[h] = { text: (r[i] || "").trim(), users: [] }; });
      return o;
    });
    return { headers: head.filter(Boolean), records, from: src.file };
  },

  // 添付のJSON（オブジェクトの配列）
  "json-attachment": async function (src) {
    const data = JSON.parse(await T.api.attachment(src.pageId, src.file));
    const list = Array.isArray(data) ? data : data.rows || [];
    const head = [...new Set(list.flatMap((x) => Object.keys(x)))];
    const records = list.map((x) => {
      const o = {};
      head.forEach((h) => { o[h] = { text: x[h] == null ? "" : String(x[h]).trim(), users: [] }; });
      return o;
    });
    return { headers: head, records, from: src.file };
  }
};

T.parseCsv = function (text) {
  const rows = [];
  let row = [], cell = "", q = false;
  text = String(text).replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
};

// 表を読んで、担当表の行にする
// 返り値：{ rows: [{ key, f: { 列名: 表示する文字 } }], report: { from, headers, matched, missing, skipped, duplicates } }
T.loadRows = async function (cfg) {
  const src = cfg.source;
  const adapter = T.adapters[src.type];
  if (!adapter) throw new Error("source.type「" + src.type + "」の読み方がありません（使えるもの：" + Object.keys(T.adapters).join(" / ") + "）");
  const { headers, records, from } = await adapter(src);

  // 見出しの対応付け
  const matched = {}, missing = [];
  for (const [field, cands] of Object.entries(src.fields)) {
    const list = Array.isArray(cands) ? cands : [cands];
    const h = headers.find((x) => list.some((c) => norm(c) === norm(x)));
    if (h) matched[field] = h; else missing.push(field);
  }
  const lost = src.key.filter((k) => !matched[k]);
  if (lost.length) throw new Error("行を見分ける列（" + lost.join("、") + "）が表の見出しに見つかりません。見出し：" + headers.join("、"));

  // メンションされたユーザーをまとめて名前にする
  const keys = records.flatMap((r) => Object.values(matched).flatMap((h) => (r[h] ? r[h].users : [])));
  const names = keys.length ? await T.api.users(keys) : {};

  const rows = [], seen = new Set(), duplicates = [];
  let skipped = 0;
  for (const r of records) {
    const f = {};
    for (const [field, h] of Object.entries(matched)) {
      const c = r[h] || { text: "", users: [] };
      f[field] = c.users.length ? c.users.map((k) => names[k] || c.text || "不明なユーザー").join("、") : c.text;
    }
    if ((src.required || []).some((k) => !f[k])) { skipped++; continue; }
    const key = src.key.map((k) => f[k]).join("::");
    if (seen.has(key)) { duplicates.push(key); continue; }
    seen.add(key);
    rows.push({ key, f });
  }
  return { rows, report: { from, headers, matched, missing, skipped, duplicates } };
};

// ---- 30-specs.js ----
/* ============================================================
 * 仕様書（取得範囲の配下のページ）と、担当プランナーの読み取り
 * ============================================================ */
T.cql = function (cfg) {
  const L = (a) => a.join(",");
  let q = "type=page AND ancestor IN (" + L(cfg.include) + ")";
  if (cfg.exclude.length) q += " AND NOT ancestor IN (" + L(cfg.exclude) + ") AND id NOT IN (" + L(cfg.exclude) + ")";
  return q;
};

// ページプロパティ（details マクロ）の「担当プランナー」行から、メンションのユーザーキーを取る
//   st: ok（読めた）/ noprop（ページプロパティなし）/ norow（行なし）/ text（文字で書かれている）/ blank（空欄）
T.readPlanner = function (storage, label) {
  const doc = T.parseStorage(storage);
  const macros = [...doc.getElementsByTagName("ac:structured-macro")].filter((m) => m.getAttribute("ac:name") === "details");
  if (!macros.length) return { st: "noprop", keys: [] };
  for (const m of macros) {
    for (const tr of m.getElementsByTagName("tr")) {
      const c = [...tr.children];
      if (c.length < 2 || c[0].textContent.replace(/\s+/g, "") !== label.replace(/\s+/g, "")) continue;
      const cell = T.cellOf(c[1]);
      if (cell.users.length) return { st: "ok", keys: cell.users };
      return { st: cell.text ? "text" : "blank", keys: [] };
    }
  }
  return { st: "norow", keys: [] };
};
T.PL_MSG = { noprop: "ページプロパティなし", norow: "「担当プランナー」行なし", text: "文字で書かれている（メンションでない）", blank: "空欄", ok: "" };

// 返り値：[{ id, title, path, pl: { st, names } }]（タイトル順）
T.loadSpecs = async function (cfg) {
  const res = await T.api.search(T.cql(cfg), "body.storage,ancestors", cfg.search.pageSize, cfg.search.max);
  const specs = res.map((p) => {
    const pl = T.readPlanner(p.body && p.body.storage ? p.body.storage.value : "", cfg.planner.label);
    // パンくず：取得範囲の起点より下だけ
    const anc = p.ancestors || [];
    const i = anc.map((a) => String(a.id)).findIndex((id) => cfg.include.includes(id));
    const path = anc.slice(i < 0 ? 0 : i).map((a) => a.title).join(" / ");
    return { id: String(p.id), title: p.title, path, pl };
  });
  const names = await T.api.users(specs.flatMap((s) => s.pl.keys));
  specs.forEach((s) => {
    if (s.pl.st === "ok") {
      s.pl.names = s.pl.keys.map((k) => names[k]).filter(Boolean);
      if (!s.pl.names.length) s.pl.st = "text";
    } else s.pl.names = [];
  });
  return specs.sort((a, b) => (a.path + "/" + a.title).localeCompare(b.path + "/" + b.title, "ja"));
};

// ---- 40-store.js ----
/* ============================================================
 * 紐付けの保存（Content Property）
 *
 *  tantou-links      … 目次 { version, chunks, updated, by }
 *  tantou-links-0..N … 本体 { links: { "キー": ["ページID", ...] } }
 *
 * Content Property 1つに入る量には限りがあるので、chunkBytes ごとに分けて保存する。
 * 保存は「保存して終了」のときだけ。読み込んだあとに誰かが保存していたら、上書きせずに止める。
 * ============================================================ */
T.store = (function () {
  async function load(cfg) {
    const { pageId, key } = cfg.store;
    const index = await T.api.getProp(pageId, key);
    const links = {};
    const chunks = [];
    if (index) {
      const n = (index.value && index.value.chunks) || 0;
      const got = await T.api.pool([...Array(n).keys()], 4, (i) => T.api.getProp(pageId, key + "-" + i));
      got.forEach((c, i) => {
        chunks[i] = c;
        Object.assign(links, (c && c.value && c.value.links) || {});
      });
      // 古い形式（1件だけ文字列で入っている）は配列に直す
      for (const k in links) if (!Array.isArray(links[k])) links[k] = [links[k]];
    }
    return { links, index, chunks, updated: index && index.value ? index.value.updated : "" };
  }

  // links を chunkBytes ごとに分ける
  function split(links, limit) {
    const out = [];
    let cur = {}, size = 2;
    for (const [k, v] of Object.entries(links)) {
      const s = JSON.stringify(k).length + JSON.stringify(v).length + 2;
      if (size + s > limit && Object.keys(cur).length) { out.push(cur); cur = {}; size = 2; }
      cur[k] = v; size += s;
    }
    if (Object.keys(cur).length || !out.length) out.push(cur);
    return out;
  }

  async function save(cfg, state, links, today) {
    const { pageId, key, chunkBytes } = cfg.store;
    // 誰かが先に保存していないか
    const now = await T.api.getProp(pageId, key);
    const was = state.index ? state.index.version.number : 0;
    if ((now ? now.version.number : 0) !== was) {
      const e = new Error("読み込んだあとに、ほかの人が保存しています。ページを再読み込みしてから編集し直してください。");
      e.conflict = true;
      throw e;
    }
    const parts = split(links, chunkBytes);
    for (let i = 0; i < parts.length; i++) {
      const prev = state.chunks[i] || await T.api.getProp(pageId, key + "-" + i);
      state.chunks[i] = await T.api.putProp(pageId, key + "-" + i, { links: parts[i] }, prev);
    }
    const value = { version: 2, chunks: parts.length, updated: today };
    state.index = await T.api.putProp(pageId, key, value, now);
    state.updated = today;
    return state;
  }

  return { load, save, split };
})();

// ---- 50-view.js ----
/* ============================================================
 * 画面（Shadow DOM の中に描く。Confluenceのスタイルとぶつからない）
 * 列の並びは cfg.columns で決まる。ここは列の中身を知らない。
 * ============================================================ */
T.CSS = `
:host{all:initial;display:block}
.root{position:relative;color-scheme:light;--bg:#fff;--surface:#f4f6f9;--fg:#1d2330;--muted:#667085;--line:#d6dbe3;--accent:#1f5fbf;--accent-fg:#fff;--warn-bg:#fff4e0;--warn-fg:#8a4b00;--gap:#e24b4a;
  font:14px/1.6 "Hiragino Sans","Yu Gothic UI","Meiryo",system-ui,sans-serif;color:var(--fg);background:var(--bg);display:grid;gap:10px}
*{box-sizing:border-box;min-width:0}
button,input,select{font:inherit;color:inherit}
button{padding:6px 10px;border:1px solid var(--line);border-radius:6px;background:var(--bg);cursor:pointer;white-space:nowrap}
button:hover{border-color:var(--accent)}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-fg)}
button:disabled{opacity:.5;cursor:default}
:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
input[type=search],select{padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg)}
input[type=checkbox]{appearance:none;-webkit-appearance:none;margin:0;width:16px;height:16px;border:1.5px solid #98a2b3;border-radius:4px;background:#fff;cursor:pointer;display:inline-grid;place-content:center;vertical-align:middle}
input[type=checkbox]:hover{border-color:var(--accent)}
input[type=checkbox]:checked{background:var(--accent);border-color:var(--accent)}
input[type=checkbox]:checked::after{content:"";width:8px;height:4px;border:2px solid #fff;border-top:0;border-right:0;transform:translateY(-1px) rotate(-45deg)}
[hidden]{display:none!important}
.muted{color:var(--muted);font-size:13px}
.head{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px}
.head b{font-size:17px}
.tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.tools .grow{flex:1 1 220px}.tools input[type=search]{width:100%}
.fseg{display:inline-flex;gap:2px;background:var(--surface);border-radius:999px;padding:3px}
.fseg button{border:0;background:none;border-radius:999px;padding:4px 12px;font-size:13px;color:var(--muted)}
.fseg button b{margin-left:4px;color:var(--fg)}.fseg button.alert b{color:var(--gap)}
.fseg button.on{background:var(--bg);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.15);font-weight:600}
.root:not(.editing) .ed,.root:not(.editing) .ck,.root.editing .vw{display:none!important}
.banner{padding:8px 10px;border-radius:8px;background:var(--warn-bg);color:var(--warn-fg);display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:13px}
.bulk{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-left:auto;color:var(--fg)}
.bulk select{max-width:240px}
.msg{padding:8px 10px;border-radius:8px;font-size:13px;background:var(--surface)}
.msg.err{background:#fdecec;color:#a12c2b}
.tbl{border:1px solid var(--line);border-radius:10px;overflow-x:auto}
table{width:100%;min-width:960px;border-collapse:collapse}
th,td{padding:7px 10px;border-top:1px solid var(--line);text-align:left;vertical-align:top}
thead th{border-top:0;background:var(--surface);font-size:13px;color:var(--muted);font-weight:600;white-space:nowrap}
tbody td{padding-top:9px;white-space:nowrap}
tbody td.lines{padding-top:7px;white-space:normal}
tbody tr:nth-child(even){background:#f8f9fb}
tbody tr:hover{background:#eef2f8}
tr.sel{background:color-mix(in srgb,var(--accent) 8%,transparent)!important}
th.ck,td.ck{width:36px;text-align:center;padding-inline:6px}td.ck{padding-top:11px}
.mono{font:13px/1.4 "SFMono-Regular",Consolas,Menlo,monospace}
.lst{display:flex;flex-direction:column;align-items:flex-start;gap:4px}
.ln{display:flex;align-items:center;min-height:26px}
a.spec{color:var(--accent);font-weight:600;text-decoration:none}a.spec:hover{text-decoration:underline}
.tag{display:inline-block;padding:1px 8px;border-radius:999px;font-size:12px;border:1px solid var(--line);background:var(--surface);color:var(--muted);white-space:nowrap}
.t-un{color:var(--gap);border-color:color-mix(in srgb,var(--gap) 45%,transparent);background:color-mix(in srgb,var(--gap) 8%,transparent)}
.t-q{color:var(--warn-fg);border-color:transparent;background:var(--warn-bg)}
.chip{display:inline-flex;align-items:center;gap:2px;padding:2px 2px 2px 10px;border-radius:999px;background:color-mix(in srgb,var(--accent) 10%,transparent);color:var(--accent);font-weight:600;font-size:13px}
.chip-x{border:0;background:none;padding:0 6px;border-radius:999px;color:var(--muted);line-height:1.4}
.chip-x:hover{color:var(--gap);background:var(--bg)}
.pick{padding:3px 10px;border:1px dashed var(--accent);border-radius:8px;color:var(--accent)}
.pick.empty{border-color:var(--gap);color:var(--gap)}
.empty-row td{text-align:center;color:var(--muted);padding:24px}
.pop{position:absolute;z-index:20;width:min(340px,92vw);background:var(--bg);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.15);padding:4px}
.pop input{width:100%;margin-bottom:4px}
.pop ul{list-style:none;margin:0;padding:0;max-height:320px;overflow:auto}
.pop li button{display:flex;gap:8px;width:100%;border:0;border-radius:6px;padding:8px 10px;background:none;text-align:left;white-space:normal}
.pop li button:hover{background:var(--surface)}
.pop li button.cur{color:var(--accent);font-weight:600}
.pop .ckm{width:16px;flex:none;color:var(--accent);font-weight:700}
.pop .tx{display:flex;flex-direction:column}
.pop small{color:var(--muted);font-size:12px;font-weight:400}
.pop-foot{padding:6px 10px 2px;border-top:1px solid var(--line);margin-top:4px;color:var(--muted);font-size:12px}
details.diag{border:1px solid var(--line);border-radius:10px;padding:10px 12px}
details.diag summary{cursor:pointer;font-weight:600}
.dgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:12px;margin-top:10px;align-items:start}
.card{display:grid;gap:6px}
.card-title{font-weight:600}
.list{list-style:none;margin:0;padding:0;border:1px solid var(--line);border-radius:8px;overflow:hidden;max-height:420px;overflow-y:auto}
.list li{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;padding:7px 10px;border-top:1px solid var(--line)}
.list li:first-child{border-top:0}
.list .grow{flex:1 1 160px}
pre{margin:0;padding:8px 10px;background:var(--surface);border-radius:8px;font:12px/1.5 "SFMono-Regular",Consolas,Menlo,monospace;white-space:pre-wrap;word-break:break-all}
dl{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:0;font-size:13px}dt{color:var(--muted)}dd{margin:0}
`;

T.View = function (host) {
  let cfg = null;   // show() のときに決まる
  const sh = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
  sh.innerHTML = "<style>" + T.CSS + "</style><div class=\"root\"><div class=\"msg\">読み込み中…</div></div>";
  const root = sh.querySelector(".root");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const tag = (c, t) => '<span class="tag ' + c + '">' + esc(t) + "</span>";
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

  // ---------- 状態 ----------
  const S = { rows: [], report: null, specs: [], byId: {}, store: null, links: {}, snap: "", editing: false, hist: [], sel: new Set(), filter: "all", q: "", pop: null, note: "" };
  const ids = (k) => S.links[k] || [];
  const valid = (k) => ids(k).filter((id) => S.byId[id]);              // 削除された仕様書・範囲外は数えない
  const setLinks = (k, list) => { list = [...new Set(list)]; if (list.length) S.links[k] = list; else delete S.links[k]; };
  const changed = () => S.editing && JSON.stringify(S.links) !== S.snap;
  const commit = (fn) => { if (!S.editing) return; S.hist.push(JSON.stringify(S.links)); if (S.hist.length > 50) S.hist.shift(); fn(); render(); };
  const stateOf = (r) => { const ss = valid(r.key).map((id) => S.byId[id]); return { ss, k: !ss.length ? "un" : ss.every((s) => s.pl.st === "ok") ? "ok" : "q" }; };

  // ---------- 骨組み ----------
  function frame() {
    root.innerHTML = `
      <div class="head"><b>${esc(cfg.title || "担当表")}</b><span class="muted" id="sub"></span></div>
      <div class="tools">
        <div class="fseg" id="filters" role="group" aria-label="絞り込み"></div>
        <div class="grow"><input type="search" id="q" placeholder="リソース・プログラム・担当者・仕様書で検索" aria-label="検索"></div>
        <button class="primary vw" id="edit">編集</button>
        <button class="ed" id="undo" disabled>元に戻す</button>
        <button class="ed" id="cancel">キャンセル</button>
        <button class="primary ed" id="save">保存して終了</button>
      </div>
      <div class="msg" id="note" hidden></div>
      <div class="banner ed">
        <span><b>編集中</b>：「保存して終了」を押すまで保存されません<span id="dirty"></span></span>
        <div class="bulk" id="bulk" hidden><b id="selN"></b>を <select id="bulkSel" aria-label="まとめて操作する仕様書"></select>
          <button class="primary" id="bulkAdd">を追加</button><button id="bulkRemove">を外す</button><button id="bulkClear">すべて外す</button></div>
      </div>
      <div class="tbl"><table><thead><tr id="thead"></tr></thead><tbody id="rows"></tbody></table></div>
      <details class="diag"><summary>設定と読み取り結果</summary><div class="dgrid" id="diag"></div></details>`;
    const $ = (id) => root.querySelector("#" + id);
    $("thead").innerHTML = '<th class="ck"><input type="checkbox" id="all" aria-label="表示中をすべて選択"></th>' +
      cfg.columns.map((c) => "<th>" + esc(c.label) + "</th>").join("");
    $("bulkSel").innerHTML = S.specs.map((p) => '<option value="' + esc(p.id) + '">' + esc(p.title) + "</option>").join("");
    $("q").addEventListener("input", (e) => { S.q = e.target.value.trim().toLowerCase(); render(); });
    $("edit").addEventListener("click", () => { S.editing = true; S.snap = JSON.stringify(S.links); S.hist = []; S.sel.clear(); note(""); render(); });
    $("cancel").addEventListener("click", () => { S.links = JSON.parse(S.snap); stopEdit(); });
    $("undo").addEventListener("click", () => { if (S.hist.length) { S.links = JSON.parse(S.hist.pop()); render(); } });
    $("save").addEventListener("click", save);
    $("bulkAdd").addEventListener("click", () => bulk((k, id) => [...valid(k), id]));
    $("bulkRemove").addEventListener("click", () => bulk((k, id) => valid(k).filter((x) => x !== id)));
    $("bulkClear").addEventListener("click", () => bulk(() => []));
    root.addEventListener("change", (e) => {
      const t = e.target;
      if (t.id === "all") { root.querySelectorAll("[data-sel]").forEach((c) => (t.checked ? S.sel.add(c.dataset.sel) : S.sel.delete(c.dataset.sel))); render(); }
      else if (t.dataset.sel != null) { t.checked ? S.sel.add(t.dataset.sel) : S.sel.delete(t.dataset.sel); render(); }
    });
    root.addEventListener("click", onClick);
    document.addEventListener("click", (e) => { if (S.pop && !e.composedPath().includes(S.pop)) closePop(); });
    window.addEventListener("beforeunload", (e) => { if (changed()) { e.preventDefault(); e.returnValue = ""; } });
  }
  const $ = (id) => root.querySelector("#" + id);

  function bulk(fn) {
    const id = $("bulkSel").value;
    commit(() => S.sel.forEach((k) => setLinks(k, fn(k, id))));
    S.sel.clear(); render();
  }
  function stopEdit() { S.editing = false; S.hist = []; S.sel.clear(); closePop(); render(); }
  function note(text, err) { S.note = text; const n = $("note"); if (!n) return; n.hidden = !text; n.textContent = text; n.className = "msg" + (err ? " err" : ""); }

  async function save() {
    const btn = $("save");
    if (!changed()) { stopEdit(); return; }
    btn.disabled = true; btn.textContent = "保存中…";
    try {
      // 無効な紐付け（削除された仕様書・範囲外）は、読めなかっただけかもしれないので残す
      await T.store.save(cfg, S.store, S.links, today());
      stopEdit(); note("保存しました");
    } catch (e) {
      note((e.conflict ? "" : "保存できませんでした：") + e.message + (e.status === 403 ? "（このページを編集する権限が必要です）" : ""), true);
    } finally { btn.disabled = false; btn.textContent = "保存して終了"; }
  }

  // ---------- クリック ----------
  function onClick(e) {
    const t = e.target;
    const f = t.closest("[data-f]");
    if (f) { S.filter = f.dataset.f; render(); return; }
    const pk = t.closest(".pick");
    if (pk) { e.stopPropagation(); openPop(pk); return; }
    const rm = t.closest("[data-rm]");
    if (rm) { const k = rm.dataset.rm, id = rm.dataset.id; commit(() => setLinks(k, valid(k).filter((x) => x !== id))); return; }
    const d = t.closest("[data-del]");
    if (d) commit(() => delete S.links[d.dataset.del]);
  }

  // ---------- 表 ----------
  function cell(col, r, st) {
    if (col.type === "spec") {
      if (S.editing) {
        return '<td class="lines"><div class="lst">' + st.ss.map((s) =>
          '<span class="ln"><span class="chip">' + esc(s.title) + '<button class="chip-x" data-rm="' + esc(r.key) + '" data-id="' + esc(s.id) + '" aria-label="' + esc(s.title) + 'を外す">×</button></span></span>').join("") +
          '<button class="pick ' + (st.ss.length ? "" : "empty") + '" data-k="' + esc(r.key) + '">' + (st.ss.length ? "＋ 追加" : "仕様書を選ぶ") + "</button></div></td>";
      }
      return '<td class="lines"><div class="lst">' + (st.ss.length
        ? st.ss.map((s) => '<span class="ln"><a class="spec" href="' + esc(T.env.pageUrl(s.id)) + '" target="_blank" rel="noopener">' + esc(s.title) + "</a></span>").join("")
        : '<span class="ln">' + tag("t-un", "未紐付け") + "</span>") + "</div></td>";
    }
    if (col.type === "planner") {
      // 仕様書1つにつき1行。仕様書の列と高さをそろえる
      return '<td class="lines"><div class="lst">' + (st.ss.length
        ? st.ss.map((s) => '<span class="ln">' + (s.pl.st === "ok" ? esc(s.pl.names.join("、")) : tag("t-q", "不明")) + "</span>").join("")
        : '<span class="ln">—</span>') + "</div></td>";
    }
    return '<td class="' + (col.mono ? "mono" : "") + '">' + esc(r.f[col.field] || "") + "</td>";
  }

  function render() {
    root.classList.toggle("editing", S.editing);
    const states = S.rows.map((r) => ({ r, st: stateOf(r) }));
    const n = { all: states.length, un: states.filter((x) => x.st.k === "un").length, q: states.filter((x) => x.st.k === "q").length };
    $("filters").innerHTML = [["all", "すべて"], ["un", "未紐付け"], ["q", "プランナー不明"]].map(([k, l]) =>
      '<button class="' + (S.filter === k ? "on " : "") + (k !== "all" && n[k] ? "alert" : "") + '" data-f="' + k + '" aria-pressed="' + (S.filter === k) + '">' + l + "<b>" + n[k] + "</b></button>").join("");
    $("sub").textContent = S.store && S.store.updated ? "最終更新 " + S.store.updated : "";

    const vis = states.filter(({ r, st }) => {
      if (S.filter !== "all" && st.k !== S.filter) return false;
      if (!S.q) return true;
      return [...Object.values(r.f), ...st.ss.flatMap((s) => [s.title, ...s.pl.names])].join(" ").toLowerCase().includes(S.q);
    });
    $("rows").innerHTML = vis.length ? vis.map(({ r, st }) => {
      const on = S.sel.has(r.key);
      return '<tr class="' + (on ? "sel" : "") + '"><td class="ck"><input type="checkbox" data-sel="' + esc(r.key) + '"' + (on ? " checked" : "") + ' aria-label="選択"></td>' +
        cfg.columns.map((c) => cell(c, r, st)).join("") + "</tr>";
    }).join("") : '<tr class="empty-row"><td colspan="' + (cfg.columns.length + 1) + '">該当する行はありません</td></tr>';
    $("all").checked = vis.length > 0 && vis.every(({ r }) => S.sel.has(r.key));
    $("bulk").hidden = !S.sel.size;
    $("selN").textContent = S.sel.size + "行";
    $("undo").disabled = !S.hist.length;
    $("dirty").textContent = changed() ? "・未保存の変更あり" : "";
    renderDiag();
  }

  // ---------- 設定と読み取り結果 ----------
  function renderDiag() {
    const rep = S.report;
    const keys = new Set(S.rows.map((r) => r.key));
    const orph = Object.keys(S.links).filter((k) => !keys.has(k));
    const dead = Object.entries(S.links).filter(([k]) => keys.has(k)).flatMap(([k, v]) => v.filter((id) => !S.byId[id]).map((id) => ({ k, id })));
    const fieldRows = Object.entries(cfg.source.fields).map(([f]) =>
      "<dt>" + esc(f) + "</dt><dd>" + (rep.matched[f] ? esc(rep.matched[f]) : tag("t-un", "見出しが見つからない")) + "</dd>").join("");
    $("diag").innerHTML = `
      <section class="card"><div class="card-title">リソース・プログラムのテーブル</div>
        <dl><dt>読み込み元</dt><dd>${esc(rep.from)}（${esc(cfg.source.type)}）</dd><dt>行数</dt><dd>${S.rows.length}行${rep.skipped ? "（空の行 " + rep.skipped + " を除く）" : ""}</dd>${fieldRows}</dl>
        ${rep.duplicates.length ? '<div class="msg err">同じキーの行が重複しています（2つ目以降は表示していません）：' + esc(rep.duplicates.join("、")) + "</div>" : ""}
        <div class="muted">表の見出し：${esc(rep.headers.join("、"))}</div>
      </section>
      <section class="card"><div class="card-title">取得範囲</div>
        <dl><dt>取得する配下</dt><dd>${esc(cfg.include.join(", "))}</dd><dt>除外する配下</dt><dd>${esc(cfg.exclude.join(", ") || "なし")}</dd><dt>仕様書</dt><dd>${S.specs.length}件</dd></dl>
        <pre>${esc(T.cql(cfg))}</pre>
      </section>
      <section class="card"><div class="card-title">仕様書の読み取り結果</div>
        <ul class="list">${S.specs.map((s) => {
          const c = S.rows.filter((r) => ids(r.key).includes(s.id)).length;
          return '<li><span class="grow"><a class="spec" href="' + esc(T.env.pageUrl(s.id)) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a><br><span class="muted">' + esc(s.path) + "・" + c + "行</span></span>" +
            (s.pl.st === "ok" ? esc(s.pl.names.join("、")) : tag("t-q", T.PL_MSG[s.pl.st])) + "</li>";
        }).join("") || '<li class="muted">ありません</li>'}</ul>
      </section>
      <section class="card"><div class="card-title">紐付け切れ</div>
        <div class="muted">保存済みの紐付けのうち、テーブルから消えた行と、見つからない仕様書（削除・範囲外・権限なし）。</div>
        <ul class="list">${orph.map((k) => '<li><span class="grow mono">' + esc(k) + '</span><span class="muted">行が見つからない</span>' + (S.editing ? '<button data-del="' + esc(k) + '">削除</button>' : "") + "</li>").join("") +
          dead.map((x) => '<li><span class="grow mono">' + esc(x.k) + '</span><span class="muted">仕様書 ' + esc(x.id) + " が見つからない</span></li>").join("") || '<li class="muted">ありません</li>'}</ul>
        <div class="muted">保存先：ページ ${esc(cfg.store.pageId)} の Content Property「${esc(cfg.store.key)}」</div>
      </section>`;
  }

  // ---------- 仕様書ピッカー（複数選べる。外側を押すか Esc で閉じる） ----------
  function closePop() { if (S.pop) { S.pop.remove(); S.pop = null; } }
  function openPop(btn) {
    closePop();
    const key = btn.dataset.k;
    const pop = document.createElement("div");
    pop.className = "pop";
    pop.innerHTML = '<input type="search" placeholder="仕様書を検索" aria-label="仕様書を検索"><ul></ul><div class="pop-foot">複数選べます</div>';
    root.append(pop);
    S.pop = pop;
    const rr = root.getBoundingClientRect(), br = btn.getBoundingClientRect();
    pop.style.top = (br.bottom - rr.top + 4) + "px";
    pop.style.left = Math.max(0, Math.min(br.left - rr.left, rr.width - pop.offsetWidth)) + "px";
    const inp = pop.querySelector("input"), ul = pop.querySelector("ul");
    const draw = () => {
      const q = inp.value.trim().toLowerCase(), cur = ids(key);
      const list = S.specs.filter((p) => !q || (p.title + " " + p.path).toLowerCase().includes(q));
      ul.innerHTML = list.map((p) => {
        const on = cur.includes(p.id);
        return '<li><button data-id="' + esc(p.id) + '" class="' + (on ? "cur" : "") + '" aria-pressed="' + on + '"><span class="ckm">' + (on ? "✓" : "") + '</span><span class="tx">' + esc(p.title) +
          "<small>" + esc(p.path) + "・" + (p.pl.st === "ok" ? esc(p.pl.names.join("、")) : "プランナー不明") + "</small></span></button></li>";
      }).join("") || '<li class="muted" style="padding:8px 10px">見つかりません</li>';
    };
    draw();
    inp.addEventListener("input", draw);
    inp.focus();
    ul.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-id]");
      if (!b) return;
      e.stopPropagation();
      const id = b.dataset.id, cur = valid(key);
      commit(() => setLinks(key, cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
      draw();
    });
    pop.addEventListener("click", (e) => e.stopPropagation());
    pop.addEventListener("keydown", (e) => { if (e.key === "Escape") closePop(); });
  }

  return {
    error(msg) { root.innerHTML = '<div class="msg err">担当表を表示できませんでした：' + esc(msg) + "</div>"; },
    progress(msg) { const m = root.querySelector(".msg"); if (m) m.textContent = msg; },
    show(data, c) {
      cfg = c;
      Object.assign(S, data);
      S.byId = Object.fromEntries(S.specs.map((s) => [s.id, s]));
      S.links = JSON.parse(JSON.stringify(S.store.links));
      frame();
      render();
    }
  };
};

// ---- 90-main.js ----
/* ============================================================
 * 起動：ページ内の担当表マクロをすべて探して描く
 * ============================================================ */
T.boot = async function (host) {
  if (host.dataset.tantouReady) return;
  host.dataset.tantouReady = "1";
  const view = T.View(host);
  try {
    const cfg = T.readConfig(host);
    view.progress("テーブルと仕様書を読み込み中…");
    // 3つは互いに関係しないので並べて読む
    const [src, specs, store] = await Promise.all([T.loadRows(cfg), T.loadSpecs(cfg), T.store.load(cfg)]);
    view.show({ rows: src.rows, report: src.report, specs, store }, cfg);
  } catch (e) {
    console.error("[tantou]", e);
    view.error(e.message || String(e));
  }
};

T.start = function () {
  document.querySelectorAll("#tantou-table, [data-tantou]").forEach((el) => T.boot(el));
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", T.start);
else T.start();
window.Tantou = T;   // 開発者ツールから触れるように

})();
