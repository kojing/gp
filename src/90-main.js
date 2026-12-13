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
