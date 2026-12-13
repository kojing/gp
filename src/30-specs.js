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
