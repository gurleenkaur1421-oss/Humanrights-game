(() => {
'use strict';
const FILES = {1:'data/level1.json', 2:'data/level2.json', 3:'data/level3.json', 4:'data/level4.json'};
const cache = {}, $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let rows = [];
async function lvl(id){ if (!cache[id]) { try { const r = await fetch(FILES[id]); cache[id] = r.ok ? await r.json() : null; } catch(e){ cache[id] = null; } } return cache[id]; }
function parse(raw){
  const s = raw.trim().toLowerCase();
  const m = /^l(\d)r(\d+)e(\d+)\.([0-9ax]+)\.([0-9a-z]+)\.([0-9a-z]{2})$/.exec(s);
  if (!m) return {bad:'Not a valid code'};
  const body = s.slice(0, s.lastIndexOf('.')); let sum = 0;
  for (const c of body) sum = (sum * 31 + c.charCodeAt(0)) % 1296;
  if (sum.toString(36).padStart(2, '0') !== m[6]) return {bad:'Check characters do not match. The code was probably mistyped.'};
  return {level:+m[1], role:+m[2], ending:+m[3], ch:m[4], ind:m[5]};
}
function outcome(G, ri, vals){
  const ks = G.indicators.map(i => i.k), v = k => vals[ks.indexOf(k)];
  const vis = G.indicators.map((i, j) => i.hidden ? null : vals[j]).filter(x => x !== null);
  const hid = G.indicators.map((i, j) => i.hidden ? vals[j] : null).filter(x => x !== null);
  const goals = G.roles[ri].goals.filter(k => ks.includes(k)), g = goals.reduce((a, k) => a + v(k), 0) / goals.length;
  const weak = Math.min(...vis), bal = 100 - (Math.max(...vis) - Math.min(...vis));
  const w = hid.length ? {g:.4, w:.25, b:.15, h:.2} : {g:.5, w:.3, b:.2, h:0}, h = hid.length ? hid[0] : 0;
  return {total:Math.round(w.g * g + w.w * weak + w.b * bal + w.h * h), g:Math.round(g), weak, bal, h:hid.length ? h : null};
}
const comb = r => r.mark == null ? r.sc.total : Math.round(r.sc.total * 0.7 + r.mark * 3);
const brk = r => 'goals ' + r.sc.g + ', weakest ' + r.sc.weak + ', balance ' + r.sc.bal + (r.sc.h !== null ? ', evidence ' + r.sc.h : '');
function ranked(list){ const s = [...list].sort((a, b) => comb(b) - comb(a)); let prev = null, rk = 0; s.forEach((r, i) => { if (comb(r) !== prev) { rk = i + 1; prev = comb(r); } r.rank = rk; }); return s; }
async function decode(){
  const list = $('#codes').value.split(/[\s,;]+/).filter(Boolean); rows = [];
  for (const raw of list) {
    const p = parse(raw), r = {raw:raw.toUpperCase(), mark:null};
    if (p.bad) { r.bad = p.bad; rows.push(r); continue; }
    const G = FILES[p.level] && await lvl(p.level);
    if (!G) { r.bad = 'Level data not found'; rows.push(r); continue; }
    if (!G.roles[p.role] || !G.endings[p.ending] || p.ch.length !== G.scenes.length || p.ind.length !== G.indicators.length * 2) { r.bad = 'Code does not match this version of the game'; rows.push(r); continue; }
    Object.assign(r, p, {G, roleName:G.roles[p.role].name, endName:G.endings[p.ending].title});
    r.vals = G.indicators.map((i, k) => parseInt(p.ind.slice(2 * k, 2 * k + 2), 36));
    r.sc = outcome(G, p.role, r.vals); rows.push(r);
  }
  render();
}
function picked(r, s, i){ const k = r.ch[i]; if (s.lab) return k === 'x' ? '-' : parseInt(k, 36) + ' of ' + s.lab.claims.length + ' labelled correctly'; if (k === 'x' || !s.choices[+k]) return '-'; const c = s.choices[+k]; return (c.byRole && c.byRole[r.G.roles[r.role].id]) || c.text; }
function side(a, b){
  if (a.level !== b.level) return '<div class="note alert">Choose two runs from the same level.</div>';
  let h = '<table><tr><th>Decision</th><th>' + esc(a.roleName) + ' (run ' + (rows.indexOf(a) + 1) + ')</th><th>' + esc(b.roleName) + ' (run ' + (rows.indexOf(b) + 1) + ')</th></tr>';
  a.G.scenes.forEach((s, i) => { if (!s.choices && !s.lab) return; const x = picked(a, s, i), y = picked(b, s, i); h += '<tr' + (x !== y ? '' : '') + '><td>' + esc(s.title) + '</td><td>' + esc(x) + '</td><td>' + esc(y) + '</td></tr>'; });
  h += '<tr><td><b>Ending</b></td><td>' + esc(a.endName) + '</td><td>' + esc(b.endName) + '</td></tr>';
  h += '<tr><td><b>Outcome score</b></td><td>' + a.sc.total + ' (' + brk(a) + ')</td><td>' + b.sc.total + ' (' + brk(b) + ')</td></tr></table>';
  return h;
}
function board(list, title){
  let h = (title ? '<h3>' + esc(title) + '</h3>' : '') + '<table><tr><th>Rank</th><th>Run</th><th>Role</th><th>Ending</th><th>Outcome score</th><th>Teacher mark (0 to 10)</th><th>Combined</th></tr>';
  ranked(list).forEach(r => { h += '<tr><td><b>' + r.rank + '</b></td><td>' + (rows.indexOf(r) + 1) + '</td><td>' + esc(r.roleName) + '</td><td>' + esc(r.endName) + '</td><td>' + r.sc.total + '<br><small>' + brk(r) + '</small></td><td><input type="number" min="0" max="10" data-i="' + rows.indexOf(r) + '" value="' + (r.mark == null ? '' : r.mark) + '" style="width:4.5rem"></td><td><b>' + comb(r) + '</b></td></tr>'; });
  return h + '</table>';
}
function render(){
  const out = $('#out'), good = rows.filter(r => !r.bad), byRole = $('#byrole').checked;
  if (!rows.length) { out.innerHTML = ''; $('#csv').hidden = true; return; }
  $('#csv').hidden = !good.length;
  let h = '<h2>' + good.length + ' valid of ' + rows.length + '</h2>';
  rows.filter(r => r.bad).forEach(r => h += '<div class="note alert">' + esc(r.raw) + ': ' + esc(r.bad) + '</div>');
  const levels = [...new Set(good.map(r => r.level))].sort();
  levels.forEach(L => {
    const rs = good.filter(r => r.level === L), G = rs[0].G;
    h += '<h2>Level ' + L + ': ' + esc(G.title) + ' (' + rs.length + ' runs)</h2>';
    if (byRole) [...new Set(rs.map(r => r.roleName))].forEach(n => h += board(rs.filter(r => r.roleName === n), n)); else h += board(rs);
    h += '<button class="go alt apply" type="button">Apply teacher marks and re-rank</button>';
    const top = new Set(ranked(rs).slice(0, Math.max(1, Math.ceil(rs.length / 4))));
    const cnt = f => rs.reduce((a, r) => (a[f(r)] = (a[f(r)] || 0) + 1, a), {}), list = o => Object.entries(o).map(([k, v]) => esc(k) + ': ' + v).join('<br>');
    h += '<table><tr><th>Roles played</th><th>Endings reached</th></tr><tr><td>' + list(cnt(r => r.roleName)) + '</td><td>' + list(cnt(r => r.endName)) + '</td></tr></table><h3>Decisions: how many chose each option (and how many of the top-scoring quarter)</h3>';
    G.scenes.forEach((s, i) => {
      if (s.lab) { const sc = rs.map(r => r.ch[i]).filter(c => c !== 'x').map(c => parseInt(c, 36)); if (sc.length) h += '<div class="note"><b>' + esc(s.title) + '</b> (claim-sorting lab): average ' + (sc.reduce((a, b) => a + b, 0) / sc.length).toFixed(1) + ' of ' + s.lab.claims.length + ' correct.</div>'; return; }
      if (!s.choices) return;
      h += '<div class="note"><b>' + esc(s.title) + '</b><br>' + s.choices.map((c, k) => { const n = rs.filter(r => r.ch[i] === String(k)).length, t = rs.filter(r => r.ch[i] === String(k) && top.has(r)).length; return esc(c.text) + ': <b>' + n + '</b> (top: ' + t + ')'; }).join('<br>') + '</div>';
    });
  });
  if (good.length > 1) {
    const opt = good.map(r => '<option value="' + rows.indexOf(r) + '">Run ' + (rows.indexOf(r) + 1) + ': ' + esc(r.roleName) + ' (Level ' + r.level + ')</option>').join('');
    h += '<h2>Compare two runs</h2><p><select id="ca" aria-label="First run">' + opt + '</select> <select id="cb" aria-label="Second run">' + opt + '</select> <button id="cmp" class="go" type="button" style="margin:0">Compare</button></p><div id="cres"></div>';
  }
  out.innerHTML = h;
  if (good.length > 1) $('#cb').selectedIndex = 1;
  out.querySelectorAll('.apply').forEach(b => b.onclick = () => { out.querySelectorAll('input[data-i]').forEach(x => { rows[+x.dataset.i].mark = x.value === '' ? null : Math.max(0, Math.min(10, +x.value)); }); render(); });
  const c = $('#cmp'); if (c) c.onclick = () => { $('#cres').innerHTML = side(rows[+$('#ca').value], rows[+$('#cb').value]); };
}
function csv(){
  const good = rows.filter(r => !r.bad); const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  const lines = [['code','level','role','ending','outcome score','teacher mark','combined','indicators'].map(q).join(',')];
  good.forEach(r => lines.push([r.raw, r.level, r.roleName, r.endName, r.sc.total, r.mark == null ? '' : r.mark, comb(r), r.G.indicators.map((x, k) => x.k + ' ' + r.vals[k]).join('; ')].map(q).join(',')));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], {type:'text/csv'})); a.download = 'bedrock-class-codes.csv'; a.click();
}
$('#go').onclick = decode; $('#csv').onclick = csv; $('#byrole').onchange = render;
})();
