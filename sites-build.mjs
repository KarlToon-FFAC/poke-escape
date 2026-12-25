import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const SCRIPT_DIR = path.dirname(SCRIPT_PATH);

const DEFAULT_PROJECT_ID = "appgprj_6b2e601526c08191a903299ccbf50fd9";
const DEFAULT_TARGET_DIR = "D:/git/poke-escape-sites";
const DEFAULT_SET_PROJECT_ID_SCRIPT =
  "C:/Users/toon7/.codex/plugins/cache/openai-curated-remote/sites/1.1.7/scripts/set-project-id.mjs";
const SITE_PACKAGE_NAME = "poke-escape-sites";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".wasm": "application/wasm",
};

const COMPRESSIBLE_EXTS = new Set([
  ".html",
  ".css",
  ".js",
  ".mjs",
  ".json",
  ".webmanifest",
  ".svg",
  ".txt",
  ".xml",
]);

const STATIC_ALLOWED_EXTS = new Set(Object.keys(MIME_TYPES));
const BACKEND_ALLOWED_EXTS = new Set([".mjs", ".js"]);

const EXCLUDED_DIRS = new Set([
  ".git",
  ".openai",
  ".vscode",
  ".idea",
  "node_modules",
  "__tests__",
  "tests",
  "test",
  "coverage",
  "recordings",
  "private",
  "secrets",
  "freeart",
  ".cache",
  ".asset-cache",
]);

const FORBIDDEN_FILE_PATTERNS = [
  /^\.env(\..+)?$/i,
  /^\.dev\.vars(\..+)?$/i,
  /^\.(npmrc|netrc|pypirc|git-credentials)$/i,
  /\.(pem|key|p12|pfx|jks|keystore|crt|cer|token|secret|credentials)$/i,
  /^id_(rsa|ed25519|ecdsa|dsa)(\..+)?$/i,
  /^wrangler\.(toml|json|jsonc)$/i,
];

const IGNORED_OS_PATTERNS = [/^\.DS_Store$/i, /^Thumbs\.db$/i, /\.log$/i, /\.map$/i];
const TEST_FILE_PATTERNS = [
  /\.(test|spec)\.(mjs|js|cjs|ts|tsx|jsx)$/i,
  /_test\.(mjs|js|ts)$/i,
  /^test_.*\.(mjs|js|ts)$/i,
  /\.d\.ts$/i,
];
const RECORDING_EXT_RE = /\.(mp4|mov|mkv|avi|webm)$/i;

function isForbiddenSecretFile(name) {
  return FORBIDDEN_FILE_PATTERNS.some((re) => re.test(name));
}

function isTestFile(name) {
  return TEST_FILE_PATTERNS.some((re) => re.test(name));
}

function isIgnoredOsFile(name) {
  return IGNORED_OS_PATTERNS.some((re) => re.test(name));
}

function ensureInside(baseDir, candidatePath, label) {
  const realBase = realpathSync(baseDir);
  const realCandidate = realpathSync(candidatePath);
  const rel = path.relative(realBase, realCandidate);
  if (rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    throw new Error(`${label} escapes allowed directory: ${candidatePath}`);
  }
  return realCandidate;
}

function assertNotInsideOrEqual(forbiddenBase, targetDir) {
  const normBase = path.resolve(forbiddenBase).toLowerCase();
  const normTarget = path.resolve(targetDir).toLowerCase();
  const parsed = path.parse(normTarget);
  if (normTarget === path.resolve(parsed.root).toLowerCase()) {
    throw new Error(`Refusing to use filesystem root as target: ${targetDir}`);
  }
  const rel = path.relative(normBase, normTarget);
  if (rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel))) {
    throw new Error(`Target directory must be independent of source repo: ${targetDir}`);
  }
}

function readJsonObject(filePath) {
  const raw = JSON.parse(readFileSync(filePath, "utf8"));
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`Expected JSON object in ${filePath}`);
  }
  return raw;
}

function writeTextIfChanged(filePath, content) {
  mkdirSync(path.dirname(filePath), { recursive: true });
  const normalized = content.replace(/\r\n/g, "\n");
  if (existsSync(filePath)) {
    const existing = readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
    if (existing === normalized) return false;
  }
  writeFileSync(filePath, normalized, "utf8");
  return true;
}

function writeJson(filePath, obj) {
  writeTextIfChanged(filePath, `${JSON.stringify(obj, null, 2)}\n`);
}

function collectRegularFiles(rootDir, { kind, skipTopDirs = new Set() } = {}) {
  if (!existsSync(rootDir)) return [];
  const rootStat = lstatSync(rootDir);
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new Error(`Expected regular directory for ${kind}: ${rootDir}`);
  }
  const realRoot = realpathSync(rootDir);
  const files = [];
  const skipped = [];

  function walk(dir, depth) {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const st = lstatSync(fullPath);
      if (st.isSymbolicLink()) {
        throw new Error(`Symlinks are forbidden in ${kind}: ${fullPath}`);
      }
      if (st.isDirectory()) {
        if (depth === 0 && skipTopDirs.has(entry.name.toLowerCase())) continue;
        if (EXCLUDED_DIRS.has(entry.name.toLowerCase())) {
          skipped.push(`${path.relative(realRoot, fullPath)}/`);
          continue;
        }
        walk(fullPath, depth + 1);
        continue;
      }
      if (!st.isFile()) {
        throw new Error(`Special file is forbidden in ${kind}: ${fullPath}`);
      }
      const relPosix = path.relative(realRoot, fullPath).split(path.sep).join("/");
      if (isForbiddenSecretFile(entry.name)) {
        throw new Error(`Forbidden sensitive file detected in ${kind}: ${relPosix}`);
      }
      if (isIgnoredOsFile(entry.name)) {
        skipped.push(relPosix);
        continue;
      }
      if (kind === "static") {
        if (entry.name.startsWith(".") || RECORDING_EXT_RE.test(entry.name)) {
          skipped.push(relPosix);
          continue;
        }
        const ext = path.extname(entry.name).toLowerCase();
        if (!STATIC_ALLOWED_EXTS.has(ext)) {
          skipped.push(relPosix);
          continue;
        }
      } else if (kind === "backend") {
        if (isTestFile(entry.name) || RECORDING_EXT_RE.test(entry.name) || entry.name.startsWith(".")) {
          skipped.push(relPosix);
          continue;
        }
        const ext = path.extname(entry.name).toLowerCase();
        if (!BACKEND_ALLOWED_EXTS.has(ext)) {
          skipped.push(relPosix);
          continue;
        }
      } else if (kind === "drizzle") {
        const ext = path.extname(entry.name).toLowerCase();
        const inMeta = relPosix.startsWith("meta/");
        if (!(ext === ".sql" || (inMeta && ext === ".json"))) {
          skipped.push(relPosix);
          continue;
        }
      }
      ensureInside(realRoot, fullPath, kind);
      files.push({ fullPath, relPosix, size: st.size });
    }
  }

  walk(realRoot, 0);
  if (skipped.length > 0) {
    console.log(`[sites-build] Skipped ${skipped.length} non-runtime ${kind} entries.`);
  }
  return files;
}

function mirrorFileList(destDir, entries) {
  rmSync(destDir, { recursive: true, force: true });
  if (entries.length === 0) return;
  mkdirSync(destDir, { recursive: true });
  for (const entry of entries) {
    const outPath = path.join(destDir, ...entry.relPosix.split("/"));
    mkdirSync(path.dirname(outPath), { recursive: true });
    copyFileSync(entry.fullPath, outPath);
  }
}

function mergeDrizzleEntries(sourceDirs) {
  const byRel = new Map();
  for (const dir of sourceDirs) {
    if (!dir || !existsSync(dir)) continue;
    const items = collectRegularFiles(dir, { kind: "drizzle" });
    for (const item of items) {
      const hash = createHash("sha256").update(readFileSync(item.fullPath)).digest("hex");
      const existing = byRel.get(item.relPosix);
      if (existing && existing.hash !== hash) {
        throw new Error(
          `Conflicting drizzle migration file "${item.relPosix}" between ${existing.fullPath} and ${item.fullPath}`,
        );
      }
      if (!existing) {
        byRel.set(item.relPosix, { ...item, hash });
      }
    }
  }
  return [...byRel.values()].sort((a, b) => a.relPosix.localeCompare(b.relPosix));
}

