# お願い駆動開発

お願いは気軽に、要件は必ず守る。

仕様ではなく、人間のお願いを起点にして、AI と作る進め方のひな形。
人間は普段の言葉で頼み、仕様を起こして作るのは AI。なぜそうなっているかと、何で確かめたかを、後から追えるように残す。

[PadChord](https://github.com/kamahir0/padchord) を作りながら決め、起きてしまった失敗を直したものである。

## 向いているもの

- 長く直し続ける、自分ひとりの開発
- 後から「なぜこうなっているか」が分からなくなると困るもの

使い捨ての小さなツールには重すぎる。複数人での開発は、まだ試していない。
すでにある大きなコードには、一度入れた（[masterdata](https://github.com/kamahir0/masterdata)、Tauri と Rust と TypeScript）。Unity では [NavTree](https://github.com/kamahir0/navtree) で使っている。

## 使い方

Node.js 22.20 以降と git 2.36 以降が要る。Mac か Linux で使う。Windows については、下の「知っておくこと」を読む。
このリポジトリを clone する必要はない。始め方は2つある。

### AI のスキルを使う

[`skills/onegai-driven-development`](skills/onegai-driven-development) を、使っている AI のスキルとして入れておく。ひな形も一緒に入る。
[Microsoft APM](https://github.com/microsoft/apm) なら、次のコマンドで入る。

```bash
apm install -g kamahir0/onegai-driven-development/skills/onegai-driven-development
```

あとは AI に「お願い駆動開発で始めて」と言う。すでにあるコードなら「このプロジェクトをお願い駆動開発にして」と言う。
ひな形を入れ、使う言語に検査を合わせ、会話から要件の文面を起こすところまで AI が進める。

### コマンドで入れる

```bash
mkdir my-app && cd my-app && git init
npx github:kamahir0/onegai-driven-development .
npm install
```

あとは AI に、作りたいものを普段の言葉で伝える。最初にすることは次の3つで、どれも AI に任せてよい。

1. 会話から `REQUIREMENTS.md` の文面を起こし、人間の了承を得る
2. `workflow.config.json` を、使う言語に合わせる（[書き方と例](skills/onegai-driven-development/references/config.md)）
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

新しくするときは、AI に「ワークフローを新しくして」と言うか、同じ `npx` のコマンドを実行する。置き換えたファイルを表示する。
「置き換わる」ものにコミットしていない変更があれば、何も書かずに止まる。
初めて入れるときは、同じ名前の別のファイルがあれば止まる。`CLAUDE.md` や `REQUIREMENTS.md` などがすでにあれば、変えずに、合わせるところを表示する。

## 知っておくこと

### 検査が調べること

`npm run check` とコミットのときのフックが、次を調べる。

- 要件のファイルがある。要件に対応する仕様が、消えていない（まだ作っていない要件は「残り」として知らせる）
- 仕様が指す番号の要件が、要件のファイルにある（書き方が崩れて数えられない要件を見つける）
- 仕様の全シナリオに、実在するテストか手動項目が付いている
- `経緯:` `テスト:` `手動:` の参照先が実在する
- 変更記録に、お願いの原文・解釈・判断・仮決め・壊してはいけないこと・先に確かめることが書かれている
- 先に確かめることに `[ ]` が残る間は、`spike/` とテスト以外のコードを変えない
- 変更記録をしまうとき、`[ ]` が残っておらず、壊すと落ちるのをすべて確かめ、別の AI のレビューと確かめていないことが書かれている
- `経緯:` で名指ししたテストが、壊すと落ちるのを確かめている
- 既存テストの行を消す・変えるコミットに、`Change: <名前>` がある。
  ソースの中に書いたテストは、`workflow.config.json` の `inSourceTestPatterns` に始まりの行の書き方があるものだけを見る
- `REQUIREMENTS.md` を変えるコミットに、`Requirements-Approved: <人間の発言>` がある

作業中の変更がある間は、その差分のテスト不足、外す・書き換える仕様の古いテスト、要件の対応もれ、
レビューと壊して確かめる作業の残りを「残り」として表示するだけで、コミットは止めない。作業中の変更がなくなると、同じ不足がエラーになる。
ただし、しまった変更記録のテストを変えたときは、作業中の変更記録の `breaks.json` に壊し方を書くまで止まる。

前に全部のテストが通ってから、文書のほかに何も変わっていなければ、コミットのときのテストは省く。
`先に確かめること` の節がない古い変更記録は、この決まりができる前のものなので、レビューと壊して確かめる作業を求めない。

検査が見るのは、コミットする中身ではなく今のフォルダの中身である。足し忘れたファイルがあれば、コミットのときに表示する。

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

`skills/onegai-driven-development/template/` を直し、`npm test` を通す。使っているプロジェクトには、次のコマンドで入れ直す。

```bash
node skills/onegai-driven-development/install.mjs <プロジェクトのフォルダ>
```

決まりは `template/docs/workflow.md` に書く。`SKILL.md` には、入れる手順だけを書く。スキルのない場所で開発する AI や人にも、決まりが届くようにするため。
`docs/workflow.md` は、AI が作業のたびに読む。AI の動きを変えない説明は、そこではなくこの README に書く。

## ライセンス

[MIT](LICENSE)
