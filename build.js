// src/ の各ファイルを番号順につなげて dist/tantou.js を作る（依存パッケージなし）
//   node build.js
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "src");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".js")).sort();
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf8"));
const body = files.map((f) => "// ---- " + f + " ----\n" + fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
const out = "/*! tantou.js " + pkg.version + " — 担当表（Confluence HTMLマクロ用）。src/ から node build.js で生成。直接編集しない */\n" +
  "(function () {\n\"use strict\";\nif (window.Tantou && window.Tantou.loaded) return;\nconst T = { loaded: true, version: " + JSON.stringify(pkg.version) + " };\n" + body + "\n})();\n";
fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "dist", "tantou.js"), out);
console.log("dist/tantou.js", out.length, "bytes from", files.length, "files");