function verifyOrCreateTargetDir(targetDir, projectId) {
  if (!existsSync(targetDir)) {
    mkdirSync(targetDir, { recursive: true });
    console.log(`[sites-build] Created clean Sites directory: ${targetDir}`);
    return;
  }
  const st = lstatSync(targetDir);
  if (st.isSymbolicLink() || !st.isDirectory()) {
    throw new Error(`Target path exists and is not a regular directory: ${targetDir}`);
  }
  const entries = readdirSync(targetDir);
  if (entries.length === 0) {
    console.log(`[sites-build] Reusing empty target directory: ${targetDir}`);
    return;
  }
  const pkgPath = path.join(targetDir, "package.json");
  const hostingPath = path.join(targetDir, ".openai", "hosting.json");
  if (!existsSync(pkgPath) || !existsSync(hostingPath)) {
    throw new Error(
      `Refusing to modify non-empty directory not created by R29P: ${targetDir}`,
    );
  }
  const pkg = readJsonObject(pkgPath);
  const hosting = readJsonObject(hostingPath);
  if (pkg.name !== SITE_PACKAGE_NAME) {
    throw new Error(
      `Refusing to modify directory with unexpected package name "${pkg.name}": ${targetDir}`,
    );
  }
  if (hosting.project_id && hosting.project_id !== projectId) {
    throw new Error(
      `Target directory belongs to different project_id "${hosting.project_id}" (expected "${projectId}")`,
    );
  }
  console.log(`[sites-build] Reusing existing R29P directory: ${targetDir}`);
}

function ensureHostingManifest(targetDir, { projectId, setProjectIdScript, skipRegister }) {
  if (!skipRegister) {
    if (!existsSync(setProjectIdScript)) {
      throw new Error(`Missing set-project-id.mjs script: ${setProjectIdScript}`);
    }
    const output = execFileSync(
      process.execPath,
      [setProjectIdScript, "--project-id", projectId],
      { cwd: targetDir, encoding: "utf8", windowsHide: true },
    ).trim();
    console.log(`[sites-build] set-project-id: ${output}`);
  }
  const hostingPath = path.join(targetDir, ".openai", "hosting.json");
  const hosting = existsSync(hostingPath) ? readJsonObject(hostingPath) : {};
  if (hosting.project_id != null && hosting.project_id !== "" && hosting.project_id !== projectId) {
    throw new Error(
      `Manifest project_id mismatch: found "${hosting.project_id}", expected "${projectId}"`,
    );
  }
  if (Object.hasOwn(hosting, "static")) {
    delete hosting.static;
  }
  hosting.project_id = projectId;
  hosting.d1 = "DB";
  hosting.r2 = null;
  writeJson(hostingPath, hosting);
  return hosting;
}

// --- Zero-dependency ESM bundler for sites-backend ---

const REGEX_PREV_KEYWORDS = new Set([
  "return",
  "throw",
  "case",
  "delete",
  "void",
  "typeof",
  "in",
  "instanceof",
  "new",
  "of",
  "await",
  "yield",
  "else",
  "do",
  "export",
  "default",
]);

const REGEX_PREV_PUNCT = new Set([
  "(",
  "[",
  "{",
  ",",
  ";",
  ":",
  "?",
  "=",
  "!",
  "&",
  "|",
  "^",
  "~",
  "+",
  "-",
  "*",
  "/",
  "%",
  "<",
  ">",
  "=>",
  "==",
  "===",
  "!=",
  "!==",
  "<=",
  ">=",
  "&&",
  "||",
  "??",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&=",
  "|=",
  "^=",
  "??=",
  "&&=",
  "||=",
]);

const ASI_CONT_PREV = new Set([
  ".",
  ",",
  "?",
  ":",
  "=",
  "+",
  "-",
  "*",
  "/",
  "%",
  "&",
  "|",
  "^",
  "~",
  "!",
  "<",
  ">",
  "(",
  "[",
  "{",
  "=>",
  "&&",
  "||",
  "??",
  "==",
  "===",
  "!=",
  "!==",
  "<=",
  ">=",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "?.",
  "...",
]);

const ASI_CONT_NEXT = new Set([
  ".",
  "?.",
  ",",
  "?",
  ":",
  "=",
  "+",
  "-",
  "*",
  "/",
  "%",
  "&",
  "|",
  "^",
  "<",
  ">",
  "&&",
  "||",
  "??",
  "==",
  "===",
  "!=",
  "!==",
  "<=",
  ">=",
  "=>",
  ")",
  "]",
  "}",
  "(",
  "[",
  "in",
  "instanceof",
]);

function isIdStart(ch) {
  return (
    (ch >= "a" && ch <= "z") ||
    (ch >= "A" && ch <= "Z") ||
    ch === "_" ||
    ch === "$" ||
    ch.charCodeAt(0) > 127
  );
}

function isIdPart(ch) {
  return isIdStart(ch) || (ch >= "0" && ch <= "9");
}

