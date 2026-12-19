import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const cssFile = "src/app/in-site-palette.css";
const paletteNames = ["in-site", "in-world"];
const read = (file) => readFileSync(join(root, file), "utf8").replaceAll("\r\n", "\n");
const palettes = Object.fromEntries(paletteNames.map((name) => [
  name, JSON.parse(read(`src/palettes/${name}.json`)),
]));
const check = process.argv.includes("--check");
const errors = [];

function output(file, content) {
  if (!check) {
    writeFileSync(join(root, file), content);
  } else if (!existsSync(join(root, file)) || read(file) !== content) {
    errors.push(`${file}: regenerate with npm run palettes:generate`);
  }
}

function paths(directory, extension) {
  const folder = join(root, directory);
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && extension.test(entry.name))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll("\\", "/"));
}

for (const [name, colors] of Object.entries(palettes)) {
  for (const [token, value] of Object.entries(colors)) {
    if (!/^[a-z]+(?:-[a-z0-9]+)*$/.test(token) || !/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/.test(value)) {
      throw new Error(`${name}.${token}: expected a kebab-case name and lowercase sRGB hex`);
    }
  }
}

// The backdrop also gets the variables directly, regardless of inheritance.
const cssVariables = Object.entries(palettes["in-site"])
  .filter(([token]) => !token.startsWith("cursor-"))
  .map(([token, value]) => `  --in-site-${token}: ${value};`);
output(cssFile, [
  "/* Generated from src/palettes/in-site.json. Run npm run palettes:generate. */",
  ":root, ::backdrop {",
  ...cssVariables,
  "}",
  "",
].join("\n"));

for (const name of ["fern", "hand", "hand-press", "pixel-arrow", "pixel-hand"]) {
  const pressed = name === "hand-press";
  const file = `src/palettes/cursors/${pressed ? "hand" : name}.svg`;
  const art = read(file);
  for (const [, paint] of art.matchAll(/\b(?:fill|stroke)="([^"]+)"/g)) {
    if (paint !== "none" && !/^\{\{cursor-[a-z-]+\}\}$/.test(paint)) {
      errors.push(`${file}: use an in-site cursor token instead of ${paint}`);
    }
  }
  const svg = art.replace(/\{\{([\w-]+)\}\}/g, (_, token) => {
    const chosen = pressed && /^cursor-hand-(trace|led)$/.test(token) ? "cursor-hand-pressed" : token;
    if (!Object.hasOwn(palettes["in-site"], chosen)) {
      throw new Error(`${file}: unknown in-site token ${chosen}`);
    }
    return palettes["in-site"][chosen];
  });
  output(`public/cursors/${name}.svg`, name.startsWith("pixel-") ? svg.trimEnd() : svg);
}

if (check) {
  const allowedPaint = /^(?:none|transparent|currentcolor|inherit|initial|unset|revert(?:-layer)?|canvas(?:text)?|button(?:face|text|border)|highlight(?:text)?|linktext|visitedtext|graytext|accentcolor(?:text)?)$/i;
  const rawColor = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|(?:ok)?lab|(?:ok)?lch|color)\(\s*(?:[-+.\d]|from\b|(?:srgb|display-p3|rec2020|a98-rgb|prophoto-rgb|xyz)(?:-linear|-d50|-d65)?\s+)/i;
  const cssPaint = /\b(?:color|background(?:-color)?|fill|stroke)\s*:\s*([a-z-]+)\s*(?=[;}]|!important)/gi;
  const jsxPaint = /\b(?:color|fill|stroke|emissive|stopColor|floodColor)\s*=\s*["']([a-z-]+)["']/gi;
  const canvasPaint = /\b(?:fillStyle|strokeStyle|shadowColor|color|backgroundColor|emissive)\s*[:=]\s*["']([a-z-]+)["']/gi;

  for (const file of paths("src", /\.(?:css|tsx?|glsl)$/)) {
    if (file === cssFile) continue;
    const text = read(file);
    // Dedicated display modules can opt into the in-world palette without pulling it into page CSS.
    const inWorld = /(?:\/in-world-ui\/|(?:-display|\.in-world-ui)\.[^/]+$|\/radial-menu\.ts$)/.test(file);
    const inSite = !inWorld && (
      /^src\/app\/.*\.(?:css|tsx)$/.test(file) ||
      /\/portfolio\/(?:ui|dev|sections)\//.test(file) ||
      file.endsWith("/ResumePrinterModel.tsx")
    );
    const palette = inWorld ? "in-world" : "in-site";

    for (const [, token] of text.matchAll(/var\(\s*--in-site-([\w-]+)/g)) {
      if (!Object.hasOwn(palettes["in-site"], token) || token.startsWith("cursor-")) {
        errors.push(`${file}: unknown in-site CSS token ${token}`);
      }
    }
    if (!inSite && !inWorld) continue;
    const wrongPalette = inWorld ? /\bin-site\.json\b|var\(\s*--in-site-/ : /\bin-world\.json\b/;
    if (wrongPalette.test(text)) errors.push(`${file}: use the ${palette} UI palette here`);

    const literal = rawColor.exec(text);
    if (literal) errors.push(`${file}: replace ${literal[0]} with an ${palette} token`);
    const namedPaint = file.endsWith(".css") ? [cssPaint] : [jsxPaint, canvasPaint];
    for (const pattern of namedPaint) {
      for (const [, paint] of text.matchAll(pattern)) {
        if (!allowedPaint.test(paint)) errors.push(`${file}: replace ${paint} with an ${palette} token`);
      }
    }
  }

  const designGuide = read("design.md");
  // §4.1–4.2 have exploratory swatches for the environment, separate from UI.
  const uiPaletteSections = designGuide.slice(designGuide.indexOf("### 4.3"));
  const docs = [["design.md", uiPaletteSections], ...paths("specs", /\.md$/).map((file) => [file, read(file)])];
  for (const [file, text] of docs) {
    if (rawColor.test(text)) errors.push(`${file}: reference UI tokens instead of literal swatches`);
  }
  for (const [file, text] of [["design.md", designGuide], ...docs.slice(1)]) {
    for (const [, palette, token] of text.matchAll(/`(in-site|in-world)\.([\w-]+)`/g)) {
      if (!Object.hasOwn(palettes[palette], token)) {
        errors.push(`${file}: unknown token ${palette}.${token}`);
      }
    }
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
