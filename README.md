# ①課題名
メモ帳アプリ
- ACTIONMAP90

## ②課題内容（どんな作品か）
- 大目標・中目標からマンダラチャートを自動生成し、30/60/90 daysのアクションプランに落とし込むアプリ
- Javascriptのlocalstorage学習を行うため、以下をlocalstorageで実装
  - 大目標・中目標・アクション
  - LLMのAPIシークレット

## ③アプリのデプロイURL
https://keiichizup-ai.github.io/0529_kadai/

## ④アプリのログイン用IDまたはPassword（ある場合）
(なし)

## ⑤工夫した点・こだわった点
- 初めは大目標からアクションプランまで全部自分で入力する想定だったが、めちゃくちゃ大変だと分かったので、レコメンドアクションを自動で生成する様にした
- LLMのAPIキーは、セキュリティの観点から自分のものを使い、localstorage or sessionstorageのいずれかを選択可能にした

## ⑥難しかった点・次回トライしたいこと（又は機能）
- LLM APIキーの実装方法
- 画面レイアウト

## ⑦フリー項目（感想、シェアしたいこと等なんでも）
# セキュリティについて
このアプリはGitHub Pagesで動作する完全なクライアントサイドアプリです。

開発者のOpenAI APIキー、Gemini APIキーは一切含まれていません。
AI機能を使う場合、ユーザー自身のAPIキーを入力してください。

APIキーは、ユーザーの選択に応じて以下のどちらかに保存されます。

- sessionStorage: 今回のタブのみ有効。タブを閉じると削除されます。
- localStorage: このブラウザに保存され、次回以降も残ります。

共有PCや信頼できない環境では、APIキーをlocalStorageに保存しないでください。

本格公開・販売する場合は、APIキーをフロントエンドに置かず、
Cloudflare Workers、Vercel Functions、Netlify Functionsなどの
バックエンド経由でAI APIを呼び出す構成に移行してください。