function tokenizeJs(source) {
  const tokens = [];
  const len = source.length;
  let i = 0;
  let line = 1;
  const templateBraceDepths = [];
  let braceDepth = 0;

  function lastSig() {
    return tokens.length > 0 ? tokens[tokens.length - 1] : null;
  }

  function scanTemplateChunk(start, isTailStart) {
    let idx = start;
    while (idx < len) {
      const ch = source[idx];
      if (ch === "\\") {
        if (source[idx + 1] === "\n") line += 1;
        idx += 2;
        continue;
      }
      if (ch === "\n") {
        line += 1;
        idx += 1;
        continue;
      }
      if (ch === "`") {
        tokens.push({
          type: "template",
          value: source.slice(isTailStart ? start - 1 : start - 1, idx + 1),
          start: start - 1,
          end: idx + 1,
          line,
          endLine: line,
        });
        return idx + 1;
      }
      if (ch === "$" && source[idx + 1] === "{") {
        tokens.push({
          type: "template",
          value: source.slice(start - 1, idx + 2),
          start: start - 1,
          end: idx + 2,
          line,
          endLine: line,
        });
        templateBraceDepths.push(braceDepth);
        braceDepth += 1;
        return idx + 2;
      }
      idx += 1;
    }
    throw new Error("Unterminated template literal in backend module.");
  }

  while (i < len) {
    const ch = source[i];
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\f" || ch === "\v") {
      i += 1;
      continue;
    }
    if (ch === "\n") {
      line += 1;
      i += 1;
      continue;
    }
    if (ch === "/" && source[i + 1] === "/") {
      i += 2;
      while (i < len && source[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && source[i + 1] === "*") {
      i += 2;
      while (i < len && !(source[i] === "*" && source[i + 1] === "/")) {
        if (source[i] === "\n") line += 1;
        i += 1;
      }
      i += 2;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const start = i;
      const startLine = line;
      const quote = ch;
      i += 1;
      while (i < len) {
        const c = source[i];
        if (c === "\\") {
          if (source[i + 1] === "\n") line += 1;
          i += 2;
          continue;
        }
        if (c === "\n") line += 1;
        if (c === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      tokens.push({
        type: "string",
        value: source.slice(start, i),
        start,
        end: i,
        line: startLine,
        endLine: line,
      });
      continue;
    }
    if (ch === "`") {
      i = scanTemplateChunk(i + 1, false);
      continue;
    }
    if (ch === "}") {
      if (templateBraceDepths.length > 0 && braceDepth - 1 === templateBraceDepths[templateBraceDepths.length - 1]) {
        templateBraceDepths.pop();
        braceDepth -= 1;
        i = scanTemplateChunk(i + 1, true);
        continue;
      }
      braceDepth = Math.max(0, braceDepth - 1);
      tokens.push({ type: "punct", value: "}", start: i, end: i + 1, line, endLine: line });
      i += 1;
      continue;
    }
    if (ch === "{") {
      braceDepth += 1;
      tokens.push({ type: "punct", value: "{", start: i, end: i + 1, line, endLine: line });
      i += 1;
      continue;
    }
    if (ch === "/") {
      const prev = lastSig();
      const canBeRegex =
        !prev ||
        (prev.type === "punct" && REGEX_PREV_PUNCT.has(prev.value)) ||
        (prev.type === "id" && REGEX_PREV_KEYWORDS.has(prev.value));
      if (canBeRegex) {
        const start = i;
        const startLine = line;
        i += 1;
        let inClass = false;
        while (i < len) {
          const c = source[i];
          if (c === "\\") {
            i += 2;
            continue;
          }
          if (c === "[") inClass = true;
          else if (c === "]") inClass = false;
          else if (c === "/" && !inClass) {
            i += 1;
            break;
          }
          if (c === "\n") break;
          i += 1;
        }
        while (i < len && isIdPart(source[i])) i += 1;
        tokens.push({
          type: "regex",
          value: source.slice(start, i),
          start,
          end: i,
          line: startLine,
          endLine: line,
        });
        continue;
      }
    }
    if (ch >= "0" && ch <= "9") {
      const start = i;
      i += 1;
      while (i < len && (isIdPart(source[i]) || source[i] === ".")) i += 1;
      tokens.push({
        type: "number",
        value: source.slice(start, i),
        start,
        end: i,
        line,
        endLine: line,
      });
      continue;
    }
    if (isIdStart(ch)) {
      const start = i;
      i += 1;
      while (i < len && isIdPart(source[i])) i += 1;
      tokens.push({
        type: "id",
        value: source.slice(start, i),
        start,
        end: i,
        line,
        endLine: line,
      });
      continue;
    }
    const three = source.slice(i, i + 3);
    const two = source.slice(i, i + 2);
    if (
      three === "===" ||
      three === "!==" ||
      three === "..." ||
      three === ">>>" ||
      three === "??=" ||
      three === "&&=" ||
      three === "||=" ||
      three === "<<=" ||
      three === ">>=" ||
      three === "**="
    ) {
      tokens.push({ type: "punct", value: three, start: i, end: i + 3, line, endLine: line });
      i += 3;
      continue;
    }
    if (
      two === "=>" ||
      two === "==" ||
      two === "!=" ||
      two === "<=" ||
      two === ">=" ||
      two === "&&" ||
      two === "||" ||
      two === "??" ||
      two === "+=" ||
      two === "-=" ||
      two === "*=" ||
      two === "/=" ||
      two === "%=" ||
      two === "&=" ||
      two === "|=" ||
      two === "^=" ||
      two === "++" ||
      two === "--" ||
      two === "?." ||
      two === "**" ||
      two === "<<" ||
      two === ">>"
    ) {
      tokens.push({ type: "punct", value: two, start: i, end: i + 2, line, endLine: line });
      i += 2;
      continue;
    }
    tokens.push({ type: "punct", value: ch, start: i, end: i + 1, line, endLine: line });
    i += 1;
  }
  return tokens;
}

function unquoteString(literal) {
  const quote = literal[0];
  const inner = literal.slice(1, -1);
  if (quote === "'") {
    return JSON.parse(`"${inner.replace(/\\'/g, "'").replace(/(?<!\\)"/g, '\\"')}"`);
  }
  return JSON.parse(literal);
}

function findMatchingToken(tokens, openIdx, openChar, closeChar) {
  let depth = 0;
  for (let i = openIdx; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (t.type === "punct" && t.value === openChar) depth += 1;
    else if (t.type === "punct" && t.value === closeChar) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  throw new Error(`Unmatched "${openChar}" in backend module.`);
}

function findStatementEnd(tokens, startIdx) {
  let brace = 0;
  let paren = 0;
  let bracket = 0;
  for (let i = startIdx; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (t.type === "punct") {
      if (t.value === "{") brace += 1;
      else if (t.value === "}") brace -= 1;
      else if (t.value === "(") paren += 1;
      else if (t.value === ")") paren -= 1;
      else if (t.value === "[") bracket += 1;
      else if (t.value === "]") bracket -= 1;
      else if (t.value === ";" && brace === 0 && paren === 0 && bracket === 0) {
        return { endIdx: i, endPos: t.end };
      }
    }
    if (brace === 0 && paren === 0 && bracket === 0 && i + 1 < tokens.length) {
      const next = tokens[i + 1];
      if (next.line > t.endLine) {
        const prevVal = t.value;
        const nextVal = next.value;
        const prevContinues = t.type === "punct" && ASI_CONT_PREV.has(prevVal);
        const nextContinues =
          (next.type === "punct" || next.type === "id") && ASI_CONT_NEXT.has(nextVal);
        if (!prevContinues && !nextContinues) {
          return { endIdx: i, endPos: t.end };
        }
      }
    }
  }
  const last = tokens[tokens.length - 1];
  return { endIdx: tokens.length - 1, endPos: last.end };
}

function extractBindingNames(tokens, out) {
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (!t) break;
    if (t.type === "punct" && (t.value === "," || t.value === "...")) {
      i += 1;
      continue;
    }
    if (t.type === "punct" && t.value === "{") {
      const close = findMatchingToken(tokens, i, "{", "}");
      const inner = tokens.slice(i + 1, close);
      let j = 0;
      while (j < inner.length) {
        if (inner[j].type === "punct" && inner[j].value === ",") {
          j += 1;
          continue;
        }
        if (inner[j].type === "punct" && inner[j].value === "...") {
          extractBindingNames(inner.slice(j + 1), out);
          break;
        }
        let segEnd = j;
        let depth = 0;
        while (segEnd < inner.length) {
          const v = inner[segEnd].value;
          if (inner[segEnd].type === "punct") {
            if (v === "{" || v === "[" || v === "(") depth += 1;
            else if (v === "}" || v === "]" || v === ")") depth -= 1;
            else if (v === "," && depth === 0) break;
          }
          segEnd += 1;
        }
        const seg = inner.slice(j, segEnd);
        let colonIdx = -1;
        let eqIdx = -1;
        depth = 0;
        for (let k = 0; k < seg.length; k += 1) {
          const s = seg[k];
          if (s.type === "punct") {
            if (s.value === "{" || s.value === "[" || s.value === "(") depth += 1;
            else if (s.value === "}" || s.value === "]" || s.value === ")") depth -= 1;
            else if (s.value === ":" && depth === 0 && colonIdx === -1) colonIdx = k;
            else if (s.value === "=" && depth === 0 && eqIdx === -1) eqIdx = k;
          }
        }
        const rhsStart = colonIdx !== -1 ? colonIdx + 1 : 0;
        const rhsEnd = eqIdx !== -1 ? eqIdx : seg.length;
        extractBindingNames(seg.slice(rhsStart, rhsEnd), out);
        j = segEnd + 1;
      }
      i = close + 1;
      continue;
    }
    if (t.type === "punct" && t.value === "[") {
      const close = findMatchingToken(tokens, i, "[", "]");
      const inner = tokens.slice(i + 1, close);
      let j = 0;
      while (j < inner.length) {
        if (inner[j].type === "punct" && inner[j].value === ",") {
          j += 1;
          continue;
        }
        let segEnd = j;
        let depth = 0;
        while (segEnd < inner.length) {
          const v = inner[segEnd].value;
          if (inner[segEnd].type === "punct") {
            if (v === "{" || v === "[" || v === "(") depth += 1;
            else if (v === "}" || v === "]" || v === ")") depth -= 1;
            else if (v === "," && depth === 0) break;
          }
          segEnd += 1;
        }
        const seg = inner.slice(j, segEnd);
        let eqIdx = -1;
        depth = 0;
        for (let k = 0; k < seg.length; k += 1) {
          const s = seg[k];
          if (s.type === "punct") {
            if (s.value === "{" || s.value === "[" || s.value === "(") depth += 1;
            else if (s.value === "}" || s.value === "]" || s.value === ")") depth -= 1;
            else if (s.value === "=" && depth === 0 && eqIdx === -1) eqIdx = k;
          }
        }
        const patternSlice = eqIdx !== -1 ? seg.slice(0, eqIdx) : seg;
        extractBindingNames(patternSlice, out);
        j = segEnd + 1;
      }
      i = close + 1;
      continue;
    }
    if (t.type === "id") {
      out.push(t.value);
    }
    i += 1;
  }
}

function parseNamedSpecifiers(innerTokens) {
  const specs = [];
  let i = 0;
  while (i < innerTokens.length) {
    if (innerTokens[i].type === "punct" && innerTokens[i].value === ",") {
      i += 1;
      continue;
    }
    const first = innerTokens[i];
    if (!first) break;
    let imported = first.type === "string" ? unquoteString(first.value) : first.value;
    let local = imported;
    i += 1;
    if (innerTokens[i]?.type === "id" && innerTokens[i].value === "as") {
      i += 1;
      const alias = innerTokens[i];
      if (!alias) throw new Error("Malformed import/export specifier after 'as'.");
      local = alias.type === "string" ? unquoteString(alias.value) : alias.value;
      i += 1;
    }
    specs.push({ imported, local });
  }
  return specs;
}

function formatPropKey(name) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : JSON.stringify(name);
}

function resolveLocalModule(backendRoot, fromFile, specifier) {
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [
    base,
    `${base}.mjs`,
    `${base}.js`,
    path.join(base, "index.mjs"),
    path.join(base, "index.js"),
  ];
  for (const cand of candidates) {
    if (existsSync(cand)) {
      const st = lstatSync(cand);
      if (st.isSymbolicLink()) {
        throw new Error(`Symlink import target forbidden: ${cand}`);
      }
      if (st.isFile()) {
        return ensureInside(backendRoot, cand, "backend import");
      }
    }
  }
  throw new Error(`Cannot resolve relative import "${specifier}" from ${fromFile}`);
}

function parseAndTransformModule(filePath, backendRoot, modId, resolveId, addExternal) {
  const source = readFileSync(filePath, "utf8");
  const tokens = tokenizeJs(source);
  const replacements = [];
  const deps = [];
  const exportGetters = [];
  const starReexports = [];
  let hasDefaultExport = false;
  let brace = 0;
  let paren = 0;
  let bracket = 0;
  let extCounter = 0;

  function registerDep(specifier) {
    if (/^(file:|data:|https?:|\/)/i.test(specifier)) {
      throw new Error(`Unsupported import specifier "${specifier}" in ${filePath}`);
    }
    if (specifier.startsWith("./") || specifier.startsWith("../")) {
      const target = resolveLocalModule(backendRoot, filePath, specifier);
      const depId = resolveId(target);
      deps.push(depId);
      return { isLocal: true, varName: `__mod_${depId}` };
    }
    return { isLocal: false, specifier };
  }

  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    // Rewrite static-literal dynamic import("./...") at any depth so Workers need no runtime module loader.
    if (
      t.type === "id" &&
      t.value === "import" &&
      !(tokens[i - 1]?.type === "punct" && (tokens[i - 1].value === "." || tokens[i - 1].value === "?.")) &&
      tokens[i + 1]?.type === "punct" &&
      tokens[i + 1].value === "(" &&
      tokens[i + 2]?.type === "string"
    ) {
      let closeIdx = i + 3;
      if (tokens[closeIdx]?.type === "punct" && tokens[closeIdx].value === ",") closeIdx += 1;
      if (tokens[closeIdx]?.type === "punct" && tokens[closeIdx].value === ")") {
        const spec = unquoteString(tokens[i + 2].value);
        if (spec.startsWith("./") || spec.startsWith("../")) {
          let resolved = null;
          try {
            resolved = resolveLocalModule(backendRoot, filePath, spec);
          } catch (err) {
            if (!err.message.startsWith("Cannot resolve relative import")) throw err;
          }
          if (resolved) {
            const depId = resolveId(resolved);
            deps.push(depId);
            replacements.push({
              start: t.start,
              end: tokens[closeIdx].end,
              text: `Promise.resolve(__mod_${depId})`,
            });
          } else {
            console.warn(
              `[sites-build] WARNING: Optional dynamic import "${spec}" in ${path.basename(filePath)} not found yet; emitting ERR_MODULE_NOT_FOUND stub.`,
            );
            replacements.push({
              start: t.start,
              end: tokens[closeIdx].end,
              text: `Promise.reject(Object.assign(new Error("Cannot find module " + ${JSON.stringify(spec)}), { code: "ERR_MODULE_NOT_FOUND" }))`,
            });
          }
          i = closeIdx + 1;
          continue;
        }
      }
    }
    if (t.type === "punct") {
      if (t.value === "{") brace += 1;
      else if (t.value === "}") brace = Math.max(0, brace - 1);
      else if (t.value === "(") paren += 1;
      else if (t.value === ")") paren = Math.max(0, paren - 1);
      else if (t.value === "[") bracket += 1;
      else if (t.value === "]") bracket = Math.max(0, bracket - 1);
      i += 1;
      continue;
    }

    if (brace === 0 && paren === 0 && bracket === 0 && t.type === "id" && t.value === "import") {
      const next = tokens[i + 1];
      if (!next || (next.type === "punct" && (next.value === "(" || next.value === "."))) {
        i += 1;
        continue;
      }
      // Side-effect import: import "./x.mjs";
      if (next.type === "string") {
        const spec = unquoteString(next.value);
        const dep = registerDep(spec);
        let endPos = next.end;
        let nextIdx = i + 2;
        if (tokens[nextIdx]?.type === "punct" && tokens[nextIdx].value === ";") {
          endPos = tokens[nextIdx].end;
          nextIdx += 1;
        }
        if (dep.isLocal) {
          replacements.push({ start: t.start, end: endPos, text: "" });
        } else {
          addExternal(`import ${JSON.stringify(spec)};`);
          replacements.push({ start: t.start, end: endPos, text: "" });
        }
        i = nextIdx;
        continue;
      }
      // Clause import: import ... from "spec";
      let defaultName = null;
      let namespaceName = null;
      let namedSpecs = [];
      let j = i + 1;
      if (tokens[j]?.type === "id" && tokens[j].value !== "from") {
        defaultName = tokens[j].value;
        j += 1;
        if (tokens[j]?.type === "punct" && tokens[j].value === ",") j += 1;
      }
      if (tokens[j]?.type === "punct" && tokens[j].value === "*") {
        j += 1;
        if (tokens[j]?.type !== "id" || tokens[j].value !== "as") {
          throw new Error(`Malformed namespace import in ${filePath}`);
        }
        j += 1;
        namespaceName = tokens[j].value;
        j += 1;
      } else if (tokens[j]?.type === "punct" && tokens[j].value === "{") {
        const close = findMatchingToken(tokens, j, "{", "}");
        namedSpecs = parseNamedSpecifiers(tokens.slice(j + 1, close));
        j = close + 1;
      }
      if (tokens[j]?.type !== "id" || tokens[j].value !== "from" || tokens[j + 1]?.type !== "string") {
        throw new Error(`Unsupported import syntax in ${filePath} at line ${t.line}`);
      }
      const spec = unquoteString(tokens[j + 1].value);
      let endPos = tokens[j + 1].end;
      let nextIdx = j + 2;
      if (tokens[nextIdx]?.type === "punct" && tokens[nextIdx].value === ";") {
        endPos = tokens[nextIdx].end;
        nextIdx += 1;
      }
      const dep = registerDep(spec);
      const localLines = [];
      if (dep.isLocal) {
        if (namespaceName) localLines.push(`const ${namespaceName} = ${dep.varName};`);
        if (defaultName) localLines.push(`const ${defaultName} = ${dep.varName}.default;`);
        if (namedSpecs.length > 0) {
          const props = namedSpecs.map((s) =>
            s.imported === s.local ? s.local : `${formatPropKey(s.imported)}: ${s.local}`,
          );
          localLines.push(`const { ${props.join(", ")} } = ${dep.varName};`);
        }
      } else {
        if (namespaceName) {
          const alias = `__ext_${modId}_${extCounter++}`;
          addExternal(`import * as ${alias} from ${JSON.stringify(spec)};`);
          localLines.push(`const ${namespaceName} = ${alias};`);
        }
        if (defaultName) {
          const alias = `__ext_${modId}_${extCounter++}`;
          addExternal(`import ${alias} from ${JSON.stringify(spec)};`);
          localLines.push(`const ${defaultName} = ${alias};`);
        }
        if (namedSpecs.length > 0) {
          const extParts = [];
          for (const s of namedSpecs) {
            const alias = `__ext_${modId}_${extCounter++}`;
            extParts.push(`${formatPropKey(s.imported)} as ${alias}`);
            localLines.push(`const ${s.local} = ${alias};`);
          }
          addExternal(`import { ${extParts.join(", ")} } from ${JSON.stringify(spec)};`);
        }
      }
      replacements.push({ start: t.start, end: endPos, text: localLines.join(" ") });
      i = nextIdx;
      continue;
    }

    if (brace === 0 && paren === 0 && bracket === 0 && t.type === "id" && t.value === "export") {
      const next = tokens[i + 1];
      if (!next) {
        throw new Error(`Unexpected trailing export in ${filePath}`);
      }
      // export * [as ns] from "spec";
      if (next.type === "punct" && next.value === "*") {
        let j = i + 2;
        let nsAlias = null;
        if (tokens[j]?.type === "id" && tokens[j].value === "as") {
          nsAlias = tokens[j + 1].value;
          j += 2;
        }
        if (tokens[j]?.type !== "id" || tokens[j].value !== "from" || tokens[j + 1]?.type !== "string") {
          throw new Error(`Malformed export * in ${filePath} at line ${t.line}`);
        }
        const spec = unquoteString(tokens[j + 1].value);
        let endPos = tokens[j + 1].end;
        let nextIdx = j + 2;
        if (tokens[nextIdx]?.type === "punct" && tokens[nextIdx].value === ";") {
          endPos = tokens[nextIdx].end;
          nextIdx += 1;
        }
        const dep = registerDep(spec);
        let refVar = dep.varName;
        if (!dep.isLocal) {
          refVar = `__ext_${modId}_${extCounter++}`;
          addExternal(`import * as ${refVar} from ${JSON.stringify(spec)};`);
        }
        if (nsAlias) {
          exportGetters.push(`get ${formatPropKey(nsAlias)}() { return ${refVar}; }`);
        } else {
          starReexports.push(refVar);
        }
        replacements.push({ start: t.start, end: endPos, text: "" });
        i = nextIdx;
        continue;
      }
      // export { ... } [from "spec"];
      if (next.type === "punct" && next.value === "{") {
        const close = findMatchingToken(tokens, i + 1, "{", "}");
        const specs = parseNamedSpecifiers(tokens.slice(i + 2, close));
        let j = close + 1;
        let dep = null;
        let endPos = tokens[close].end;
        if (tokens[j]?.type === "id" && tokens[j].value === "from" && tokens[j + 1]?.type === "string") {
          const spec = unquoteString(tokens[j + 1].value);
          dep = registerDep(spec);
          endPos = tokens[j + 1].end;
          j += 2;
          let refVar = dep.varName;
          if (!dep.isLocal) {
            refVar = `__ext_${modId}_${extCounter++}`;
            addExternal(`import * as ${refVar} from ${JSON.stringify(spec)};`);
          }
          for (const s of specs) {
            exportGetters.push(
              `get ${formatPropKey(s.local)}() { return ${refVar}[${JSON.stringify(s.imported)}]; }`,
            );
          }
        } else {
          for (const s of specs) {
            exportGetters.push(`get ${formatPropKey(s.local)}() { return ${s.imported}; }`);
          }
        }
        if (tokens[j]?.type === "punct" && tokens[j].value === ";") {
          endPos = tokens[j].end;
          j += 1;
        }
        replacements.push({ start: t.start, end: endPos, text: "" });
        i = j;
        continue;
      }
      // export default ...
      if (next.type === "id" && next.value === "default") {
        hasDefaultExport = true;
        exportGetters.push(`get default() { return __default_export; }`);
        const afterDefault = tokens[i + 2];
        const isAsyncFn =
          afterDefault?.type === "id" &&
          afterDefault.value === "async" &&
          tokens[i + 3]?.type === "id" &&
          tokens[i + 3].value === "function";
        const isFnOrClass =
          afterDefault?.type === "id" &&
          (afterDefault.value === "function" || afterDefault.value === "class" || isAsyncFn);
        if (isFnOrClass) {
          let nameIdx = isAsyncFn ? i + 4 : i + 3;
          if (tokens[nameIdx]?.type === "punct" && tokens[nameIdx].value === "*") nameIdx += 1;
          const maybeName = tokens[nameIdx];
          if (maybeName?.type === "id") {
            const stmtEnd = findStatementEnd(tokens, afterDefault ? i + 2 : i + 1);
            replacements.push({ start: t.start, end: afterDefault.start, text: "" });
            replacements.push({
              start: stmtEnd.endPos,
              end: stmtEnd.endPos,
              text: `\nconst __default_export = ${maybeName.value};`,
            });
            i = stmtEnd.endIdx + 1;
            continue;
          }
        }
        replacements.push({
          start: t.start,
          end: next.end,
          text: "const __default_export =",
        });
        i += 2;
        continue;
      }
      // export [async] function [*] Name(...) {}
      if (
        next.type === "id" &&
        (next.value === "function" ||
          (next.value === "async" && tokens[i + 2]?.type === "id" && tokens[i + 2].value === "function"))
      ) {
        let nameIdx = next.value === "async" ? i + 3 : i + 2;
        if (tokens[nameIdx]?.type === "punct" && tokens[nameIdx].value === "*") nameIdx += 1;
        const fnName = tokens[nameIdx];
        if (!fnName || fnName.type !== "id") {
          throw new Error(`Expected function name after export in ${filePath} at line ${t.line}`);
        }
        exportGetters.push(`get ${formatPropKey(fnName.value)}() { return ${fnName.value}; }`);
        replacements.push({ start: t.start, end: next.start, text: "" });
        i += 1;
        continue;
      }
      // export class Name {}
      if (next.type === "id" && next.value === "class") {
        const clsName = tokens[i + 2];
        if (!clsName || clsName.type !== "id") {
          throw new Error(`Expected class name after export in ${filePath} at line ${t.line}`);
        }
        exportGetters.push(`get ${formatPropKey(clsName.value)}() { return ${clsName.value}; }`);
        replacements.push({ start: t.start, end: next.start, text: "" });
        i += 1;
        continue;
      }
      // export const|let|var ...
      if (next.type === "id" && (next.value === "const" || next.value === "let" || next.value === "var")) {
        const stmtEnd = findStatementEnd(tokens, i + 2);
        const declTokens = tokens.slice(i + 2, stmtEnd.endIdx + 1);
        const names = [];
        let segStart = 0;
        let dBrace = 0;
        let dParen = 0;
        let dBracket = 0;
        for (let k = 0; k <= declTokens.length; k += 1) {
          const dt = declTokens[k];
          const atComma = dt?.type === "punct" && dt.value === "," && dBrace === 0 && dParen === 0 && dBracket === 0;
          const atSemi = dt?.type === "punct" && dt.value === ";" && dBrace === 0 && dParen === 0 && dBracket === 0;
          if (k === declTokens.length || atComma || atSemi) {
            const seg = declTokens.slice(segStart, k);
            let eqIdx = -1;
            let sBrace = 0;
            let sParen = 0;
            let sBracket = 0;
            for (let m = 0; m < seg.length; m += 1) {
              const st = seg[m];
              if (st.type === "punct") {
                if (st.value === "{") sBrace += 1;
                else if (st.value === "}") sBrace -= 1;
                else if (st.value === "(") sParen += 1;
                else if (st.value === ")") sParen -= 1;
                else if (st.value === "[") sBracket += 1;
                else if (st.value === "]") sBracket -= 1;
                else if (st.value === "=" && sBrace === 0 && sParen === 0 && sBracket === 0) {
                  eqIdx = m;
                  break;
                }
              }
            }
            const lhs = eqIdx !== -1 ? seg.slice(0, eqIdx) : seg;
            extractBindingNames(lhs, names);
            segStart = k + 1;
          } else if (dt?.type === "punct") {
            if (dt.value === "{") dBrace += 1;
            else if (dt.value === "}") dBrace -= 1;
            else if (dt.value === "(") dParen += 1;
            else if (dt.value === ")") dParen -= 1;
            else if (dt.value === "[") dBracket += 1;
            else if (dt.value === "]") dBracket -= 1;
          }
        }
        for (const n of names) {
          exportGetters.push(`get ${formatPropKey(n)}() { return ${n}; }`);
        }
        replacements.push({ start: t.start, end: next.start, text: "" });
        i += 1;
        continue;
      }
      throw new Error(`Unsupported export syntax in ${filePath} at line ${t.line}`);
    }

    i += 1;
  }

  // Apply replacements from end to start so byte offsets remain stable.
  replacements.sort((a, b) => b.start - a.start || b.end - a.end);
  let transformed = source;
  for (const r of replacements) {
    transformed = `${transformed.slice(0, r.start)}${r.text}${transformed.slice(r.end)}`;
  }

  const label = path.relative(backendRoot, filePath).split(path.sep).join("/");
  const starLines = starReexports.map(
    (ref) =>
      `  for (const __k of Object.keys(${ref})) {\n` +
      `    if (__k !== "default") {\n` +
      `      const __d = Object.getOwnPropertyDescriptor(${ref}, __k);\n` +
      `      if (__d) Object.defineProperty(__exports, __k, __d);\n` +
      `    }\n` +
      `  }`,
  );
  const exportsBody =
    exportGetters.length > 0 ? `{\n    ${exportGetters.join(",\n    ")},\n  }` : "{}";
  const wrapped =
    `// module: ${label}\n` +
    `const __mod_${modId} = (() => {\n` +
    `${transformed}\n` +
    `  const __exports = ${exportsBody};\n` +
    `${starLines.length > 0 ? `${starLines.join("\n")}\n` : ""}` +
    `  return __exports;\n` +
    `})();\n`;

  return { modId, filePath, label, deps, wrapped, hasDefaultExport };
}

function bundleBackendModules(backendDir, entryFile) {
  const realRoot = realpathSync(backendDir);
  const realEntry = ensureInside(realRoot, entryFile, "backend entry");
  const fileToId = new Map();
  const modules = new Map();
  const externalImports = [];
  const externalSeen = new Set();
  let nextId = 0;

  function resolveId(file) {
    if (fileToId.has(file)) return fileToId.get(file);
    const id = nextId++;
    fileToId.set(file, id);
    return id;
  }

  function addExternal(stmt) {
    if (!externalSeen.has(stmt)) {
      externalSeen.add(stmt);
      externalImports.push(stmt);
    }
  }

  const order = [];
  const visiting = new Set();
  const visited = new Set();

  function visit(file) {
    const id = resolveId(file);
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      throw new Error(`Circular dependency detected in sites-backend involving ${file}`);
    }
    visiting.add(id);
    const mod = parseAndTransformModule(file, realRoot, id, resolveId, addExternal);
    modules.set(id, mod);
    for (const depId of mod.deps) {
      const depFile = [...fileToId.entries()].find(([, v]) => v === depId)?.[0];
      if (!depFile) throw new Error(`Internal bundler error for module id ${depId}`);
      visit(depFile);
    }
    visiting.delete(id);
    visited.add(id);
    order.push(id);
  }

  visit(realEntry);
  const entryId = fileToId.get(realEntry);
  return {
    externalImports,
    bundleCode: order.map((id) => modules.get(id).wrapped).join("\n"),
    entryVar: `__mod_${entryId}`,
    moduleCount: order.length,
    moduleLabels: order.map((id) => modules.get(id).label),
  };
}

