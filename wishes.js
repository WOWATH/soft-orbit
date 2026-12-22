import { noteTag, standalone } from './standalone.mjs';

const sample = {
  name: '',
  body: '雪花落进拿铁里，窗外的灯一盏盏亮了。听见第一声铃响，我就想把这棵树送给你。\n愿你晚归时有灯等，天冷时有热茶，遇见好事时，总有人陪你一起笑。\n新的一年，愿你慢慢走，也常常如愿。',
  sender: '一直惦记你的人'
};

const byId = id => document.getElementById(id);
const packet = JSON.parse(byId('gift-note')?.textContent || 'null');
const site = 'https://wowath.github.io/soft-orbit/';
// Keep the letter in the URL fragment so it isn't uploaded to the host.
// The encoding makes it safe to paste into a URL. Anyone with the link can read it.
function invitation(note) {
  const bytes = new TextEncoder().encode(JSON.stringify([note.name, note.body, note.sender]));
  const data = btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  return site + '#v1.' + data;
}
const shared = location.hash.startsWith('#v1.');
let brokenLink = shared;
const cacheKey = 'evergreen.note.v1.' + (shared ? location.hash : packet?.id || location.pathname);
const field = (text, max) => typeof text === 'string' ? text.trim().slice(0, max) : '';
function clean(note) {
  return { name:field(note.name, 18), body:field(note.body, 600), sender:field(note.sender, 24) };
}
function initialNote() {
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey));
    if (saved && field(saved.body,600)) {
      brokenLink = false;
      return clean(saved);
    }
  } catch { /* The note still works with browser storage disabled. */ }
  if (shared && location.hash.length <= 6200) {
    try {
      const encoded = location.hash.slice(4).replaceAll('-','+').replaceAll('_','/');
      const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
      const data = JSON.parse(new TextDecoder().decode(bytes));
      if (Array.isArray(data) && data.length === 3 && data.every(t => typeof t === 'string') && data[1].trim()) {
        brokenLink = false;
        return clean({ name:data[0], body:data[1], sender:data[2] });
      }
    } catch { /* A truncated link should not prevent the scene from starting. */ }
  }
  return packet ? clean(packet) : sample;
}
let saved = initialNote();
window.addEventListener('hashchange', () => {
  if (shared || location.hash.startsWith('#v1.')) location.reload();
});

const paper = `
  <span class="paper-face">
    <span class="english" lang="en">Merry Christmas</span>
    <span class="chinese"></span>
    <span class="prose"></span>
    <span class="signature"></span>
  </span>
`;

function typeset(sheet, note) {
  if (!sheet.querySelector('.paper-face')) sheet.insertAdjacentHTML('afterbegin', paper);
  const title = sheet.querySelector('.chinese');
  const body = sheet.querySelector('.prose');
  const signature = sheet.querySelector('.signature');
  title.textContent = '祝' + (note.name || '你') + '圣诞快乐';
  title.classList.toggle('long', note.name.length > 7);
  body.textContent = note.body;
  signature.textContent = note.sender ? '—— ' + note.sender : '';
  if (sheet.closest('#letter')) {
    sheet.classList.toggle('dense', note.body.length > 100 || note.body.split('\n').length > 3);
  }
}

export function mountWishes({ syncPause, notify }) {
  if (brokenLink) notify('链接不完整，暂时显示示例祝福');
  const write = byId('write-dialog'), read = byId('read-dialog');
  const form = byId('write-form'), status = byId('write-status');
  const name = byId('recipient'), body = byId('wish-body'), sender = byId('sender');
  const preview = byId('wish-preview'), reader = byId('wish-reader');
  const compact = byId('letter').querySelector('.greeting');
  const download = byId('export-button');
  const values = () => clean({ name:name.value, body:body.value, sender:sender.value });
  const address = byId('share-address');
  const tip = '收到链接的人都能读到这封信。';

  function refresh() {
    typeset(compact, saved);
    typeset(reader, saved);
  }
  refresh();
  const copy = compact.querySelector('.prose');
  const clip = () => compact.classList.toggle('truncated', copy.scrollHeight > copy.clientHeight + 1);
  new ResizeObserver(clip).observe(copy);
  for (const dialog of [write,read]) {
    dialog.querySelector('.close-note').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', syncPause);
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  }
  function open(dialog) {
    dialog.showModal();
    dialog.scrollTop = 0;
    syncPause();
  }
  function updatePreview() {
    address.hidden = true;
    address.value = '';
    body.setCustomValidity(body.value.trim() ? '' : '请写下一句祝福。');
    byId('wish-count').textContent = body.value.length + ' / 600';
    typeset(preview, values());
    status.textContent = tip;
  }
  byId('write-button').addEventListener('click', () => {
    name.value = saved.name;
    body.value = saved.body;
    sender.value = saved.sender;
    updatePreview();
    open(write);
    preview.parentElement.scrollTop = 0;
  });
  form.addEventListener('input', updatePreview);
  function commit(note) {
    saved = note;
    refresh();
    clip();
    try {
      localStorage.setItem(cacheKey, JSON.stringify(note));
      return true;
    } catch { return false; }
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const persisted = commit(values());
    write.close();
    notify(persisted ? '心意已存入本机' : '无法保存到本机，请下载赠送版');
  });
  const readLetter = () => open(read);
  byId('read-button').addEventListener('click', readLetter);
  byId('share-button').addEventListener('click', async () => {
    if (!form.reportValidity()) return;
    const note = values();
    const url = invitation(note);
    commit(note);
    try {
      await navigator.clipboard.writeText(url);
      address.hidden = true;
      status.textContent = url.length > 2000 ? '链接已复制，较长的链接可能被截断。' : '专属链接已复制';
    } catch {
      address.value = url;
      address.hidden = false;
      address.focus();
      address.select();
      status.textContent = '请复制下方的完整链接';
    }
  });
  download.addEventListener('click', async () => {
    if (!form.reportValidity() || download.disabled) return;
    const note = values();
    download.disabled = true;
    status.textContent = '正在把星光装进信封…';
    try {
      const payload = { ...note, id: Date.now().toString(36) + Math.random().toString(36).slice(2,9) };
      const program = byId('offline-app');
      let page;
      if (program) {
        page = standalone(payload, program.textContent);
      } else {
        const response = await fetch('./evergreen.html', { cache: 'no-cache' });
        if (!response.ok) throw Error('Missing package');
        const template = await response.text();
        if (!template.includes(noteTag(null))) throw Error('Missing letter template');
        page = template.replace(noteTag(null), () => noteTag(payload));
      }
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob([page], { type: 'text/html;charset=UTF-8' }));
      link.href = url;
      link.download = '圣诞来信' + (note.name ? ' · 致' + note.name.replace(/[\\/:*?"<>|\u0000-\u001F]/g, '') : '') + '.html';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      commit(note);
      status.textContent = '赠送版已生成，双击即可打开';
    } catch {
      status.textContent = '暂时无法打包，请稍后重试';
    } finally { download.disabled = false; }
  });
  return { readLetter };
}
