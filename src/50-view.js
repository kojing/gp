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