// --- Worker ESM generation ---

function isHashedViteAsset(urlPath) {
  return /^\/assets\/.+-[A-Za-z0-9_-]{8}\.[^/]+$/.test(urlPath);
}

function buildAssetMapEntries(staticDir) {
  const files = collectRegularFiles(staticDir, { kind: "static" });
  const hasIndex = files.some((f) => f.relPosix === "index.html");
  if (!hasIndex) {
    throw new Error(`Static directory is missing index.html: ${staticDir}`);
  }
  const records = [];
  let rawTotal = 0;
  let embeddedTotal = 0;
  let gzipCount = 0;

  for (const file of files) {
    const ext = path.extname(file.relPosix).toLowerCase();
    const mime = MIME_TYPES[ext];
    const raw = readFileSync(file.fullPath);
    rawTotal += raw.length;
    const hashHex = createHash("sha256").update(raw).digest("hex").slice(0, 16);
    const etag = `"${hashHex}"`;
    let payload = raw;
    let gz = 0;
    if (COMPRESSIBLE_EXTS.has(ext) && raw.length > 256) {
      const compressed = gzipSync(raw, { level: 9 });
      if (compressed.length + 64 < raw.length) {
        payload = compressed;
        gz = 1;
        gzipCount += 1;
      }
    }
    const b64 = payload.toString("base64");
    embeddedTotal += b64.length;
    const urlPath = `/${file.relPosix}`;
    records.push({
      urlPath,
      mime,
      b64,
      gz,
      size: raw.length,
      etag,
      hashed: isHashedViteAsset(urlPath) ? 1 : 0,
    });
  }
  return { records, rawTotal, embeddedTotal, gzipCount };
}

