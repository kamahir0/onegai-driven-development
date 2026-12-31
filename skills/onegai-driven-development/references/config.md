# `workflow.config.json` の書き方

最初は、`node --test` で動く JavaScript のテストを想定した内容になっている。ほかの言語なら、下の例のように書き換える。

最初の `verify` の `node --test` は、進め方の道具のテスト（`tools/workflow/`）も一緒に動かす。
別のコマンドに書き換えるときは、道具のテストが外れないように、`npm run --silent test:workflow` を足す。

| 項目 | 意味 | 書かなければ |
|---|---|---|
| `sourceExtensions` | コードとみなす拡張子。`経緯:` のコメントを探す | 必須 |
| `testPaths`、`testNamePatterns` | テストの場所と、テストの名前の書き方。`{name}` に名前が入る | 必須 |
| `inSourceTestPatterns` | テストをソースの中に書く言語で、テストが始まる行の書き方。その行からファイルの終わりまでを、テストとして扱う | なし |
| `verify` | コミット前に動かす検査。上から順に動く。配列でまとめたものは同時に動く | なし |
| `breakTests` | テストの場所（`tests`）ごとの、1つだけ動かす方法（`run`）と、落ちたときの表示（`failed`）。`{test}` に名前が入る。名前の中の `.` や `(` は、その文字そのものに合うように、前に `\` を付けて入れる。ここで動かすテストは `verify` でも動かす。`verify` が通ったままのコードなら、壊す前に通ることの確かめを省くため | なし |
| `breakLinks` | 壊して試す写しから、そのまま使うフォルダ。ビルド結果の置き場所は入れない。壊したものが本物に混ざる | なし |
| `docsPaths` | 文書とみなす場所。前に全部通ってからここしか変わっていなければ、コミットのときのテストを省く | `.md`、`openspec/`、`LICENSE` |
| `spikePaths` | 試作の置き場所。前提を確かめ終わる前でも、ここだけはコミットできる | `spike/` |
| `ignore` | 見ないフォルダの名前 | `node_modules`、`dist`、`.git` |
| `requirements`、`manualChecks` | 要件と、手動で確かめる項目のファイル | `REQUIREMENTS.md`、`docs/manual-check.md` |

## Rust の例

```json
{
  "sourceExtensions": [".rs", ".toml"],
  "testPaths": ["(^|/)tests/"],
  "testNamePatterns": ["\\bfn {name}\\s*\\("],
  "inSourceTestPatterns": ["^mod tests\\s*\\{"],
  "ignore": ["node_modules", "target", ".git"],
  "breakTests": [
    { "tests": "(^|/)tests/", "run": "cargo test {test}", "failed": "^test {test} \\.\\.\\. FAILED" },
    { "tests": "(^|/)src/", "run": "cargo test {test}", "failed": "^test (\\S+::)?{test} \\.\\.\\. FAILED" }
  ],
  "verify": [["npm run --silent test:workflow", "cargo test -q --workspace"]]
}
```

`inSourceTestPatterns` を書くと、Rust の `#[cfg(test)] mod tests { … }` のようにソースの中に書いたテストも、仕様の「検証:」や `経緯:` から名指しできる。
テストとして扱うのは、書き方に合う最初の行（すぐ上の `#[cfg(test)]` などの印と空行を含む）から、ファイルの終わりまで。
別のファイルにあるテストを取り込むだけの行（`mod tests;`）には合わない書き方にする。合うと、その行より後ろのソースがすべてテストとして扱われる。
その範囲の行を消す・変えるコミットにだけ `Change:` が要り、それより前の行を変えるコミットには要らない。
書かなければ、ソースの中のテストは名指しできず、消しても `Change:` を求められない。

## Unity（C#）の例

Unity に依存しない部分を `dotnet test` で、残りを Unity のテストランナーで動かす。
`scripts/test-unity.sh` は、Unity をコマンドラインから動かして、落ちたテストを `FAIL <名前>` と表示する自作のスクリプト。
動いている実例が [kamahir0/navtree](https://github.com/kamahir0/navtree) にある。

```json
{
  "sourceExtensions": [".cs", ".asmdef", ".csproj", ".sh"],
  "testPaths": ["(^|/)Tests/"],
  "testNamePatterns": ["\\bpublic (?:void|IEnumerator|async Task) {name}\\s*\\("],
  "ignore": ["node_modules", ".git", "Library", "Temp", "Logs", "UserSettings", "Build", "obj", "bin"],
  "breakTests": [
    { "tests": "(^|/)Tests/Editor/", "run": "DOTNET_CLI_UI_LANGUAGE=en dotnet test dotnet/MyGame.Tests --nologo --filter Name={test}", "failed": "^\\s*Failed {test} \\[" },
    { "tests": "^Assets/Tests/PlayMode/", "run": "./scripts/test-unity.sh PlayMode {test}", "failed": "^FAIL {test}$" }
  ],
  "verify": [["npm run --silent test:workflow", "dotnet test dotnet/MyGame.Tests --nologo"], "./scripts/test-unity.sh"]
}
```

- `.meta` は `sourceExtensions` に入れない。Unity が書き換えるので、検査の対象にすると手間だけが増える。
- Unity のエディターで同じプロジェクトを開いていると、コマンドラインからは動かせない。検査の前に閉じる。

## 合わせた後に

検査を足したら、一度わざと落として、`npm run verify` が止まるのを見ておく。テストが1件も動かないまま通る設定は、見ただけでは分からない。
