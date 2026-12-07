# ボードゲーム世界旅行

ブラウザで遊べる3Dの旅行＆ボードゲーム。`index.html` を Web サーバー上で開くと動きます（ファイルを直接ダブルクリックで開くと、データが読み込めません）。

## ファイルの構成

- `index.html`：画面の骨組み（HTML と CSS）。最後にある読み込み用のスクリプトが、`assets/` のデータを読み込んでから `js/` のプログラムを順番に動かします。
- `js/`：ゲームのプログラム。**この順番で読み込まれ、前のファイルの変数を後のファイルが使います。**
  - `03-engine.js`：将棋エンジン
  - `04-app.js`：画面と対局の進行
  - `05-real-board.js`：盤・駒の表示
  - `06-main.js`：音（駒音・BGM）
  - `07-rank-lib.js`：ランク
  - `08-dojo3d.js`：3D道場・アバター
  - `09-world-trip.js`：**世界旅行の本体**（街の3D、ストーリー、ミニゲーム、おつかいなど）。ひとつの大きな関数の中に全部入っているので、中の関数どうしは同じ名前を共有しています。
- `assets/`：3Dデータと画像
  - `*.glb`：建物・車・小物の3Dモデル（浅草・パリ・北京・秋葉原・ニューヨーク）
  - `*.bin`：キャラクター（VRM）のデータ

## 直すときのヒント

- 街ごとの作り：`buildPlace0` と、`asaExtend` / `nyExtend` / `akExtend`、`asaDistricts` / `nyDistricts` / `akDistricts`
- おつかい：`ERR` と `ERR_AT`
- 第六章インド（デリー）：街・台詞・チャトランガはすべて `09-world-trip.js` の後ろのほう（`buildDelhi`、`GE.chaturanga`、`i1`〜`i5` の話）
- 最終章（天空の盤の島）：島・ボス戦・物語・銀狼とパムの映像は `09-world-trip.js` のいちばん後ろ（`buildSky`、`bossBattle`、`sr3d`、`f1`〜`f3` の話）
- 島と盤の守り神の3Dモデルは `assets/island.glb`・`assets/kami.glb`。作ったときの Blender のプログラムは `blender/` フォルダ
- 主人公（開拓者の男の子・女の子）と銀狼は VRM モデル（`assets` の中）。旅人をつくる画面で男の子・女の子を選べます
- 3Dモデルの作者表示：「Star Rail - Pom Pom」 by X9_YT（Sketchfab, CC BY 4.0）。開拓者・銀狼は VRoid Hub のモデル
- 3Dモデルの置き方：`trgPlace`、`trgCity`、`trgShop`
- `__A[番号]` は `assets/` から読み込んだデータです（番号の順番は `index.html` の `ASSETS` の並び）。番号を変えないでください。