function generateWorkerSource({ assetRecords, backendBundle, hasApi }) {
  const lines = [];
  lines.push("// Generated by sites-build.mjs (R29P). Do not edit directly.");
  if (backendBundle?.externalImports?.length) {
    for (const stmt of backendBundle.externalImports) {
      lines.push(stmt);
    }
    lines.push("");
  }

  lines.push("const ASSETS = Object.create(null);");
  for (const r of assetRecords) {
    lines.push(
      `ASSETS[${JSON.stringify(r.urlPath)}] = { t: ${JSON.stringify(r.mime)}, g: ${r.gz}, s: ${r.size}, e: ${JSON.stringify(r.etag)}, h: ${r.hashed}, b: ${JSON.stringify(r.b64)} };`,
    );
  }

  lines.push(`
function decodeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function decodeAssetBytes(entry) {
  const raw = decodeBase64(entry.b);
  if (!entry.g) return raw;
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function jsonNoStore(payload, status) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

function etagMatches(headerValue, etag) {
  if (!headerValue) return false;
  const candidates = headerValue.split(",").map((part) => part.trim());
  for (const cand of candidates) {
    if (cand === "*" || cand === etag || cand === "W/" + etag) return true;
  }
  return false;
}

function parseByteRange(rangeHeader, total) {
  if (!rangeHeader || total <= 0) return null;
  const match = /^bytes=(\\d*)-(\\d*)$/i.exec(rangeHeader.trim());
  if (!match) return null;
  const [, startStr, endStr] = match;
  if (startStr === "" && endStr === "") return "invalid";
  if (startStr === "") {
    const suffix = Number(endStr);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return "invalid";
    const start = Math.max(0, total - suffix);
    return { start, end: total - 1 };
  }
  const start = Number(startStr);
  if (!Number.isSafeInteger(start) || start < 0 || start >= total) return "invalid";
  if (endStr === "") return { start, end: total - 1 };
  const end = Number(endStr);
  if (!Number.isSafeInteger(end) || end < start) return "invalid";
  return { start, end: Math.min(end, total - 1) };
}

function resolveStaticPath(rawPathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    return { error: 400 };
  }
  if (decoded.includes("\\0") || decoded.includes("\\\\")) {
    return { error: 400 };
  }
  const segments = decoded.split("/");
  for (const seg of segments) {
    if (seg === "..") return { error: 400 };
  }
  if (decoded === "/") return { path: "/index.html" };
  return { path: decoded };
}
`);

  if (hasApi && backendBundle) {
    lines.push("// --- Bundled sites-backend ---");
    lines.push(backendBundle.bundleCode);
    lines.push(`const __handleApi = ${backendBundle.entryVar}.handleApi;`);
    lines.push(`if (typeof __handleApi !== "function") {
  throw new TypeError("sites-backend/api.mjs must export handleApi(request, env)");
}`);
  } else {
    lines.push(`async function __handleApi() {
  return jsonNoStore({ error: "后端接口尚未就绪，请等待 R29S 完成后重新运行打包脚本" }, 503);
}`);
  }

  lines.push(`
export default {
  async fetch(request, env, ctx) {
    void ctx;
    let url;
    try {
      url = new URL(request.url);
    } catch {
      return new Response("Bad Request", { status: 400 });
    }

    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      try {
        const res = await __handleApi(request, env);
        if (res instanceof Response) return res;
        return jsonNoStore({ error: "服务器响应异常" }, 500);
      } catch (err) {
        console.error("API handler error:", err instanceof Error ? err.message : "unknown");
        return jsonNoStore({ error: "服务器内部错误" }, 500);
      }
    }

    const method = request.method.toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { allow: "GET, HEAD" },
      });
    }

    const resolved = resolveStaticPath(url.pathname);
    if (resolved.error) {
      return new Response("Bad Request", { status: resolved.error });
    }
    const entry = ASSETS[resolved.path];
    if (!entry) {
      return new Response("Not Found", {
        status: 404,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    const baseHeaders = {
      "content-type": entry.t,
      etag: entry.e,
      "cache-control": entry.h ? "public, max-age=31536000, immutable" : "no-cache",
      "accept-ranges": "bytes",
      "x-content-type-options": "nosniff",
    };

    if (etagMatches(request.headers.get("if-none-match"), entry.e)) {
      return new Response(null, { status: 304, headers: baseHeaders });
    }

    if (method === "HEAD") {
      return new Response(null, {
        status: 200,
        headers: { ...baseHeaders, "content-length": String(entry.s) },
      });
    }

    const bytes = await decodeAssetBytes(entry);
    const range = parseByteRange(request.headers.get("range"), bytes.length);
    if (range === "invalid") {
      return new Response(null, {
        status: 416,
        headers: {
          ...baseHeaders,
          "content-range": "bytes */" + bytes.length,
        },
      });
    }
    if (range) {
      const slice = bytes.subarray(range.start, range.end + 1);
      return new Response(slice, {
        status: 206,
        headers: {
          ...baseHeaders,
          "content-range": "bytes " + range.start + "-" + range.end + "/" + bytes.length,
          "content-length": String(slice.length),
        },
      });
    }

    return new Response(bytes, {
      status: 200,
      headers: { ...baseHeaders, "content-length": String(bytes.length) },
    });
  },
};
`);
  return lines.join("\n");
}

