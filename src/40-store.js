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
