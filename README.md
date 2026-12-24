# お願い駆動開発

お願いは軽く、要件は固く。

仕様ではなく、人間のお願いを起点にして、AI と作る進め方のひな形。
人間は普段の言葉で頼み、仕様を起こして作るのは AI。なぜそうなっているかと、何で確かめたかを、後から追えるように残す。

[PadChord](https://github.com/kamahir0/padchord) を作りながら決め、起きてしまった失敗を直したものである。

## 向いているもの

- 長く直し続ける、自分ひとりの開発
- 後から「なぜこうなっているか」が分からなくなると困るもの

使い捨ての小さなツールには重すぎる。複数人での開発と、すでにある大きなコードに入れた場合は、まだ試していない。

## 使い方

Node.js 22.20 以降と git が要る。Mac か Linux で使う。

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
| `package.json` | 上を動かすためのコマンド | 足りないものだけ足す |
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
| `verify` | コミット前に動かす検査。上から順に動く。配列でまとめたものは同時に動く | なし |
| `breakTests` | テストの場所（`tests`）ごとの、1つだけ動かす方法（`run`）と、落ちたときの表示（`failed`）。`{test}` に名前が入る | なし |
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
  "ignore": ["node_modules", "target", ".git"],
  "breakTests": [
    { "tests": "(^|/)tests/", "run": "cargo test {test}", "failed": "^test {test} \\.\\.\\. FAILED" }
  ],
  "verify": [["npm run --silent test:workflow", "cargo test -q --workspace"]]
}
```

検査を足したら、一度わざと落として、`npm run verify` が止まるのを見ておく。テストが1件も動かないまま通る設定は、見ただけでは分からない。

## このひな形を直すとき

`template/` を直し、`node --test` を通す。使っているプロジェクトには、`install.mjs` で入れ直す。
