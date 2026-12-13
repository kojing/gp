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
