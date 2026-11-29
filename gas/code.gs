// ============================================================
// LINE -> Muse 連携コード（雛形）
//
// 書き換える場所は、この3つだけ:
//   TOKEN              : LINEのチャネルアクセストークン（長期）
//   MUSE_FORWARD_TO  : 自分のMuseのメールアドレス（転送先）
//   MUSE_SEND_SECRET : 送信窓口用の合言葉（自分で決めた文字列。
//                        Muse側の send_line.py にも同じ値を設定する）
// ============================================================
var TOKEN = 'YOUR_CHANNEL_ACCESS_TOKEN';
var MUSE_FORWARD_TO = 'YOUR_MUSE_MAIL_ADDRESS';
var MUSE_SEND_SECRET = 'YOUR_SEND_SECRET';

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return museJson_({ ok: false, error: 'bad json' });
  }

  // Muse からの送信リクエスト
  if (body && body.action === 'send') {
    if (body.secret !== MUSE_SEND_SECRET) {
      return museJson_({ ok: false, error: 'unauthorized' });
    }
    var lineStatus = musePush_(body.to, String(body.text || ''), body.mentionUserId || '');
    return museJson_({ ok: lineStatus === 200, lineStatus: lineStatus });
  }

  // LINE Webhook
  var events = (body && body.events) || [];
  for (var i = 0; i < events.length; i++) {
    try {
      museHandleEvent_(events[i]);
    } catch (err) {
      // 1件の失敗で全体を止めない
    }
  }
  return museJson_({ content: 'ok' });
}

function museHandleEvent_(event) {
  if (!event || event.type !== 'message' || !event.message) {
    return;
  }
  var source = event.source || {};
  var sourceType = source.type || 'user';
  var targetId = source.groupId || source.roomId || source.userId || '';
  var userId = source.userId || '';
  var name = museDisplayName_(source, userId);
  var when = new Date(event.timestamp || Date.now());
  var subject = '【LINE転送】' + sourceType + ' / ' + name;
  var msg = event.message;
  if (msg.type !== 'text') {
    museForwardNonText_(msg, source, sourceType, targetId, userId, name, when, subject);
    return;
  }
  var lines = [
    'LINE公式アカウントへの発言を転送します。',
    '種別: ' + sourceType,
    '返信先ID(to): ' + targetId,
    '送信者: ' + name,
    '送信者ID: ' + userId,
    '日時: ' + when.toString(),
    '----',
    event.message.text
  ];
  MailApp.sendEmail(MUSE_FORWARD_TO, subject, lines.join('\n'));
}

function museDisplayName_(source, userId) {
  if (!userId) return '(不明)';
  try {
    var url;
    if (source.type === 'group' && source.groupId) {
      url = 'https://api.line.me/v2/bot/group/' + source.groupId + '/member/' + userId;
    } else if (source.type === 'room' && source.roomId) {
      url = 'https://api.line.me/v2/bot/room/' + source.roomId + '/member/' + userId;
    } else {
      url = 'https://api.line.me/v2/bot/profile/' + userId;
    }
    var res = UrlFetchApp.fetch(url, {
      headers: { 'Authorization': 'Bearer ' + TOKEN },
      muteHttpExceptions: true
    });
    if (res.getResponseCode() === 200) {
      return JSON.parse(res.getContentText()).displayName || userId;
    }
  } catch (err) {}
  return userId;
}

function musePush_(to, text, mentionUserId) {
  if (!to || !text) return 400;
  var message;
  if (mentionUserId && text.indexOf('{mention}') !== -1) {
    message = {
      type: 'textV2',
      text: text.substring(0, 4500),
      substitution: {
        mention: {
          type: 'mention',
          mentionee: { type: 'user', userId: mentionUserId }
        }
      }
    };
  } else {
    message = { type: 'text', text: text.substring(0, 4500) };
  }
  var res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'Authorization': 'Bearer ' + TOKEN },
    payload: JSON.stringify({ to: to, messages: [message] }),
    muteHttpExceptions: true
  });
  return res.getResponseCode();
}

function museJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 初回の認可用：この関数をエディタから1回実行すると、転送先にテストメールが届く
function museAuthorize() {
  MailApp.sendEmail(MUSE_FORWARD_TO, '【LINE転送】認可テスト', 'MailAppの認可テストです。このメールが届けば転送経路は開通しています。');
}

// テキスト以外のメッセージ (画像・動画・音声・ファイル / スタンプ / 位置情報) の転送
function museForwardNonText_(msg, source, sourceType, targetId, userId, name, when, subject) {
  var headerLines = [
    'LINE公式アカウントへの発言を転送します。',
    '種別: ' + sourceType,
    '返信先ID(to): ' + targetId,
    '送信者: ' + name,
    '送信者ID: ' + userId,
    '日時: ' + when.toString(),
    ''
  ];
  if (msg.type === 'image' || msg.type === 'video' || msg.type === 'audio' || msg.type === 'file') {
    museForwardMedia_(msg, headerLines, subject);
    return;
  }
  if (msg.type === 'sticker') {
    museForwardSticker_(msg, headerLines, subject);
    return;
  }
  if (msg.type === 'location') {
    var lines = headerLines.concat([
      '[位置情報を受信しました]',
      'タイトル: ' + (msg.title || ''),
      '住所: ' + (msg.address || ''),
      '緯度: ' + msg.latitude,
      '経度: ' + msg.longitude
    ]);
    MailApp.sendEmail(MUSE_FORWARD_TO, subject, lines.join('\n'));
    return;
  }
}

// 画像・動画・音声・ファイル: コンテンツを取得して添付して転送する
function museForwardMedia_(msg, headerLines, subject) {
  var typeLabel = { image: '画像', video: '動画', audio: '音声', file: 'ファイル' }[msg.type] || 'ファイル';
  var lines = headerLines.concat(['[' + typeLabel + 'を受信しました]']);
  if (msg.fileName) {
    lines.push('ファイル名: ' + msg.fileName);
  }
  try {
    var res = UrlFetchApp.fetch('https://api-data.line.me/v2/bot/message/' + msg.id + '/content', {
      headers: { Authorization: 'Bearer ' + TOKEN },
      muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) {
      throw new Error('content fetch failed: ' + res.getResponseCode());
    }
    var blob = res.getBlob();
    blob.setName(msg.id + museExtensionFromContentType_(res.getHeaders()['Content-Type'] || blob.getContentType()));
    MailApp.sendEmail(MUSE_FORWARD_TO, subject, lines.join('\n'), { attachments: [blob] });
  } catch (err) {
    MailApp.sendEmail(MUSE_FORWARD_TO, subject, lines.concat(['', '[' + typeLabel + 'が送信されましたが取得に失敗しました]']).join('\n'));
  }
}

// スタンプ: packageId / stickerId を記載し、可能なら画像を添付する
function museForwardSticker_(msg, headerLines, subject) {
  var lines = headerLines.concat([
    '[スタンプを受信しました]',
    'packageId: ' + (msg.packageId || ''),
    'stickerId: ' + (msg.stickerId || '')
  ]);
  try {
    var res = UrlFetchApp.fetch('https://stickershop.line-scdn.net/stickershop/v1/sticker/' + msg.stickerId + '/android/sticker.png', { muteHttpExceptions: true });
    if (res.getResponseCode() === 200) {
      var blob = res.getBlob();
      blob.setName(msg.stickerId + '.png');
      MailApp.sendEmail(MUSE_FORWARD_TO, subject, lines.join('\n'), { attachments: [blob] });
      return;
    }
  } catch (err) {}
  MailApp.sendEmail(MUSE_FORWARD_TO, subject, lines.join('\n'));
}

// Content-Type から拡張子を決める
function museExtensionFromContentType_(contentType) {
  var type = String(contentType || '').toLowerCase().split(';')[0].trim();
  var map = {
    'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp',
    'video/mp4': '.mp4', 'video/quicktime': '.mov',
    'audio/mpeg': '.mp3', 'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a', 'audio/amr': '.amr',
    'application/pdf': '.pdf', 'application/zip': '.zip', 'text/plain': '.txt'
  };
  if (map[type]) return map[type];
  var parts = type.split('/');
  return (parts.length === 2 && parts[1]) ? '.' + parts[1] : '';
}
