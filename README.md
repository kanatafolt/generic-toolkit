# Generic Toolkit

[ツール一覧](https://kanatafolt.github.io/generic-toolkit/) · [画像変換・軽量化](https://kanatafolt.github.io/generic-toolkit/image/)

画像を選択またはドロップし、一括変換後に「比較」で確認して個別または ZIP で保存できます。画像はブラウザ内で処理し、サーバーに送信しません。

- 入力は PNG、JPEG、WebP、AVIF、GIF、BMP。ブラウザのデコーダーに依存し、アニメーションは先頭フレームのみ使用します。
- 出力は WebP、JPEG（透明部分は白）、PNG。ブラウザに指定形式のエンコーダーがない場合はエラーになります。Canvas で再描画するため、元の EXIF などの保持は想定していません。
- 初期設定は WebP、長辺最大 1920 px、品質 80。縦横比を保ち、拡大しません。400 KiB を超える場合は品質 68、それでも大きければ長辺最大 1280 px を試し、最小の結果を採用します。容量の保証はありません。小さな元画像では変換後のほうが大きくなることがあります。
- 変換は順次実行します。ZIP はメモリ上で生成するため、大量の画像は分割してください。

## プレビューと保存先

サムネイルをクリックすると、変換前でも比較画面を開けます。「この画像を変換」で選択した画像だけを変換できます。画面外の背景をクリックするか Esc キーで閉じます。配色は端末の設定に従い、ヘッダーで切り替えると次回もその配色を使います。

デスクトップ版 Chrome、Edge など File System Access API に対応したブラウザでは、個別画像と ZIP の保存先を選択できます。HTTPS または localhost で利用してください。

- 「保存時に選択」は保存のたびに保存先とファイル名を指定します。
- 「フォルダを事前指定」はページを開いている間、選んだフォルダを使います。同名ファイルがある場合は連番を付けます。
- 「ブラウザのダウンロード設定に従う」は通常のダウンロードです。保存先選択 API が使えない場合もこの方法になります。

## 別プロジェクトで利用する

Git 依存として導入できます。実運用では動作確認したコミット SHA に固定してください。

```sh
npm install git+https://github.com/kanatafolt/generic-toolkit.git#main
```

```js
import { optimizeImage } from "@kanatafolt/generic-toolkit/image";

// file はブラウザで選択した File。Blob も受け付けます。
const { blob, name, width, height, originalBytes } = await optimizeImage(file);
console.log(name, blob.type, width, height, originalBytes, blob.size);
```

変換モジュールは UI や ZIP ライブラリから独立したブラウザ用 ES モジュールです。型定義を同梱しています。アップロード機能を組み込む場合は、呼び出し元で変換後の Blob をリクエスト本文に、blob.type を Content-Type に使えます。保存先のキー生成・認可・送信は呼び出し元が担当します。R2 の秘密鍵はブラウザに配置しないでください。

第 2 引数で次の設定を個別に上書きできます。

| 項目 | 初期値 | 指定方法 |
| --- | --- | --- |
| format | webp | webp / jpg / png |
| maxEdge | 1920 | 1〜8192 の整数（px） |
| quality | 0.8 | 0〜1。PNG には適用しません |
| targetBytes | 409600 | 目標バイト数。0 で追加調整を無効化。PNG は対象外 |

## 開発と公開

ビルド不要です。GitHub Pages の公開元は main ブランチの /docs に設定します。ツールを増やすときは docs/ 以下に個別ディレクトリを作り、docs/index.html から相対リンクを追加します。再利用する処理は docs/lib/ に置き、package.json の exports に追加します。

```sh
python3 -m http.server 3000 --directory docs
```

テストは Node.js と Python 3 がある環境で実行します。既存の Chromium を使う場合はインストール手順を省き、CHROMIUM_PATH を指定できます。

```sh
npm ci
npx playwright install chromium
npm test
```

ZIP 作成には [fflate](https://github.com/101arrowz/fflate) を利用します。更新時は node_modules/fflate/umd/index.js と LICENSE を docs/vendor/fflate.js と docs/vendor/fflate.LICENSE.txt にそれぞれコピーします。
