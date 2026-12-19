// Only the immutable program and the current letter belong in a gift.
// Never serialize the live page (including the editor, camera or any extensions).
export function noteTag(note) {
  const text = JSON.stringify(note).replaceAll('<', '\\u003c');
  return '<script id="gift-note" type="application/json">' + text + '</script>';
}

export function standalone(note, program) {
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<title>Evergreen · 一封圣诞来信</title></head><body>' + noteTag(note) +
    '<script id="offline-app">' + program + '</script></body></html>';
}
