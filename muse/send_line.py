#!/usr/bin/env python3
"""LINE公式アカウントへ Muse の返信を送る送信ヘルパー（雛形）。

使い方: python3 send_line.py <to> <text> [mentionUserId]
  to: 返信先ID（グループID / ルームID / ユーザーID）。転送メールに記載されているものを使う。
  mentionUserId: 任意。メンションしたい相手のユーザーID（転送メールの「送信者ID」）。
    指定し、かつ本文に {mention} と書いた場所が、その相手へのメンションになる。
    「@名前」と文字列で書いてもメンションにはならない。

仕組み: GAS の Web アプリ URL へ POST {action:'send', secret, to, text} する。
GAS は 302 リダイレクトで結果JSONのURLを返すので、それを GET して結果を読む。

書き換える場所は2か所だけ:
  EXEC_URL: 自分の GAS の Web アプリ URL（.../exec）
  SECRET  : GAS のコードに設定した MUSE_SEND_SECRET と同じ文字列

絶対のルール:
  応答が読み取れなくても、絶対に再送しないこと。
  302 が返った時点で GAS 側の送信は実行されているため、
  成否不明のまま再送すると同じメッセージが重複して届く。
"""
import sys, json, urllib.request, urllib.error

EXEC_URL = 'YOUR_GAS_EXEC_URL'
SECRET = 'YOUR_SEND_SECRET'

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def send(to: str, text: str, mention_user_id: str = '') -> dict:
    payload = {'action': 'send', 'secret': SECRET, 'to': to, 'text': text}
    if mention_user_id:
        payload['mentionUserId'] = mention_user_id
    data = json.dumps(payload).encode()
    opener = urllib.request.build_opener(NoRedirect)
    req = urllib.request.Request(EXEC_URL, data=data, headers={'Content-Type': 'application/json'}, method='POST')
    try:
        r = opener.open(req)
        return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        loc = e.headers.get('Location')
        if not loc:
            raise
        return json.loads(urllib.request.urlopen(loc).read().decode())

if __name__ == '__main__':
    print(send(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else ''))