function writeStandaloneScaffold(targetDir, sourceScriptPath) {
  writeJson(path.join(targetDir, "package.json"), {
    name: SITE_PACKAGE_NAME,
    private: true,
    type: "module",
    scripts: {
      build: "node scripts/build.mjs",
      validate: "node scripts/validate-artifact.mjs",
    },
  });

  writeTextIfChanged(
    path.join(targetDir, ".gitignore"),
    ["node_modules/", ".env", ".env.*", ".dev.vars*", "*.log", ".DS_Store", "Thumbs.db", ""].join(
      "\n",
    ),
  );

  const scriptContent = readFileSync(sourceScriptPath, "utf8");
  writeTextIfChanged(path.join(targetDir, "scripts", "build.mjs"), scriptContent);

  writeTextIfChanged(
    path.join(targetDir, "scripts", "validate-artifact.mjs"),
    `import assert from "node:assert/strict";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceManifestPath = path.join(projectRoot, ".openai", "hosting.json");
const distManifestPath = path.join(projectRoot, "dist", ".openai", "hosting.json");
const workerPath = path.join(projectRoot, "dist", "server", "index.js");

const FORBIDDEN_FILES = [
  /^\\.env(\\..+)?$/i,
  /^\\.dev\\.vars(\\..+)?$/i,
  /\\.(pem|key|p12|pfx|jks|keystore|crt|cer|token|secret|credentials)$/i,
  /^id_(rsa|ed25519|ecdsa|dsa)(\\..+)?$/i,
];
const FORBIDDEN_KEYS = /(secret|token|password|api_?key|credential)/i;

function scanTree(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const st = lstatSync(full);
    assert.ok(!st.isSymbolicLink(), "Symlink forbidden: " + full);
    if (st.isDirectory()) {
      scanTree(full);
    } else {
      assert.ok(
        !FORBIDDEN_FILES.some((re) => re.test(entry.name)),
        "Forbidden sensitive file found: " + full,
      );
    }
  }
}

scanTree(projectRoot);

const sourceManifest = JSON.parse(readFileSync(sourceManifestPath, "utf8"));
const distManifest = JSON.parse(readFileSync(distManifestPath, "utf8"));
assert.deepEqual(distManifest, sourceManifest, "dist/.openai/hosting.json must match .openai/hosting.json");
assert.equal(distManifest.static, undefined, "Worker manifest must omit static");
assert.equal(distManifest.d1, "DB", "Expected d1 binding to be DB");
assert.equal(distManifest.r2, null, "Expected r2 binding to be null");
assert.ok(typeof distManifest.project_id === "string" && distManifest.project_id.length > 0, "Missing project_id");
for (const key of Object.keys(distManifest)) {
  assert.ok(!FORBIDDEN_KEYS.test(key), "Suspicious key in hosting.json: " + key);
}

const source = readFileSync(workerPath, "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(source, "utf8").toString("base64");
const workerModule = await import(moduleUrl);
assert.equal(typeof workerModule.default?.fetch, "function", "dist/server/index.js must export default.fetch");

const fetchFn = workerModule.default.fetch;
const rootRes = await fetchFn(new Request("https://site.local/"), {}, {});
assert.equal(rootRes.status, 200, "GET / should return 200");
assert.match(rootRes.headers.get("content-type") || "", /text\\/html/i);
const rootHtml = await rootRes.text();
assert.ok(rootHtml.length > 100, "GET / HTML looks empty");

const etag = rootRes.headers.get("etag");
assert.ok(etag, "GET / must include ETag");
const notMod = await fetchFn(
  new Request("https://site.local/", { headers: { "if-none-match": etag } }),
  {},
  {},
);
assert.equal(notMod.status, 304, "Conditional GET with ETag should return 304");

const headRes = await fetchFn(new Request("https://site.local/", { method: "HEAD" }), {}, {});
assert.equal(headRes.status, 200, "HEAD / should return 200");
assert.equal(await headRes.text(), "", "HEAD / body should be empty");
assert.ok(Number(headRes.headers.get("content-length")) > 0, "HEAD / must include content-length");

const jsMatch = rootHtml.match(/src="\\.\\/([^"]+\\.js)"/);
if (jsMatch) {
  const jsRes = await fetchFn(new Request("https://site.local/" + jsMatch[1]), {}, {});
  assert.equal(jsRes.status, 200, "JS asset should return 200");
  assert.match(jsRes.headers.get("content-type") || "", /javascript/i);
  assert.match(jsRes.headers.get("cache-control") || "", /immutable/i);
}

const staticAssetsDir = path.join(projectRoot, "static", "assets");
if (existsSync(staticAssetsDir)) {
  const assetFiles = readdirSync(staticAssetsDir);
  const mp3 = assetFiles.find((f) => f.endsWith(".mp3"));
  if (mp3) {
    const rangeRes = await fetchFn(
      new Request("https://site.local/assets/" + mp3, { headers: { range: "bytes=0-15" } }),
      {},
      {},
    );
    assert.equal(rangeRes.status, 206, "MP3 Range request should return 206");
    const chunk = new Uint8Array(await rangeRes.arrayBuffer());
    assert.equal(chunk.length, 16, "MP3 Range slice length mismatch");
  }
  const png = assetFiles.find((f) => f.endsWith(".png"));
  if (png) {
    const pngRes = await fetchFn(new Request("https://site.local/assets/" + png), {}, {});
    assert.equal(pngRes.status, 200, "PNG asset should return 200");
    const pngBuf = new Uint8Array(await pngRes.arrayBuffer());
    assert.equal(pngBuf[0], 0x89, "PNG signature byte 0 mismatch");
    assert.equal(pngBuf[1], 0x50, "PNG signature byte 1 mismatch");
  }
}

const missRes = await fetchFn(new Request("https://site.local/does-not-exist"), {}, {});
assert.equal(missRes.status, 404, "Unknown route should return 404");

const travRes = await fetchFn(new Request("https://site.local/%2e%2e/secret"), {}, {});
assert.ok(travRes.status === 400 || travRes.status === 404, "Traversal route must not succeed");

const backslashRes = await fetchFn(new Request("https://site.local/%5csecret"), {}, {});
assert.equal(backslashRes.status, 400, "Encoded backslash route should return 400");

const badEncRes = await fetchFn(new Request("https://site.local/%E0%A4%A"), {}, {});
assert.equal(badEncRes.status, 400, "Malformed URI encoding should return 400");

const apiRes = await fetchFn(new Request("https://site.local/api/me"), {}, {});
assert.ok(apiRes instanceof Response, "/api/me must return Response");
assert.match(apiRes.headers.get("content-type") || "", /application\\/json/i, "/api/me must return JSON");
assert.match(apiRes.headers.get("cache-control") || "", /no-store/i, "/api/me must be no-store");
await apiRes.json();

assert.ok(!/\\bimport\\s*\\(\\s*["']\\.\\//.test(source), "Worker bundle must not retain relative dynamic import()");

const roomApiRes = await fetchFn(
  new Request("https://site.local/api/room/create", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://site.local" },
    body: "{}",
  }),
  {},
  {},
);
assert.match(roomApiRes.headers.get("content-type") || "", /application\\/json/i, "/api/room/create must return JSON");
assert.match(roomApiRes.headers.get("cache-control") || "", /no-store/i, "/api/room/create must be no-store");
await roomApiRes.json();

const hasRootDrizzle = existsSync(path.join(projectRoot, "drizzle"));
const hasDistDrizzle = existsSync(path.join(projectRoot, "dist", "drizzle"));
assert.equal(hasRootDrizzle, hasDistDrizzle, "Root drizzle and dist/drizzle presence must match");

const workerBytes = Buffer.byteLength(source, "utf8");
console.log(
  JSON.stringify({
    ok: true,
    workerBytes,
    apiStatus: apiRes.status,
    roomApiStatus: roomApiRes.status,
    hasDrizzle: hasRootDrizzle,
  }),
);
`,
  );

  writeTextIfChanged(
    path.join(targetDir, "README.md"),
    [
      "# poke-escape-sites",
      "",
      "Independent ChatGPT Sites Worker ESM workspace generated by `D:/git/poke-escape/sites-build.mjs` (R29P).",
      "",
      "## Rebuild locally (standalone)",
      "",
      "```powershell",
      "node scripts/build.mjs",
      "node scripts/validate-artifact.mjs",
      "```",
      "",
      "## Sync from source repo and rebuild",
      "",
      "```powershell",
      "node D:/git/poke-escape/sites-build.mjs",
      "node scripts/validate-artifact.mjs",
      "```",
      "",
      "Pass `--require-api` when building the final release to fail if `sites-backend/api.mjs` is missing.",
      "",
    ].join("\n"),
  );
}

