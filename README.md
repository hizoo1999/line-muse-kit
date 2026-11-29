# LINEグループにMuseを参加させるキット

LINE公式アカウントを窓口にして、自分のMuseをLINEの1対1トークやグループトークに参加させるための構築キットです。
実際に稼働している構成をもとに、他の人が自分のアカウントで同じ仕組みを作れるよう「型」としてまとめました。

## 仕組み（全体の流れ）

```
LINEグループの発言
  → LINE公式アカウント（Messaging API）の Webhook
  → Google Apps Script（GAS）が受け取り、メールに変換して転送
  → Muse のメールアドレス（Muse Mail）に届く
  → Muse が文脈を読んで返信を作成
  → GAS の送信窓口（WebアプリのURLへPOST）経由で LINE に push 送信
  → グループに返信が届く
```

- 画像・動画・音声・ファイルは、GASがLINEのサーバーから取得してメールに添付して転送します。
- スタンプは種類（packageId / stickerId）を本文に書いて転送します。位置情報は住所と緯度経度を本文に書いて転送します。
- LINEの「リアクション」（メッセージに付ける小さい絵文字）は Webhook の対象外なので、この仕組みでは届きません。

## 前提条件（各自で用意するもの）

| 必要なもの | 備考 |
|---|---|
| LINE公式アカウント | 無料のコミュニケーションプランで可。Messaging API を使います |
| Googleアカウント | GAS（Google Apps Script）を置くために使います |
| Muse（Muse Mail が使えること） | 転送先になる自分のMuseのメールアドレスが必要です |
| 送信シークレット | GASへの送信リクエストを認証するための合言葉。自分で決めます（後述） |

このキットは「丸ごとコピーして終わり」ではなく、各自が自分のアカウントで作るための雛形です。
トークン・シークレット・メールアドレス・GASのURLは人ごとにすべて別物になります。

## ファイル構成

| ファイル | 内容 |
|---|---|
| `docs/00_gas_start.md` | GASを始める手順書（入門編。GASが初めての人はまずこれ） |
| `docs/01_line_setup.md` | LINE側の設定手順書（公式アカウント作成〜Messaging API〜Webhook登録） |
| `docs/02_gas_setup.md` | GASの設定書（プロジェクト作成〜コード配置〜デプロイ〜認可） |
| `gas/code.gs` | GASのソースコード雛形（書き換える場所は3か所だけ） |
| `docs/03_muse_instructions.md` | Muse側の設定書＋自分のMuseへコピペで渡す指示文 |
| `muse/send_line.py` | Muse側の送信ヘルパー（雛形） |
| `docs/04_checklist.md` | 動作確認チェックリスト（1対1 → グループの順に確認） |
| `docs/05_notes.md` | 注意点と運用ルール（重複送信の防止など、実運用で踏んだ落とし穴） |

## 構築の順番

1. `docs/01_line_setup.md` の「アカウント作成〜トークン発行」まで進める
2. GASが初めての人は `docs/00_gas_start.md` を読んでから、`docs/02_gas_setup.md` の通り GAS を作り、`gas/code.gs` を貼ってデプロイする
3. `docs/01_line_setup.md` に戻り、Webhook URL に GAS の URL を登録する
4. `docs/03_muse_instructions.md` の指示文を自分の Muse に渡し、Muse側を設定する
5. `docs/04_checklist.md` で動作確認する
6. 運用を始める前に `docs/05_notes.md` を必ず読む

## 費用

- LINE公式アカウント：無料プランで開始できます。ただし無料プランの push メッセージ送信は月200通までです（活発なグループでは上限に当たることがあります）。
- GAS：無料です。
- Muse：各自の契約によります。
