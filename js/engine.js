(() => {
'use strict';
const LEVELS = [
  {id:1, name:'Level 1: Tamaris', file:'data/level1.json', blurb:'Foundation. A fictional crisis that teaches the mechanics.'},
  {id:2, name:'Level 2: The Exodus Files', file:'data/level2.json', blurb:'Intermediate. The Rohingya crisis.'},
  {id:3, name:'Level 3: The Aggression Files', file:'data/level3.json', blurb:'Advanced. Russia and Ukraine.'},
  {id:4, name:'Level 4: The Evidence Files', file:'data/level4.json', blurb:'Expert. Uyghurs and Xinjiang.'}
];
const KEY = 'bedrock-v1';
const $ = s => document.querySelector(s);
const app = $('#app');
const teacher = new URLSearchParams(location.search).has('teacher');
let store = read(), G = null, S = null;

function read(){ try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o === 'object') { o.done = o.done || []; return o; } } catch(e){} return {done:[]}; }
function write(){ try { localStorage.setItem(KEY, JSON.stringify(store)); } catch(e){} }
function el(tag, cls, html){ const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
const clamp = v => Math.max(0, Math.min(100, v));
function show(node){ app.classList.remove('in'); app.replaceChildren(node); void app.offsetWidth; app.classList.add('in'); window.scrollTo(0,0); app.focus({preventScroll:true}); }

function test(c){
  if (!c) return true;
  const f = S.flags;
  if (c.all && !c.all.every(x => f.includes(x))) return false;
  if (c.any && !c.any.some(x => f.includes(x))) return false;
  if (c.none && c.none.some(x => f.includes(x))) return false;
  if (c.count && c.count.of.filter(x => f.includes(x)).length < c.count.min) return false;
  for (const k in (c.ind || {})) for (const r of [].concat(c.ind[k])) {
    const m = /^(>=|<=|>|<)(\d+)$/.exec(r); if (!m) continue;
    const v = S.ind[k], n = +m[2];
    if (m[1]==='>=' && !(v>=n)) return false; if (m[1]==='<=' && !(v<=n)) return false;
    if (m[1]==='>' && !(v>n)) return false; if (m[1]==='<' && !(v<n)) return false;
  }
  return true;
}

function menu(){
  hud(false); $('#barFill').style.width = '0';
  const n = el('div');
  n.append(el('h1', '', 'Bedrock'), el('p', '', 'A political simulation for IB Global Politics: Human Rights and Justice. Choose a role, make decisions, and see what they cost.'));
  if (store.run && store.run.state) {
    const b = el('button', 'go', 'Continue your saved run'); b.onclick = resume; n.append(b);
  }
  LEVELS.forEach(l => {
    const open = teacher || l.id === 1 || store.done.includes(l.id - 1);
    const row = el('div', 'opt lvl');
    row.append(el('span', '', '<b>' + l.name + '</b><small>' + l.blurb + '</small>'));
    if (open) { const b = el('button', 'go', store.done.includes(l.id) ? 'Replay' : 'Play'); b.style.margin = 0; b.onclick = () => start(l); row.append(b);
      if (Object.values(store.runs || {}).some(r => r.level === l.id)) { const c = el('button', 'go alt', 'Parallel Lives'); c.style.margin = '0 0 0 .5rem'; c.onclick = () => parallel(l.id); row.append(c); } }
    else row.append(el('span', 'lock', 'Finish any ending of the previous level to unlock'));
    n.append(row);
  });
  if (teacher) { const a = el('a', '', 'Open the class code decoder'); a.href = 'teacher.html'; a.style.color = 'var(--amber)'; n.append(el('p', '', '')); n.lastChild.append(a); }
  show(n);
}

async function start(l){
  try { const r = await fetch(l.file); if (!r.ok) throw 0; G = await r.json(); }
  catch(e){ const n = el('div'); n.append(el('h2', '', l.name), el('div', 'note alert', 'This level has not been added yet, or the page is not being served over http. See the README.')); const b = el('button', 'go alt', 'Back to levels'); b.onclick = menu; n.append(b); show(n); return; }
  G.levelId = l.id;
  const n = el('div');
  n.append(el('h1', '', G.title), el('div', 'cable', G.intro), el('h2', '', 'Choose your role'));
  const box = el('div', 'roles');
  G.roles.forEach(r => { const b = el('button', 'opt', '<b>' + r.name + '</b><br>' + r.desc + '<small>Scored on: ' + r.goals.map(k => name(k)).join(' and ') + '</small>'); b.onclick = () => begin(r.id); box.append(b); });
  n.append(box); show(n);
}
const name = k => (G.indicators.find(i => i.k === k) || {}).n || k;

function begin(role){
  S = {level:G.levelId, role, i:0, pc:G.pc || 3, flags:[], log:[], picks:{}, ind:{}};
  G.indicators.forEach(i => S.ind[i.k] = 50);
  persist(); render();
}
function resume(){
  const l = LEVELS.find(x => x.id === store.run.level);
  fetch(l.file).then(r => r.json()).then(d => { G = d; G.levelId = l.id; S = store.run.state; S.picks = S.picks || {}; render(); }).catch(menu);
}
function persist(){ store.run = {level:S.level, state:S}; write(); }

function hud(on = true){
  const h = $('#hud'); h.replaceChildren(); if (!on || !S) return;
  G.indicators.forEach(i => { if (i.hidden) return; const v = S.ind[i.k]; h.append(el('div', 'm' + (v <= 25 ? ' lo' : v >= 80 ? ' hi' : ''), i.n + ' <b>' + v + '</b><i><u style="width:' + v + '%"></u></i>')); });
  h.append(el('div', 'm pc', 'Political Capital <b>' + S.pc + '</b>'));
}
function logUI(){ const ol = $('#logList'); ol.replaceChildren(); S && S.log.forEach(x => ol.append(el('li', '', '<b>' + x.s + '</b><br>' + x.c))); }

function render(){
  const s = G.scenes[S.i]; hud(); logUI();
  $('#barFill').style.width = Math.round(S.i / (G.scenes.length - 1) * 100) + '%';
  const n = el('div');
  n.append(el('span', 'tag', s.tag || 'Fictional'), el('h2', '', s.title));
  const body = (s.byRole && s.byRole[S.role]) || s.text;
  n.append(el('div', 'cable', body));
  if (s.view && s.view[S.role]) n.append(el('div', 'note', '<b>Your view.</b> ' + s.view[S.role]));
  if (s.lab) { lab(s, n); show(n); return; }
  if (s.verify) {
    if (S.flags.includes('v_' + s.id)) n.append(el('div', 'note', '<b>Verified.</b> ' + s.verify));
    else { const v = el('button', 'go alt', 'Verify the sources (costs 1 Political Capital)'); v.disabled = S.pc < 1; v.onclick = () => { S.pc--; S.flags.push('v_' + s.id); persist(); render(); }; n.append(v); }
  }
  if (s.choices) {
    s.choices.forEach((c, k) => {
      const cost = c.cost || 0, b = el('button', 'opt', ((c.byRole && c.byRole[S.role]) || c.text) + (cost ? '<small>Costs ' + cost + ' Political Capital</small>' : ''));
      b.disabled = cost > S.pc; b.onclick = () => choose(s, c); n.append(b);
    });
  } else n.append(next(s));
  show(n);
}
function lab(s, n){
  const L = s.lab, opts = L.options || ['Documented','Credible','Contested','Disputed'], sel = [];
  if (L.intro) n.append(el('div', 'note', L.intro));
  L.claims.forEach((c, k) => {
    const row = el('div', 'opt'); row.append(el('div', '', c.t));
    const sl = el('select'); sl.setAttribute('aria-label', 'Label for claim ' + (k + 1));
    sl.append(new Option('Choose a label', '')); opts.forEach(o => sl.append(new Option(o, o)));
    row.append(sl); sel.push(sl); n.append(row);
  });
  const go = el('button', 'go', 'Submit my labels');
  go.onclick = () => {
    if (sel.some(x => !x.value)) { alert('Label every claim first.'); return; }
    let ok = 0; const fb = el('div'); 
    L.claims.forEach((c, k) => { const r = sel[k].value === c.a; if (r) ok++; fb.append(el('div', 'note' + (r ? '' : ' alert'), (r ? 'Matches. ' : 'Not quite. ') + '<b>' + c.a + '.</b> ' + c.why)); });
    S.picks[S.i] = ok;
    const tier = L.tiers.find(x => ok >= x.min);
    for (const k in tier.effects) S.ind[k] = clamp(S.ind[k] + tier.effects[k]);
    S.log.push({s:s.title, c:ok + ' of ' + L.claims.length + ' labelled correctly'}); persist();
    const m = el('div'); m.append(el('span', 'tag', s.tag), el('h2', '', s.title), el('div', 'cable', 'You labelled ' + ok + ' of ' + L.claims.length + ' correctly. ' + (tier.text || '')), fb, next(s));
    hud(); logUI(); show(m);
  };
  n.append(go);
}
function next(s){
  const b = el('button', 'go', S.i >= G.scenes.length - 1 ? 'See the outcome' : 'Continue');
  b.onclick = () => { do { S.i++; } while (G.scenes[S.i] && ((G.scenes[S.i].cond && !test(G.scenes[S.i].cond)) || (G.scenes[S.i].roles && !G.scenes[S.i].roles.includes(S.role)))); if (S.i >= G.scenes.length) ending(); else { persist(); render(); } };
  return b;
}
function choose(s, c){
  const note = [];
  S.picks[S.i] = s.choices.indexOf(c);
  S.pc -= c.cost || 0;
  const role = G.roles.find(r => r.id === S.role), fx = (c.roleEffects && c.roleEffects[S.role]) || c.effects || {};
  for (const k in fx) {
    const d = Math.sign(fx[k]) * Math.round(Math.abs(fx[k]) * (role.goals.includes(k) ? 1.5 : 1));
    S.ind[k] = clamp(S.ind[k] + d);
    if (!(G.indicators.find(i => i.k === k) || {}).hidden) note.push(name(k) + ' ' + (d > 0 ? '+' : '') + d);
  }
  (c.flags || []).forEach(f => S.flags.includes(f) || S.flags.push(f));
  S.log.push({s:s.title, c:((c.byRole && c.byRole[S.role]) || c.text).replace(/<[^>]+>/g, '')});
  const alerts = collapse();
  hud(); logUI(); persist();
  const n = el('div');
  n.append(el('span', 'tag', s.tag || 'Fictional'), el('h2', '', s.title), el('div', 'cable', (c.resultByRole && c.resultByRole[S.role]) || c.result || 'Your decision is recorded.'));
  n.append(el('div', 'note', 'Immediate effects: ' + (note.join(', ') || 'none') + '.'));
  alerts.forEach(a => n.append(el('div', 'note alert', a)));
  if (s.mirror) n.append(el('div', 'note', '<b>Real-world mirror.</b> ' + s.mirror));
  n.append(next(s)); show(n);
}
function collapse(){
  const out = [];
  (G.collapse || []).forEach(x => { if (!S.flags.includes('c_' + x.id) && test({ind:x.ind, count:x.count})) { S.flags.push('c_' + x.id); for (const k in x.effects) S.ind[k] = clamp(S.ind[k] + x.effects[k]); out.push('<b>' + x.title + '.</b> ' + x.text); } });
  return out;
}

async function parallel(id){
  const l = LEVELS.find(x => x.id === id); let d;
  try { const r = await fetch(l.file); if (!r.ok) throw 0; d = await r.json(); } catch(e){ menu(); return; }
  const runs = Object.values(store.runs || {}).filter(r => r.level === id), rn = x => d.roles.find(r => r.id === x).name, n = el('div');
  n.append(el('span', 'tag', 'Parallel Lives'), el('h1', '', d.title), el('p', '', 'The same crisis from different positions. Compare what each role chose, what each could do, and where each ended.'));
  if (runs.length < 2) n.append(el('div', 'note', 'You have played ' + runs.length + ' role in this level. Play it again as a different role to compare your runs side by side.'));
  if (runs.length) {
    let t = '<table><tr><th>Decision</th>' + runs.map(r => '<th>' + rn(r.role) + '</th>').join('') + '</tr>';
    d.scenes.forEach((s, i) => { if (!s.choices && !s.lab) return;
      t += '<tr><td>' + s.title + '</td>' + runs.map(r => { const p = r.picks[i]; if (p === undefined) return '<td>-</td>'; if (s.lab) return '<td>' + p + ' of ' + s.lab.claims.length + ' labelled correctly</td>'; const c = s.choices[p]; return '<td>' + ((c.byRole && c.byRole[r.role]) || c.text) + '</td>'; }).join('') + '</tr>'; });
    t += '<tr><td><b>Ending</b></td>' + runs.map(r => '<td>' + d.endings[r.ending].title + '</td>').join('') + '</tr>';
    t += '<tr><td><b>Outcome score</b></td>' + runs.map(r => '<td>' + outcome(d, d.roles.findIndex(x => x.id === r.role), d.indicators.map(i => r.ind[i.k])).total + ' out of 100</td>').join('') + '</tr>';
    t += '<tr><td><b>Final indicators</b></td>' + runs.map(r => '<td>' + d.indicators.filter(i => !i.hidden).map(i => i.k + ' ' + r.ind[i.k]).join(', ') + '</td>').join('') + '</tr></table>';
    n.append(el('div', '', t));
  }
  const others = d.roles.filter(r => !runs.some(x => x.role === r.id)), key = d.scenes.filter(s => s.view);
  if (others.length && key.length) { n.append(el('h2', '', 'How the other roles saw it')); key.forEach(s => n.append(el('div', 'note', '<b>' + s.title + '</b><br>' + others.map(r => '<b>' + r.name + ':</b> ' + (s.view[r.id] || '')).join('<br>')))); }
  n.append(el('h2', '', 'Questions'), el('ol', '', '<li>Where did the same event call for a different decision, depending on the role?</li><li>Which role had the most power over the outcome, and which had the least?</li><li>What would you change if you could play it again?</li>'));
  const a = el('button', 'go', 'Play as another role'), b = el('button', 'go alt', 'Back to levels');
  a.onclick = () => start(l); b.onclick = menu; n.append(a, b); S = null; hud(false); show(n);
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
function makeCode(e){
  const ch = G.scenes.map((s, i) => { const p = S.picks[i]; return p === undefined ? 'x' : (p < 10 ? String(p) : 'a'); }).join('');
  const ind = G.indicators.map(i => S.ind[i.k].toString(36).padStart(2, '0')).join('');
  const body = 'l' + G.levelId + 'r' + G.roles.findIndex(r => r.id === S.role) + 'e' + G.endings.indexOf(e) + '.' + ch + '.' + ind;
  let sum = 0; for (const c of body) sum = (sum * 31 + c.charCodeAt(0)) % 1296;
  return (body + '.' + sum.toString(36).padStart(2, '0')).toUpperCase();
}
function ending(){
  const e = G.endings.find(x => test(x.cond)); const role = G.roles.find(r => r.id === S.role);
  if (!store.done.includes(G.levelId)) store.done.push(G.levelId);
  store.runs = store.runs || {}; store.runs[G.levelId + '-' + S.role] = {level:G.levelId, role:S.role, picks:S.picks, ind:S.ind, ending:G.endings.indexOf(e)};
  delete store.run; write(); hud(); $('#barFill').style.width = '100%';
  const weak = G.indicators.filter(i => S.ind[i.k] <= 20).map(i => i.n);
  const n = el('div');
  n.append(el('span', 'tag', 'Ending'), el('h1', '', e.title), el('div', 'cable', e.text));
  n.append(el('div', 'note', '<b>Your role goals:</b> ' + role.goals.map(k => name(k) + ' ' + S.ind[k]).join(', ') + '.'));
  G.indicators.filter(i => i.hidden).forEach(i => n.append(el('div', 'note', '<b>' + i.n + ':</b> ' + S.ind[i.k] + ' out of 100. This meter was hidden during play so that you would not play to it.')));
  n.append(el('div', 'note' + (weak.length ? ' alert' : ''), '<b>Justice check:</b> ' + (weak.length ? 'Failed. These collapsed: ' + weak.join(', ') + '. No role wins by sacrificing everything else.' : 'Passed. No indicator collapsed.')));
  const sc = outcome(G, G.roles.findIndex(r => r.id === S.role), G.indicators.map(i => S.ind[i.k]));
  n.append(el('div', 'note', '<b>Outcome score: ' + sc.total + ' out of 100.</b> Your goals ' + sc.g + ', weakest meter ' + sc.weak + ', balance ' + sc.bal + (sc.h !== null ? ', evidence quality ' + sc.h : '') + '. The score shows how your choices fared in this model of the crisis. It does not say that a choice was morally right or wrong, so use it to start a discussion and not to end one.'));
  const code = makeCode(e), codeEl = el('code', '', code), cp = el('button', 'go alt', 'Copy code'), box = el('div', 'note');
  box.append(el('div', '', '<b>Class code.</b> Send this to your teacher. It records your role, your choices and your ending, and no name.'), codeEl, cp);
  cp.style.margin = '0';
  cp.onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => cp.textContent = 'Copied').catch(() => { const r = document.createRange(); r.selectNode(codeEl); const g = getSelection(); g.removeAllRanges(); g.addRange(r); cp.textContent = 'Now press copy on your device'; }); };
  n.append(box);
  n.append(el('p', '', '<a href="teacher.html" style="color:var(--amber)">Compare your run with classmates</a>: paste class codes to see decisions side by side and a ranking.'));
  if (G.mirrors) { let t = '<table><tr><th>Situation</th><th>Real-world mirror</th><th>Discuss</th></tr>'; G.mirrors.forEach(r => t += '<tr><td>' + r.join('</td><td>') + '</td></tr>'); n.append(el('h2', '', 'Real-world mirrors'), el('div', '', t + '</table>')); }
  if (G.prompts) n.append(el('h2', '', 'Discussion prompts'), el('ol', '', G.prompts.map(p => '<li>' + p + '</li>').join('')));
  n.append(el('div', 'note', 'Next: replay as a different role and compare what each side could and could not do.'));
  const lv = G.levelId, a = el('button', 'go', 'Play again as another role'), pl = el('button', 'go alt', 'Parallel Lives: compare your roles'), b = el('button', 'go alt', 'Back to levels');
  a.onclick = () => start(LEVELS.find(l => l.id === lv)); pl.onclick = () => parallel(lv); b.onclick = menu; n.append(a, pl, b); show(n); S = null;
}

$('#logBtn').onclick = () => { const l = $('#log'); l.hidden = !l.hidden; };
$('#homeBtn').onclick = () => { if (!S || confirm('Leave this run? Your progress is saved and you can continue it from the menu.')) { $('#log').hidden = true; menu(); } };
menu();
})();
