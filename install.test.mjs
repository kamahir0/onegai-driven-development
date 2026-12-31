import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { accessSync, chmodSync, constants, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { install } from "./skills/onegai-driven-development/install.mjs";

const SKILL = join(import.meta.dirname, "skills/onegai-driven-development");
let root;
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
const git = (...args) => execFileSync("git", args, { cwd: root, env, stdio: "pipe" });
const commit = () => {
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.hooksPath=/dev/null", "commit", "-qm", "t");
};
const read = (path) => readFileSync(join(root, path), "utf8");
const write = (path, text) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "install-"));
  git("init", "-q");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

test("空のフォルダに一式を置く", () => {
  assert.deepEqual(install(root), { replaced: [], notes: [] });
  for (const path of ["REQUIREMENTS.md", "CLAUDE.md", "docs/workflow.md", "tools/workflow/check.mjs", ".githooks/pre-commit", ".gitignore"]) {
    assert.ok(existsSync(join(root, path)), path);
  }
  assert.ok(!existsSync(join(root, "gitignore")), "ひな形の中だけの名前");
});

test("新しくするとき、進め方だけを置き換えて知らせ、プロジェクトのものは残す", () => {
  install(root);
  write("REQUIREMENTS.md", "# 自分の要件\n");
  write("workflow.config.json", "{}\n");
  write("docs/workflow.md", "古い\n");
  commit();
  assert.deepEqual(install(root), { replaced: ["docs/workflow.md"], notes: [] });
  assert.equal(read("REQUIREMENTS.md"), "# 自分の要件\n");
  assert.equal(read("workflow.config.json"), "{}\n");
  assert.notEqual(read("docs/workflow.md"), "古い\n");
});

test("置き換えるファイルにコミットしていない変更があれば、何も書かずに止まる", () => {
  install(root);
  commit();
  write("docs/workflow.md", "書きかけ\n");
  assert.throws(() => install(root), /コミットしていない変更/);
  assert.equal(read("docs/workflow.md"), "書きかけ\n");
  // git の対象から外してあると、戻す手段がない。
  write(".gitignore", "node_modules/\ndocs/\n");
  git("rm", "-rq", "--cached", "docs");
  commit();
  assert.throws(() => install(root), /コミットしていない変更/);
});

test("すでにある package.json と CLAUDE.md は残し、手で直すことを伝える", () => {
  write("CLAUDE.md", "# 元からある決まり\n");
  write(".gitignore", "dist\n");
  write("package.json", JSON.stringify({ name: "app", scripts: { build: "x", prepare: "husky" } }));
  const text = () => install(root).notes.join("\n");
  assert.match(text(), /CLAUDE\.md[^]*scripts\.prepare は「husky」のまま[^]*\.gitignore/);
  assert.match(text(), /CLAUDE\.md/, "直すまで、入れ直すたびに伝える");
  const { name, scripts } = JSON.parse(read("package.json"));
  assert.equal(name, "app");
  assert.equal(scripts.build, "x");
  assert.equal(scripts.prepare, "husky");
  assert.ok(scripts.verify);
});

test("前の版のひな形が入れた CLAUDE.md の古い案内は、直すまで伝える", () => {
  install(root);
  const ours = read("CLAUDE.md");
  assert.doesNotMatch(ours, /3場面/);
  write("CLAUDE.md", ours.replace("「AI が止まって聞く場面」だけ", "3場面だけ"));
  commit();
  assert.match(install(root).notes.join("\n"), /3場面/);
  write("CLAUDE.md", ours);
  assert.deepEqual(install(root).notes, []);
});

test("前の版のひな形が入れたコマンドは、今のものに置き換えて知らせる", () => {
  install(root);
  const ours = JSON.parse(read("package.json"));
  const former = { prepare: "git config core.hooksPath .githooks", openspec: "OPENSPEC_TELEMETRY=0 openspec" };
  write("package.json", JSON.stringify({ ...ours, scripts: { ...ours.scripts, ...former } }));
  commit();
  assert.deepEqual(install(root), { replaced: ["package.json の scripts.prepare", "package.json の scripts.openspec"], notes: [] });
  assert.deepEqual(JSON.parse(read("package.json")), ours);
  // プロジェクトが自分で書いたものは、置き換えない。
  write("package.json", JSON.stringify({ ...ours, scripts: { ...ours.scripts, prepare: "node scripts/install-hooks.mjs" } }));
  commit();
  const { replaced, notes } = install(root);
  assert.deepEqual(replaced, []);
  assert.match(notes.join("\n"), /scripts\.prepare は「node scripts\/install-hooks\.mjs」のまま。必要な内容: node tools\/workflow\/hooks\.mjs/);
});

