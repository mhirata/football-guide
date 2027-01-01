# アメフト観戦ガイド
スマートフォン向け、外部API・CDN不要の静的PWA。GitHub Pages用の静的PWA。現時点は観戦前4講・観戦中6ページ（v1.0.1）。

## ドキュメント・再利用

- [設計と技術選定（PWA・CI/CD・GitHub Pages）](docs/architecture.md)
- [別アプリの作り方・AIへの初期指示・リリースチェックリスト](docs/reuse.md)
- [実行可能な汎用PWAスターター](templates/pwa-starter/README.md)：アメフト教材を含まない独立したひな型

公開サイト：[アメフト観戦ガイド](https://mhirata.github.io/football-guide/)

## 構成
- index.html：画面とシーンナビゲーション
- style-v100.css：スタイルと拡大表示
- engine-v023.js：SVGベースの再生エンジン
- plays-v101.js：説明用のプレーデータとシーン生成
- app-v101.js：全10ページの各シーン、操作、PWA状態
- content.json：旧検証用データ（互換性のため残存）
- sw.js：バージョン別の全ファイル事前キャッシュ
- manifest.webmanifest：インストール情報

## アニメーションの仕様
フィールド座標 x は左側ゴールラインからのヤード数（-10〜110）、y は横幅（0〜53.333）。
シーンの duration は秒。actors の各要素は id、label、team（O/D）、frames（[時刻, x, y] の配列）。ball も同じ座標形式。view（min,max,height）で描画範囲を指定。los、target、annotations、phases は任意。FootballEngine.Player に渡すと再生できる。描画は模式的で、実際のプレーの完全な再現ではない。

## 更新
版を上げるときは版付きファイル名、HTMLの football-guide メタ、SWのバージョン・事前キャッシュ一覧、アプリの期待バージョンをそろえる。旧キャッシュは新しい全ファイルの保存成功後に削除する。
公開用の静的サイトはリポジトリ直下の静的ファイルだけで動作する。HTTPS（ローカル検証は localhost）を使用する。

## データ検証
node tests/engine.test.cjs

表示設定（速度・軌跡・注目選手）は localStorage に保存し、別のシーンや再起動時も引き継ぐ。存在しない選手は一時的に全員表示へ切り替わる。シーンの possession（id, from, to）で保持者を明示する。保持中のボール表示はその選手の正面に固定し、周囲の選手との重なりは許容する。保持者がいない時間は元のボール座標で描画する。実際の座標や軌跡は変更しない。

軌跡の区切りはシーンの trailResets（秒、昇順）で指定し、現在時刻以前の最後の区切りを起点とする。ハドル付きランではセットへの移動開始（1.2秒）とセット完了（3秒）でリセットする。注目選手・ボールの軌跡にも同じ処理を適用する。

## GitHub Pages への公開
新規リポジトリの main ブランチにこのディレクトリの内容を配置する。Settings → Pages → Build and deployment → Source を GitHub Actions に設定し、Actions の Deploy PWA to GitHub Pages を実行する。以降 main への push でテストと公開が走る。公開先は https://<owner>.github.io/<repository>/ 。
Actions は静的ファイルだけを _site に集めて公開する。リポジトリ直下にも index.html を置くため、ブランチ公開でも同じURLで動作する。GitHub Pages の配下パスに対応するため、教材や manifest、Service Worker は相対パスを使用する。別オリジンからの移行後は、端末で改めてオフライン準備を行う。
