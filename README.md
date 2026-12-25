# お願い駆動開発

お願いは軽く、要件は固く。

仕様ではなく、人間のお願いを起点にして、AI と作る進め方のひな形。
人間は普段の言葉で頼み、仕様を起こして作るのは AI。なぜそうなっているかと、何で確かめたかを、後から追えるように残す。

[PadChord](https://github.com/kamahir0/padchord) を作りながら決め、起きてしまった失敗を直したものである。

## 向いているもの

- 長く直し続ける、自分ひとりの開発
- 後から「なぜこうなっているか」が分からなくなると困るもの

使い捨ての小さなツールには重すぎる。複数人での開発は、まだ試していない。
すでにある大きなコードには、一度入れた（Tauri と Rust と TypeScript の OSS）。そのときに分かったことは、下の「知っておくこと」に書いた。

## 使い方

Node.js 22.20 以降と git が要る。Mac か Linux で使う。Windows については、下の「知っておくこと」を読む。

```bash
mkdir my-app && cd my-app && git init
node ~/workspace/onegai/install.mjs .
npm install
```

あとは AI に、作りたいものを普段の言葉で伝える。最初にすることは次の3つで、どれも AI に任せてよい。

1. 会話から `REQUIREMENTS.md` の文面を起こし、人間の了承を得る
2. `workflow.config.json` を、使う言語に合わせる
3. 外れたら作り直しになる前提を、小さな試作で確かめる

人間がするのは、要件を決めること、了承すること、実物で確かめることだけである。

## 何が入るか

| 場所 | 中身 | 新しくしたとき |
|---|---|---|
| `docs/workflow.md` | 進め方の本文 | 置き換わる |
| `tools/workflow/`、`.githooks/` | 決まりを守れているかの検査 | 置き換わる |
| `openspec/schemas/onegai/` | 変更記録の形 | 置き換わる |
| `package.json` | 上を動かすためのコマンド | 足りないものだけ足す。前の版のひな形が入れたままのコマンドは置き換える |
| `CLAUDE.md`、`REQUIREMENTS.md`、`.gitignore`、`docs/manual-check.md`、`workflow.config.json`、`openspec/config.yaml` | プロジェクトのもの | 変わらない |

新しくするときも、同じ `node install.mjs <フォルダ>` を実行する。置き換えたファイルを表示する。
「置き換わる」ものにコミットしていない変更があれば、何も書かずに止まる。
初めて入れるときは、同じ名前の別のファイルがあれば止まる。`CLAUDE.md` や `REQUIREMENTS.md` などがすでにあれば、変えずに、合わせるところを表示する。

## `workflow.config.json`

最初は、`node --test` で動く JavaScript のテストを想定した内容になっている。ほかの言語なら、下の Rust の例のように書き換える。

| 項目 | 意味 | 書かなければ |
|---|---|---|
| `sourceExtensions` | コードとみなす拡張子。`経緯:` のコメントを探す | 必須 |
| `testPaths`、`testNamePatterns` | テストの場所と、テストの名前の書き方。`{name}` に名前が入る | 必須 |
| `inSourceTestPatterns` | テストをソースの中に書く言語で、テストが始まる行の書き方。その行からファイルの終わりまでを、テストとして扱う | なし |
| `verify` | コミット前に動かす検査。上から順に動く。配列でまとめたものは同時に動く | なし |
| `breakTests` | テストの場所（`tests`）ごとの、1つだけ動かす方法（`run`）と、落ちたときの表示（`failed`）。`{test}` に名前が入る。名前の中の `.` や `(` は、その文字そのものに合うように、前に `\` を付けて入れる | なし |
| `breakLinks` | 壊して試す写しから、そのまま使うフォルダ。ビルド結果の置き場所は入れない。壊したものが本物に混ざる | なし |
| `docsPaths` | 文書とみなす場所。前に全部通ってからここしか変わっていなければ、コミットのときのテストを省く | `.md`、`openspec/`、`LICENSE` |
| `spikePaths` | 試作の置き場所。前提を確かめ終わる前でも、ここだけはコミットできる | `spike/` |
| `ignore` | 見ないフォルダの名前 | `node_modules`、`dist`、`.git` |
| `requirements`、`manualChecks` | 要件と、手動で確かめる項目のファイル | `REQUIREMENTS.md`、`docs/manual-check.md` |

Rust の例:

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

検査を足したら、一度わざと落として、`npm run verify` が止まるのを見ておく。テストが1件も動かないまま通る設定は、見ただけでは分からない。

## 知っておくこと

### コミットのときの検査が入らない場合

検査は、`npm install` のたびに `tools/workflow/hooks.mjs` が git のフックとして入れる。次のときは入れずに、理由を1行表示する。`npm install` は止めない。

- git リポジトリではない（ソースの zip を展開した場合）。`npm run verify` も動かないので、`workflow.config.json` の `verify` にあるコマンドを直接動かす
- git リポジトリの一番上ではないフォルダ（別のリポジトリの中に置いた場合）。入れると、外側のリポジトリのフックが変わるため
- Windows。下に書く

`npm install` をする前のコミットと、`--no-verify` を付けたコミットも、検査を通らない。

### フックを通らなかったコミットを、後から見る

`Requirements-Approved:` や `Change:` のような、コミットごとの決まりを見るのは手元のフックだけである。
すでに作ったコミットは、次のコマンドで、コミットのときに見る決まりで後から見られる。

```bash
npm run check -- --commits origin/main..HEAD
```

CI に入れるなら、次のようにする（GitHub Actions の、pull request で動かす例）。履歴が要るので、`fetch-depth: 0` を付ける。

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0
- uses: actions/setup-node@v4
  with:
    node-version: 22
- run: npm ci
- run: npm run check
- if: github.event_name == 'pull_request'
  run: npm run check -- --commits "origin/${{ github.base_ref }}..HEAD"
```

- 枝の合流のコミット、最初のコミット、進め方を入れる前のコミットは見ない。
- 当てはめるのは、今の道具が持っている決まりである。決まりができる前のコミットを範囲に入れると、当時はなかった決まりで止まる。
- 確かめるための一時フォルダは、履歴を共有するだけの別のリポジトリとして作り、終わったら消す。元のリポジトリには何も書かない。

### `git worktree`

フックの置き場所は、git の設定として、すべての作業フォルダで共有される。
`git worktree` で作った作業フォルダでも検査が動くので、その中でも `npm install` を行う。していなければ、コミットのときにそう表示して止まる。

### Windows

実機で確かめていないので、フックは入れない。WSL の中に clone して使う。
`npm run check`、`npm run openspec`、`npm run verify` は、Windows のシェルでは読めない書き方をやめたが、動くことは確かめていない。
`workflow.config.json` に書くコマンドは、プロジェクトのもの。ひな形の `breakTests` は引用符 `'…'` を使うので、cmd.exe では動かない。
Windows で試すなら、`git config core.hooksPath .githooks` を自分で実行する。外すのは `git config --unset core.hooksPath`。

### テストの名前

- `テスト:` に並べる名前は `,` で区切る。名前の中に `,` や `、` があってもよい。実在するテストの名前になる、一番長いつながりを1つの名前とみなす。
- 名前に `'` `"` `` ` `` `$` `\` のどれかがあるテストは、`npm run break` で動かせない。`経緯:` から名指しするなら、名前を変えるか、別のテストを書く。
  `.` や `(` などのほかの記号は使える。

### `npm run break` の写し

壊すのは一時フォルダの写しで、`ignore` に書いた名前のフォルダ（`target` など）は、写しの中でどの深さにあっても、次の回まで残す。
依存のビルド結果は使い回せる。写したソースは毎回新しいファイルになるので、自分のコードは毎回組み立て直す。

## このひな形を直すとき

`template/` を直し、`node --test` を通す。使っているプロジェクトには、`install.mjs` で入れ直す。