test("ひな形のコマンドは、Windows のシェルでも読める書き方にする", () => {
  install(root);
  for (const [name, command] of Object.entries(JSON.parse(read("package.json")).scripts)) {
    // 「名前=値 コマンド」と引用符「'」は、cmd.exe では別の意味になる。
    assert.doesNotMatch(command, /^\w+=|'/, name);
  }
});

test("すでに OpenSpec や要件があれば、合わせるところを伝える", () => {
  write("openspec/config.yaml", "schema: spec-driven\n");
  write("REQUIREMENTS.md", "# 方針\n");
  assert.match(install(root).notes.join("\n"), /REQUIREMENTS\.md はすでにある[^]*schema が onegai ではない/);
  assert.equal(read("openspec/config.yaml"), "schema: spec-driven\n");
});

test("すでに動いている git のフックがあれば、動かなくなる前に伝える", () => {
  const text = () => install(root).notes.join("\n");
  assert.doesNotMatch(text(), /git のフック/, "見本だけなら伝えない");
  write(".git/hooks/pre-push", "#!/bin/sh\n");
  assert.match(text(), /すでに git のフックがある（[^）]*hooks）/);
  git("config", "core.hooksPath", ".husky/_");
  assert.match(text(), /すでに git のフックがある（\.husky\/_）/);
  git("config", "core.hooksPath", ".githooks");
  assert.doesNotMatch(text(), /git のフック/, "切り替わった後は伝えない");
});

test("リンク越しに呼んでも動く", () => {
  const link = join(root, "link.mjs");
  symlinkSync(join(SKILL, "install.mjs"), link);
  assert.match(execFileSync("node", [link, root], { encoding: "utf8" }), /に入れた/);
  assert.ok(existsSync(join(root, "docs/workflow.md")));
});

test("入れられないときは、何も書かない", () => {
  const rejects = (path, text, reason) => {
    write(path, text);
    assert.throws(() => install(root), reason);
    assert.equal(read(path), text);
    assert.deepEqual(readdirSync(root).filter((name) => name !== ".git"), [path.split("/")[0]]);
    rmSync(join(root, path.split("/")[0]), { recursive: true });
  };
  rejects(".githooks/pre-commit", "#!/bin/sh\nmake lint\n", /\.githooks\/pre-commit/);
  rejects("package.json", "{ // コメント\n}", /package\.json を JSON として読めない/);
});

test("リポジトリの途中のフォルダには入れない", () => {
  mkdirSync(join(root, "sub"));
  assert.throws(() => install(join(root, "sub")), /一番上のフォルダ/);
  assert.deepEqual(readdirSync(join(root, "sub")), []);
});

test("配られる途中で実行の印が落ちても、フックが動くようにする", () => {
  const copied = join(root, "copied");
  cpSync(SKILL, copied, { recursive: true });
  for (const name of ["pre-commit", "commit-msg"]) chmodSync(join(copied, "template/.githooks", name), 0o644);
  const target = join(root, "app");
  mkdirSync(target);
  execFileSync("git", ["init", "-q"], { cwd: target, env });
  execFileSync("node", [join(copied, "install.mjs"), target], { stdio: "pipe" });
  for (const name of ["pre-commit", "commit-msg"]) accessSync(join(target, ".githooks", name), constants.X_OK);
});

test("npm で配っても、ひな形のファイルが欠けない", () => {
  const packed = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json"], { cwd: import.meta.dirname, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  const paths = packed[0].files.map(({ path }) => path);
  const template = readdirSync(SKILL, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(import.meta.dirname.length + 1));
  assert.deepEqual(template.filter((path) => !paths.includes(path)), []);
});
