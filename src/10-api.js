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
