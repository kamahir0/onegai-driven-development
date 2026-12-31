#!/usr/bin/env node
// 進め方をプロジェクトに入れる、または新しくする。
//   node install.mjs <プロジェクトのフォルダ>
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TEMPLATE = join(dirname(fileURLToPath(import.meta.url)), "template");
/** 進め方そのもの。いつもこちらの内容に置き換える。ほかのファイルは、なければ置くだけで、以後はプロジェクトのもの。 */
const MANAGED = ["docs/workflow.md", "tools/workflow/", ".githooks/", "openspec/schemas/onegai/"];
/** 前の版のひな形が package.json に入れた内容。そのまま残っていれば、今の内容に置き換える。 */
const FORMER = {
  "scripts.prepare": ["git config core.hooksPath .githooks"],
  "scripts.openspec": ["OPENSPEC_TELEMETRY=0 openspec"],
};

// npm は .gitignore という名前のファイルを配らない（npx で動かすと消える）ので、ひな形では gitignore という名前で持つ。
const source = (path) => join(TEMPLATE, path === ".gitignore" ? "gitignore" : path);
const files = readdirSync(TEMPLATE, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(TEMPLATE, join(entry.parentPath, entry.name)))
  .map((path) => (path === "gitignore" ? ".gitignore" : path));
const isManaged = (path) => MANAGED.some((prefix) => path === prefix || (prefix.endsWith("/") && path.startsWith(prefix)));
const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`${path} を JSON として読めない: ${error.message}`);
  }
};

function git(target, ...args) {
  // git フックの中から呼ばれても、入れる先のリポジトリを見る。
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
  try {
    return execFileSync("git", args, { cwd: target, env, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return undefined;
  }
}

/** すでに動いている git のフックの場所。npm install で .githooks に切り替わると、知らせなしに動かなくなる。 */
function otherHooks(target) {
  const configured = git(target, "config", "core.hooksPath");
  if (configured) return configured === ".githooks" ? undefined : configured;
  const dir = resolve(target, git(target, "rev-parse", "--git-path", "hooks"));
  return existsSync(dir) && readdirSync(dir).some((name) => !name.endsWith(".sample")) ? dir : undefined;
}

/** package.json に足した内容、前の版から置き換えた項目、すでに別の内容があって手で直すこと。 */
function mergePackage(path) {
  const ours = readJson(join(TEMPLATE, "package.json"));
  if (!existsSync(path)) return { merged: ours, renewed: [], notes: [] };
  const merged = readJson(path);
  const renewed = [];
  const notes = [];
  for (const group of ["scripts", "devDependencies"]) {
    for (const [name, value] of Object.entries(ours[group])) {
      const current = merged[group]?.[name];
      if (current === undefined) merged[group] = { ...merged[group], [name]: value };
      else if (FORMER[`${group}.${name}`]?.includes(current)) {
        merged[group][name] = value;
        renewed.push(`package.json の ${group}.${name}`);
      } else if (current !== value) notes.push(`package.json の ${group}.${name} は「${current}」のまま。必要な内容: ${value}`);
    }
  }
  return { merged, renewed, notes };
}

/**
 * 置き換えたファイルと、人が手で直すことを返す。
 * 使う人の変更が失われるときは、何も書かずに例外を投げる。
 */
export function install(target) {
  if (git(target, "rev-parse", "--show-toplevel") !== realpathSync(target)) {
    throw new Error("git リポジトリの一番上のフォルダに入れる。まだなら、先に git init を行う");
  }
  const at = (path) => join(target, path);
  const isUpdate = existsSync(at("tools/workflow/check.mjs"));
  const differs = (path) => existsSync(at(path)) && !readFileSync(source(path)).equals(readFileSync(at(path)));
  const replaced = files.filter((path) => isManaged(path) && differs(path));
  if (!isUpdate && replaced.length > 0) throw new Error(`同じ名前の別のファイルがある:\n${replaced.join("\n")}`);
  const unsaved = replaced.length > 0 && git(target, "status", "--porcelain", "--untracked-files=all", "--ignored", "--", ...replaced);
  if (unsaved) throw new Error(`置き換えるファイルに、コミットしていない変更がある:\n${unsaved}`);
  const { merged, renewed, notes } = mergePackage(at("package.json"));
  // 初めて入れるときに残したものは、中身が合っているかを人が見る。知らせるのは一度だけ。
  const kept = ["REQUIREMENTS.md", "docs/manual-check.md", "workflow.config.json"].filter((path) => !isUpdate && differs(path));
  const hooks = otherHooks(target);
  if (hooks) notes.push(`すでに git のフックがある（${hooks}）。npm install をすると動かなくなるので、先に移す。pre-commit の中身は workflow.config.json の verify へ、ひな形にない名前のフックは .githooks/ へ`);
  for (const path of kept) notes.push(`${path} はすでにあるので変えていない。書き方を合わせる: ${join(TEMPLATE, path)}`);

  for (const path of files) {
    if (path === "package.json" || (!isManaged(path) && existsSync(at(path)))) continue;
    mkdirSync(dirname(at(path)), { recursive: true });
    cpSync(source(path), at(path));
    // 配られる途中で実行の印が落ちていると、git はフックを黙って飛ばす。
    if (path.startsWith(".githooks/")) chmodSync(at(path), 0o755);
  }
  writeFileSync(at("package.json"), `${JSON.stringify(merged, null, 2)}\n`);

  const guide = readFileSync(at("CLAUDE.md"), "utf8");
  if (!guide.includes("docs/workflow.md")) {
    notes.unshift(`CLAUDE.md に進め方への案内がない。この内容を足す: ${join(TEMPLATE, "CLAUDE.md")}`);
  }
  // 前の版のひな形が入れた案内。CLAUDE.md は置き換えないので、残っていると本文と数が合わない。
  if (guide.includes("`docs/workflow.md` の3場面だけ")) {
    notes.push("CLAUDE.md の「`docs/workflow.md` の3場面だけ」を、「`docs/workflow.md` の「AI が止まって聞く場面」だけ」にする");
  }
  if (!/^schema:\s*onegai\s*$/m.test(readFileSync(at("openspec/config.yaml"), "utf8"))) {
    notes.push("openspec/config.yaml の schema が onegai ではない。「schema: onegai」にする");
  }
  const ignored = readFileSync(source(".gitignore"), "utf8").split("\n").filter(Boolean);
  const theirs = readFileSync(at(".gitignore"), "utf8").split("\n");
  if (!theirs.some((line) => /^\/?node_modules\/?$/.test(line.trim()))) {
    notes.push(`.gitignore に node_modules/ がない。ひな形の内容: ${ignored.join(" ")}`);
  }
  return { replaced: [...replaced, ...renewed], notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    if (!process.argv[2]) throw new Error("使い方: node install.mjs <プロジェクトのフォルダ>");
    const target = resolve(process.argv[2]);
    if (!existsSync(target)) throw new Error(`フォルダがない: ${target}`);
    const { replaced, notes } = install(target);
    for (const path of replaced) console.log(`  置き換えた: ${path}`);
    for (const note of notes) console.log(`→ 手で直す: ${note}`);
    console.log(`✓ ${target} に入れた。次は npm install`);
  } catch (error) {
    console.error(`✗ ${error.message}`);
    process.exitCode = 1;
  }
}