function buildStandalone(targetDir, { requireApi = false } = {}) {
  const hostingPath = path.join(targetDir, ".openai", "hosting.json");
  if (!existsSync(hostingPath)) {
    throw new Error(`Missing .openai/hosting.json in ${targetDir}`);
  }
  const hosting = readJsonObject(hostingPath);
  if (Object.hasOwn(hosting, "static")) {
    throw new Error("Worker hosting manifest must omit static field.");
  }
  if (!hosting.project_id) {
    throw new Error("Missing project_id in .openai/hosting.json");
  }

  const staticDir = path.join(targetDir, "static");
  const backendDir = path.join(targetDir, "sites-backend");
  const drizzleDir = path.join(targetDir, "drizzle");
  const distDir = path.join(targetDir, "dist");

  const { records, rawTotal, embeddedTotal, gzipCount } = buildAssetMapEntries(staticDir);

  const apiEntry = path.join(backendDir, "api.mjs");
  const hasApi = existsSync(apiEntry);
  let backendBundle = null;
  if (hasApi) {
    backendBundle = bundleBackendModules(backendDir, apiEntry);
    console.log(
      `[sites-build] Bundled ${backendBundle.moduleCount} backend module(s): ${backendBundle.moduleLabels.join(", ")}`,
    );
  } else if (requireApi) {
    throw new Error(`Required backend entry missing: ${apiEntry}`);
  } else {
    console.warn(
      "[sites-build] WARNING: sites-backend/api.mjs not found; emitting 503 stub for /api/*. Re-run after R29S/R29R complete.",
    );
  }

  const workerSource = generateWorkerSource({ assetRecords: records, backendBundle, hasApi });

  rmSync(distDir, { recursive: true, force: true });
  mkdirSync(path.join(distDir, "server"), { recursive: true });
  mkdirSync(path.join(distDir, ".openai"), { recursive: true });

  writeFileSync(path.join(distDir, "server", "index.js"), workerSource, "utf8");
  writeJson(path.join(distDir, ".openai", "hosting.json"), hosting);

  const drizzleEntries = existsSync(drizzleDir)
    ? collectRegularFiles(drizzleDir, { kind: "drizzle" })
    : [];
  if (drizzleEntries.length > 0) {
    mirrorFileList(path.join(distDir, "drizzle"), drizzleEntries);
  }

  const workerBytes = Buffer.byteLength(workerSource, "utf8");
  console.log(
    JSON.stringify({
      mode: "build",
      targetDir,
      assets: records.length,
      gzipAssets: gzipCount,
      rawAssetBytes: rawTotal,
      base64AssetChars: embeddedTotal,
      workerBytes,
      hasApi,
      migrations: drizzleEntries.length,
    }),
  );
}

