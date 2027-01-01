# 静的PWAスターター

HTML/CSS/Vanilla JS + Service Worker + GitHub Pages + 自動テストのひな型。スポーツ固有の教材・コードは含まない。Node 22 はテスト用で、実行時の Node や npm パッケージは不要。

## 起動

このディレクトリの内容（隠しファイル含む）を新しいリポジトリのルートへコピー。

```bash
node --test tests/*.test.cjs
python3 -m http.server 8000
```

http://localhost:8000/ で開く。表示名の保存とオフライン準備画面を確認する。

## 設定・開発方針

- index.html：画面、版メタ、タイトル。アプリ固有画面を追加する場合は app.js のルーティングも変更。
- app.js：操作・localStorage・Worker の状態表示。表示名サンプルを要件に合わせて置換。
- style.css：スマホ向けスタイル。
- manifest.webmanifest：アプリ名、色、アイコン、相対パスでのスコープ。
- sw.js：全教材の事前保存、Cache First、更新、スコープ別キャッシュ、保存数の照会。
- tests/pwa.test.cjs：構成と Worker の挙動のテスト。アプリ固有の回帰テストを追加。
- .github/workflows/pages.yml：テストと静的ファイルの公開。
- アイコンは仮画像。アプリ名と合わせて変更する。

## 公開

GitHub の新規リポジトリに push。Settings → Pages → Build and deployment → Source を GitHub Actions にし、Actions の Deploy PWA to GitHub Pages を実行する。以降 main 更新で自動テストとデプロイが実行される。

ブランチ公開が必要なら Deploy from a branch → main / (root) でも起動できる。ただし独自テストによる公開ゲートと、公開物の選別を利用する場合は Actions 方式を選ぶ。

## 更新と検証

- 公開ファイルを変更したときは index.html の pwa-version と sw.js の VERSION を同じ新しい値へ上げる。同じ版のままデプロイすると既存キャッシュが古いままになる、または新旧ファイルが混在することがある。
- 新しいリソースを追加したら sw.js の FILES と .github/workflows/pages.yml の cp 対象を更新し、テストの期待値も調整。
- 新版は全ファイル保存後、現在のタブが閉じられるか利用者が「最新版を確認・適用」を押した時に有効化する。旧版キャッシュは有効化時に削除。複数タブでは Worker の切り替わりに伴う再読み込みが起きるため、長時間の入力を伴うアプリでは未保存入力の扱いも設計する。
- テスト後、公開先で Service Worker・全ファイル保存・キャッシュ起動試験を確認。実機の機内モード＋Wi-Fiオフで閉じて再起動する試験は別途実施する。
- ブラウザ側の保存領域は永続保証されない。オフライン準備の再確認を推奨。

Public リポジトリと Pages に秘密情報を載せない。ログイン・データ同期・サーバー側秘密鍵が必要な場合はバックエンドを別途設計する。
