import { noteTag, standalone } from './standalone.mjs';

const sample = {
  name: '',
  body: '雪花落进拿铁里，窗外的灯一盏盏亮了。听见第一声铃响，我就想把这棵树送给你。\n愿你晚归时有灯等，天冷时有热茶，遇见好事时，总有人陪你一起笑。\n新的一年，愿你慢慢走，也常常如愿。',
  sender: '一直惦记你的人'
};

const byId = id => document.getElementById(id);
const packet = JSON.parse(byId('gift-note')?.textContent || 'null');
const cacheKey = 'evergreen.note.v1.' + (packet?.id || location.pathname);
const field = (text, max) => typeof text === 'string' ? text.trim().slice(0, max) : '';
function clean(note) {
  return { name:field(note.name, 18), body:field(note.body, 600), sender:field(note.sender, 24) };
}
function initialNote() {
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey));
    if (saved && field(saved.body,600)) return clean(saved);
  } catch { /* A local file can still be read and exported with storage disabled. */ }
  return packet ? clean(packet) : sample;
}
let saved = initialNote();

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
  const write = byId('write-dialog'), read = byId('read-dialog');
  const form = byId('write-form'), status = byId('write-status');
  const name = byId('recipient'), body = byId('wish-body'), sender = byId('sender');
  const preview = byId('wish-preview'), reader = byId('wish-reader');
  const compact = byId('letter').querySelector('.greeting');
  const download = byId('export-button');
  const values = () => clean({ name:name.value, body:body.value, sender:sender.value });
  const tip = '保存到当前浏览器，或下载含音乐和这封信的完整网页送给朋友。';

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
    notify(persisted ? '祝福已保存在本机，拆信时就能看到。' : '浏览器未允许保存，当前页面已更新。请下载赠送版留存。');
  });
  const readLetter = () => open(read);
  byId('read-button').addEventListener('click', readLetter);
  download.addEventListener('click', async () => {
    if (!form.reportValidity() || download.disabled) return;
    const note = values();
    download.disabled = true;
    status.textContent = '正在把音乐、星光和信纸装进一个网页…';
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
      status.textContent = '已生成赠送版。把下载的 HTML 文件发给对方，在电脑上双击即可打开。';
    } catch {
      status.textContent = '暂时无法打包，请检查网页资源是否完整，或在离线版里重试。';
    } finally { download.disabled = false; }
  });
  return { readLetter };
}
