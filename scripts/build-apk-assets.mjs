import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";

const root = process.cwd();
const fullAssets = join(root, "native/android/full/assets");
const lightAssets = join(root, "native/android/light/assets");

function read(path) {
  return readFileSync(join(root, path), "utf8");
}

function mime(dir, file) {
  const p = join(root, dir, file);
  const b = readFileSync(p);
  return `data:font/woff2;base64,${b.toString("base64")}`;
}

// ---------- shared: validate the classic build stays ES5 ----------

const classicJs = read("light/game.js");
const es5Problems = [];
if (/\bconst\b/.test(classicJs)) es5Problems.push("const");
if (/\blet\s/.test(classicJs)) es5Problems.push("let");
if (/=>/.test(classicJs)) es5Problems.push("arrow function");
if (/`/.test(classicJs)) es5Problems.push("template literal");
if (/\bclass\s+[A-Z]/.test(classicJs)) es5Problems.push("class");
if (es5Problems.length) {
  console.error("light/game.js is no longer ES5-safe:", es5Problems.join(", "));
  process.exit(1);
}
console.log("classic build is ES5-safe");

// ---------- assets for the light APK ----------

mkdirSync(lightAssets, { recursive: true });
writeFileSync(
  join(lightAssets, "index.html"),
  read("light/index.html").replace(
    "<title>Elsewhere — Classic</title>",
    '<title>Elsewhere Classic</title><meta name="theme-color" content="#0b090d" />',
  ),
);
copyFileSync(join(root, "light/game.js"), join(lightAssets, "game.js"));
console.log("light assets ->", lightAssets);

// ---------- assets for the full 3D APK ----------

mkdirSync(fullAssets, { recursive: true });

const html = read("dist/index.html");
const cssMatch = html.match(/<link rel="stylesheet"[^>]*href="([^"]+)"/);
const jsMatch = html.match(/<script type="module"[^>]*src="([^"]+)"/);
if (!cssMatch || !jsMatch) {
  console.error("Could not find built css/js in dist/index.html. Run the web build first.");
  process.exit(1);
}

let css = read(join("dist", cssMatch[1]));
for (const file of readdirSync(join(root, "dist/fonts"))) {
  if (!file.endsWith(".woff2")) continue;
  css = css.split(`/fonts/${file}`).join(mime("dist/fonts", file));
}

const bundle = read(join("dist", jsMatch[1]));
if (/(^|[;}])\s*(import|export)\s[{*]/.test(bundle) || bundle.includes("import.meta")) {
  console.error("The 3D bundle still contains ES module syntax; cannot inline as a classic script.");
  process.exit(1);
}

const bodyStart = html.indexOf('<main id="app">');
const bodyEnd = html.indexOf("</main>") + "</main>".length;
const appMarkup = html.slice(bodyStart, bodyEnd);

const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <meta name="theme-color" content="#17141a" />
    <title>Elsewhere</title>
    <style>${css}</style>
  </head>
  <body>
    ${appMarkup}
    <div id="fallback" style="display:none;position:fixed;inset:0;z-index:99;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:28px;text-align:center;background:#0b090d;color:#f5ecd9;font-family:system-ui,sans-serif">
      <p style="margin:0;font-size:12px;letter-spacing:.08em;color:rgba(245,236,217,.55)">THIS DEVICE CAN'T RUN THE 3D BUILD</p>
      <h1 style="margin:0;font-size:34px;font-weight:400;font-style:italic;font-family:Georgia,serif">Elsewhere Classic</h1>
      <p style="margin:0;max-width:300px;font-size:13px;line-height:1.6;color:rgba(245,236,217,.72)">The full 3D world needs WebGL2. A lighter endless-drive version is bundled in this app.</p>
      <a href="classic.html" style="margin-top:6px;padding:14px 26px;border-radius:3px;background:#f5ecd9;color:#171319;font-size:14px;font-weight:600;text-decoration:none">Open Classic</a>
    </div>
    <script>
      (function () {
        var ok = false;
        try {
          var probe = document.createElement("canvas");
          ok = !!(window.WebGL2RenderingContext && probe.getContext("webgl2"));
        } catch (e) {
          ok = false;
        }
        if (!ok) {
          document.getElementById("app").style.display = "none";
          document.getElementById("fallback").style.display = "flex";
          return;
        }
        ${bundle}
      })();
    </script>
  </body>
</html>
`;

writeFileSync(join(fullAssets, "index.html"), page);

// Classic edition rides along inside the full app as a fallback.
writeFileSync(
  join(fullAssets, "classic.html"),
  read("light/index.html")
    .replace("<title>Elsewhere — Classic</title>", "<title>Elsewhere Classic</title>")
    .replace('src="game.js"', 'src="classic-game.js"'),
);
writeFileSync(join(fullAssets, "classic-game.js"), classicJs.replace(/game\.js/g, "classic-game.js"));
copyFileSync(join(root, "public/favicon.svg"), join(fullAssets, "favicon.svg"));

const kb = (n) => `${(n / 1024).toFixed(0)} kB`;
console.log(
  `full assets -> ${fullAssets} (index.html ${kb(Buffer.byteLength(page))}, bundle ${kb(Buffer.byteLength(bundle))})`,
);
