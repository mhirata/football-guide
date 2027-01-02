# 設計と技術選定

## このアプリの構成（football-guide）

スマートフォンで観戦前・観戦中に使う、オフライン対応の静的 SPA。Node.js は開発時の検証にのみ使い、配信・実行にサーバーサイドの処理、DB、外部 CDN は必要としない。

```mermaid
flowchart TD
    A[開発者 / AI] -->|commit / push| B[GitHub main]
    B --> C[GitHub Actions: test]
    C --> D[公開ファイルを _site に抽出]
    D --> E[GitHub Pages / HTTPS]
    E --> F[端末のブラウザ]
    F --> G[Service Worker / Cache Storage]
    F --> H[localStorage: 操作設定]
```

- **HTML/CSS/Vanilla JS**：ビルド不要、外部依存なし。小規模な教材に適する。
- **ハッシュルーティング**：`#home` などで画面を切り替える。静的ホスティングにサーバールーティングを要求しない。
- **SVGアニメーション**：`engine-v110.js` が選手とボールを描画。時間・座標データを `plays-v110.js` に置き、補間・再生・停止・シーク・速度・軌跡と教材の内容を分離。
- **PWA**：manifest はアプリ情報、Service Worker は通信を制御、Cache Storage は教材を保持。アプリの操作設定は localStorage。
- **GitHub Pages**：静的ファイルの HTTPS ホスティング。プロジェクトサイトは `/<repository>/` 配下なので、ルート絶対パスを避ける。

## GitHub Actions を選んだ理由

GitHub Pages の Source を Deploy from a branch にして main の / (root) を選んでも、ビルド不要な本アプリは公開可能。ブランチ公開自体も GitHub 内部のワークフローでデプロイされる。

独自 Actions を採用した理由はデプロイそのものではなく、次の制御にある。

1. JavaScript 構文検証とアニメーションの回帰テストに合格した場合だけ公開する。
2. リポジトリと公開成果物を分離し、README、テスト、開発用資料、テンプレートを公開成果物に含めない。
3. 将来、TypeScript、Vite、静的生成、E2E テストなどを CI に追加できる。
4. コミットとデプロイ結果を追跡できる。

実際のワークフローは [pages.yml](../.github/workflows/pages.yml)。公開対象をリポジトリ直下から `_site/` に集めてアップロードする。公開 URL で README が表示される事象があったため、静的ファイルはリポジトリ直下に配置した。原因は確定していないが再デプロイ後のガイド表示は確認済み。Public リポジトリのファイルは Pages の抽出対象から除いても GitHub 上で公開されるので、秘密情報をコミットしないこと。

## PWA の設計上の要点

1. `manifest.webmanifest` の id、start_url、scope とアイコンを相対パスにする。
2. HTTPS（開発時の localhost は例外）で Service Worker を登録する。
3. install で全教材を取得し、HTTP ステータス、転送先、HTML の版識別子を検査する。途中で失敗した新キャッシュは削除する。
4. activate で自分のスコープかつ旧版のキャッシュのみ削除する。他の Pages プロジェクトを巻き込まない。
5. fetch は同一オリジン・対象パスの教材を Cache First で返す。対象外のリクエストは通常処理に任せる。
6. MessageChannel で制御中の Worker から版・保存数を取得し、UI に表示する。保存済みであることと実機の通信遮断試験は別の確認。
7. 端末の保存領域は OS やブラウザに削除され得る。公開 URL のオリジン変更時は再保存が必要。同一オリジン上の localStorage は URL パスでは分離されないのでキーをアプリ固有にする。

### 版の更新

現行アプリでは index の版メタ、参照する版付き JS/CSS ファイル、app の期待版、SW の版とキャッシュ対象を揃える。新しい Worker が全ファイルを保存した後に有効化し、旧版のキャッシュを削除する。既に開いた画面の版と Worker の版のずれには注意。旧タブの更新、実機の再起動も確認する。

## v1.1.0 戦術可視化の拡張

世界座標は不変で、project(view, orientation, x, y) で横（右が攻撃）と縦（上が攻撃）へ変換する。文字は座標だけ変換し回転させない。画面上のボール前方オフセットも視点に合わせる。scene.plans は actor / kind / points / label を持ち、予定ルートとブロック方向を実軌跡とは別レイヤーに描画する。ブロック予定線は当該ブロッカーの時系列座標から生成し、担当 defender と接触地点の距離をテスト。scene.zones は担当範囲の模式的な矩形。QBドリルは判断時刻2秒まで共通のシーン、選択後は同じ座標状態から投球先ごとの結果へ進む。結果は固定の教育例。

## 再利用するもの / 固有のもの

| 共通基盤 | アメフト固有 |
| --- | --- |
| ハッシュ遷移、レスポンシブ UI | 10ページの教材、試合情報 |
| manifest、SW、保存状況 UI | 守備・攻撃のプレーデータ |
| localStorage、更新、キャッシュ試験 | ポジションや得点ルール |
| CI と静的配信、リリース手順 | フィールドと軌跡のSVGエンジン |

別アプリは [再利用ガイド](reuse.md) に従い、競技固有のコードを抜いたスターターから開始する。スポーツ作戦ボードのように同じ座標・時間モデルが有用な場合のみ、既存アニメーションエンジンを検討する。

## 参考

- [GitHub Pages の公開元設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Service Worker API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [Web App Manifest (MDN)](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest)