function parseArgs(argv) {
  const opts = {
    standalone: false,
    requireApi: false,
    skipRegister: false,
    sourceRepo: SCRIPT_DIR,
    sourceDist: null,
    backendDir: null,
    drizzleDir: null,
    targetDir: DEFAULT_TARGET_DIR,
    projectId: DEFAULT_PROJECT_ID,
    setProjectIdScript: DEFAULT_SET_PROJECT_ID_SCRIPT,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Missing value for ${arg}`);
      return argv[++i];
    };
    if (arg === "--standalone") opts.standalone = true;
    else if (arg === "--require-api") opts.requireApi = true;
    else if (arg === "--skip-register") opts.skipRegister = true;
    else if (arg === "--source-repo") opts.sourceRepo = path.resolve(next());
    else if (arg === "--source-dist") opts.sourceDist = path.resolve(next());
    else if (arg === "--backend") opts.backendDir = path.resolve(next());
    else if (arg === "--drizzle") opts.drizzleDir = path.resolve(next());
    else if (arg === "--out") opts.targetDir = path.resolve(next());
    else if (arg === "--project-id") opts.projectId = next();
    else if (arg === "--set-project-id-script") opts.setProjectIdScript = path.resolve(next());
    else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: node sites-build.mjs [--out DIR] [--source-dist DIR] [--backend DIR] [--drizzle DIR] [--project-id ID] [--require-api] [--skip-register] [--standalone]",
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return opts;
}

function detectStandaloneMode() {
  const parent = path.resolve(SCRIPT_DIR, "..");
  return (
    path.basename(SCRIPT_DIR) === "scripts" &&
    existsSync(path.join(parent, "static")) &&
    existsSync(path.join(parent, ".openai", "hosting.json")) &&
    !existsSync(path.join(parent, "aurora.vite.mjs"))
  );
}

function syncAndBuild(opts) {
  const sourceRepo = path.resolve(opts.sourceRepo);
  const sourceDist = opts.sourceDist ?? path.join(sourceRepo, "dist-aurora");
  const sourceBackend = opts.backendDir ?? path.join(sourceRepo, "sites-backend");
  const sourceRootDrizzle = opts.drizzleDir ?? path.join(sourceRepo, "drizzle");
  const sourceBackendDrizzle = path.join(sourceBackend, "drizzle");
  const targetDir = path.resolve(opts.targetDir);

  assertNotInsideOrEqual(sourceRepo, targetDir);
  if (!existsSync(sourceDist)) {
    throw new Error(`Source static build directory not found: ${sourceDist}`);
  }

  verifyOrCreateTargetDir(targetDir, opts.projectId);
  ensureHostingManifest(targetDir, {
    projectId: opts.projectId,
    setProjectIdScript: opts.setProjectIdScript,
    skipRegister: opts.skipRegister,
  });

  const staticEntries = collectRegularFiles(sourceDist, { kind: "static" });
  mirrorFileList(path.join(targetDir, "static"), staticEntries);

  const backendEntries = existsSync(sourceBackend)
    ? collectRegularFiles(sourceBackend, { kind: "backend", skipTopDirs: new Set(["drizzle"]) })
    : [];
  mirrorFileList(path.join(targetDir, "sites-backend"), backendEntries);

  const drizzleEntries = mergeDrizzleEntries([sourceBackendDrizzle, sourceRootDrizzle]);
  mirrorFileList(path.join(targetDir, "drizzle"), drizzleEntries);
  if (drizzleEntries.length === 0) {
    console.log("[sites-build] No drizzle migration files found yet.");
  } else {
    console.log(
      `[sites-build] Synced ${drizzleEntries.length} drizzle file(s) to root drizzle/ and dist/drizzle/.`,
    );
  }

  writeStandaloneScaffold(targetDir, SCRIPT_PATH);
  buildStandalone(targetDir, { requireApi: opts.requireApi });
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.standalone || detectStandaloneMode()) {
    const standaloneRoot =
      path.basename(SCRIPT_DIR) === "scripts" ? path.resolve(SCRIPT_DIR, "..") : SCRIPT_DIR;
    buildStandalone(standaloneRoot, { requireApi: opts.requireApi });
  } else {
    syncAndBuild(opts);
  }
}
