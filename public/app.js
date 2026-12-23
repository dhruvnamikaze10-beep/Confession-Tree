{
const $ = (s, root = document) => root.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k !== null && k !== undefined));
  return node;
};
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const colorOf = (key) => pick(COLORS, key).name.toLowerCase();
const shapeOf = (key) => (Object.hasOwn(SHAPES, key) ? SHAPES[key] : 'Ball').toLowerCase();

// ---------- browser storage (falls back to memory when it is blocked) ----------
const memory = {};
let storageWorks = true;
const disk = {
  read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? memory[key] ?? fallback; } catch { return memory[key] ?? fallback; }
  },
  write(key, value) {
    memory[key] = value;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { storageWorks = false; }
  },
};
const MINE = 'confession-tree:mine';       // [{ id, key, name, color, topper, trim }]
const SAMPLE = 'confession-tree:preview';  // trees made in preview mode
const mine = () => disk.read(MINE, []);
const keyFor = (id) => mine().find((t) => t.id === id)?.key;
const remember = (tree) => disk.write(MINE, [tree, ...mine().filter((t) => t.id !== tree.id)]);
const forget = (id) => disk.write(MINE, mine().filter((t) => t.id !== id));

// ---------- where trees are saved ----------
async function call(method, path, { key, body } = {}) {
  let res;
  if (navigator.onLine === false) throw new Error("You're offline. Connect to the internet and try again.");
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(key && { 'x-tree-key': key }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout?.(15000),
    });
  } catch {
    throw new Error("Couldn't reach the site. Check your internet connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw Object.assign(new Error(data?.error || 'Something went wrong. Try again in a moment.'), { status: res.status });
  return data;
}

const server = {
  create: (tree) => call('POST', 'trees', { body: tree }),
  get: (id, key) => call('GET', `trees?id=${id}`, { key }),
  pause: (id, key, paused) => call('PATCH', `trees?id=${id}`, { key, body: { paused } }),
  remove: (id, key) => call('DELETE', `trees?id=${id}`, { key }),
  confess: (id, confession) => call('POST', `confessions?tree=${id}`, { body: confession }),
  takeDown: (id, key, cid) => call('DELETE', `confessions?tree=${id}&id=${cid}`, { key }),
};

// The same answers as the server, kept in this browser. Used for the preview and for the example tree.
function localStore(load, save) {
  const code = (n) => Array.from({ length: n }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
  const change = (id, fn) => {
    const all = load();
    if (!Object.hasOwn(all, id)) throw Object.assign(new Error('That tree could not be found.'), { status: 404 });
    const out = fn(all[id], all);
    save(all);
    return out;
  };
  return {
    async create(tree) {
      const id = code(8), key = code(16);
      save({ ...load(), [id]: { ...tree, key, paused: false, confessions: [] } });
      return { id, key };
    },
    async get(id, given) {
      return change(id, ({ key, confessions, ...tree }) => {
        const owner = Boolean(key) && key === given;
        const canRead = owner || tree.readers === 'everyone';
        return { tree: { id, ...tree }, owner, confessions: confessions.map((c) => (canRead ? { ...c } : { id: c.id, shape: c.shape, color: c.color })) };
      });
    },
    async pause(id, key, paused) { return change(id, (t) => { t.paused = paused; return { paused }; }); },
    async remove(id) { return change(id, (t, all) => { delete all[id]; return {}; }); },
    async confess(id, c) { return change(id, (t) => { const cid = code(10); t.confessions.push({ id: cid, ...c, at: Date.now() }); return { id: cid }; }); },
    async takeDown(id, key, cid) { return change(id, (t) => { t.confessions = t.confessions.filter((c) => c.id !== cid); return {}; }); },
  };
}

let exampleData = {
  example: {
    name: 'Mika', note: 'Example tree. Nothing you hang here is saved.', color: 'pine', topper: 'parol', trim: 'lights', readers: 'everyone', paused: false,
    confessions: [
      ['I was the one who ate your leftover pizza. Twice.', 'Bea', 'gift', 'red'],
      ["I've liked you since our first group project. That's why I always volunteered to do the slides.", 'Carlo', 'heart', 'pink'],
      ["I have your umbrella. I've had it since June.", 'Nica', 'mitten', 'blue'],
      ['I told everyone I left the exam early because it was easy. Half of it was blank.', 'Mico', 'bell', 'yellow'],
      ['You said my adobo was the best you ever had. It was my lola\'s. She says hi.', 'Paolo', 'cookie', 'red'],
      ['I joined the choir only because you were in it. I cannot sing.', 'Migs', 'parol', 'orange'],
      ['I never read the book you lent me. I did cry at the movie, though.', 'Tin', 'ball', 'white'],
      ["The surprise party was your little brother's idea. We just took the credit.", 'Ella', 'cane', 'red'],
      ['I laugh at your jokes three seconds late because I practice looking calm first.', 'Ken', 'heart', 'red'],
      ['I still have the thank-you note you wrote me in first year. It is in my wallet.', 'Trish', 'ball', 'yellow'],
      ['I pretend to be lost on campus so you will walk me to class.', 'Jas', 'ball', 'blue'],
    ].map(([text, from, shape, color], i) => ({ id: `sample${i}`, text, from, shape, color })),
  },
};
const example = localStore(() => exampleData, (d) => { exampleData = d; });
const sample = localStore(() => disk.read(SAMPLE, {}), (d) => disk.write(SAMPLE, d));

// Instagram, Messenger, Facebook and TikTok open links in a small browser of their own.
const inApp = [['Instagram', /Instagram/i], ['Messenger', /Messenger/i], ['Facebook', /FBAN|FBAV|FB_IAB/], ['TikTok', /TikTok|musical_ly|Bytedance/i]].find(([, test]) => test.test(navigator.userAgent))?.[0];

let preview = 'preview' in document.documentElement.dataset || location.protocol === 'file:';
const store = (id) => (id === 'example' ? example : preview ? sample : server);

// Opened from an editor's live server there is no API, so use preview mode there too.
async function detectPreview() {
  if (!preview && ['localhost', '127.0.0.1'].includes(location.hostname)) {
    const isApi = await fetch('/api/trees?id=ping').then((r) => (r.headers.get('content-type') || '').includes('json'), () => false);
    preview = !isApi;
  }
  $('#preview-notice').hidden = !preview;
}

// ---------- checking what people type ----------
// Each check returns what to tell the person, or nothing when the field is fine. lib/store.js checks again.
const UNSEEN = /[\s\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u2028-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/g;
const isBlank = (value) => !value.replace(UNSEEN, '');
function nameProblem(value) {
  if (isBlank(value)) return 'Add your name.';
  const letters = (value.match(/\p{L}/gu) || []).join('').toLowerCase();
  if (letters.length < 2) return 'Use a real name with at least 2 letters.';
  if (/^an+onym|^(anon|unknown|noname|nobody|none|secret|hidden|someone)$/.test(letters) || /^\s*n\s*\/\s*a\s*$/i.test(value)) return "Use your name. Anonymous isn't allowed here.";
  return '';
}
const CHECKS = {
  'tree-name': nameProblem,
  'tree-note': (v) => (isBlank(v) ? 'Write a note for your visitors.' : ''),
  confession: (v) => (isBlank(v) ? 'Write your confession.' : ''),
  signed: nameProblem,
  'owner-key': (v) => (isBlank(v) ? 'Paste your owner key.' : /^\s*[a-z0-9]{6,20}-[a-z0-9]{10,40}\s*$/i.test(v) ? '' : "That doesn't look like an owner key. It has two parts with a dash between them."),
};
function mark(id, problem) {
  const note = $(`#${id}-miss`);
  note.textContent = problem;
  note.hidden = !problem;
  $(`#${id}`).setAttribute('aria-invalid', String(Boolean(problem)));
}
function allFilled(...ids) {
  const wrong = ids.filter((id) => {
    const problem = CHECKS[id]($(`#${id}`).value);
    mark(id, problem);
    return problem;
  });
  if (wrong.length) $(`#${wrong[0]}`).focus();
  return !wrong.length;
}
// Take a message away as soon as the field is fixed.
addEventListener('input', (e) => {
  const id = e.target.id;
  if (Object.hasOwn(CHECKS, id) && e.target.getAttribute('aria-invalid') === 'true') mark(id, CHECKS[id](e.target.value));
});
// Show that something is happening, and make a second press impossible.
async function busy(button, label, work) {
  const normal = button.textContent;
  button.disabled = true;
  button.textContent = label;
  try { return await work(); } finally { button.disabled = false; button.textContent = normal; }
}

// ---------- option pickers ----------
function radios(box, name, options, draw, checked) {
  for (const [value, label] of options) {
    const input = el('input', { type: 'radio', name, value, id: `${name}-${value}`, defaultChecked: value === checked });
    const face = el('b');
    draw(face, value, label);
    $('div', box).append(el('label', { title: label }, input, face));
  }
}
const swatch = (table) => (face, value, label) => {
  face.style.setProperty('--a', table[value].base);
  face.style.setProperty('--b', table[value].shade);
  face.previousSibling?.setAttribute('aria-label', label);
};
const words = (face, value, label) => { face.textContent = label; };
const names = (table) => Object.entries(table).map(([k, v]) => [k, v.name]);
const picked = (name) => $(`input[name=${name}]:checked`).value;

radios($('#pick-color'), 'color', names(TREES), swatch(TREES), 'pine');
radios($('#pick-topper'), 'topper', Object.entries(TOPPERS), (f, v) => { f.innerHTML = topperIcon(v); }, 'star');
radios($('#pick-trim'), 'trim', Object.entries(TRIMS), words, 'lights');
radios($('#pick-readers'), 'readers', [['owner', 'Only me'], ['everyone', 'Anyone with the link']], words, 'owner');
radios($('#pick-shape'), 'shape', Object.entries(SHAPES), (f) => f, 'ball');
radios($('#pick-paint'), 'paint', names(COLORS), swatch(COLORS), 'red');
document.querySelectorAll('fieldset label').forEach((l) => l.firstChild.setAttribute('aria-label', l.title));

// ---------- drawing ----------
let view = null; // the open tree: { id, key, data, page, asVisitor, newest }
const hangAt = (i, shape, color, extra = '', cls = '') => {
  const [x, y] = spot(i);
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" class="${cls}" ${extra}><circle class="halo" cy="31" r="38"/><ellipse class="cast" cx="7" cy="42" rx="22" ry="25"/><g class="sway"><g transform="scale(1.120)">${ornament(shape, color)}</g></g></g>`;
};
const DECOR = [['ball', 'red'], ['heart', 'pink'], ['bell', 'yellow'], ['mitten', 'blue'], ['parol', 'orange'], ['cane', 'red'], ['gift', 'white'], ['cookie', 'red'], ['ball', 'blue'], ['heart', 'red'], ['ball', 'yellow'], ['parol', 'pink']];
const decorated = (options, count, small, sign) => treeSVG(options, { small, sign, hang: DECOR.slice(0, count).map(([s, c], i) => hangAt(i, s, c)).join('') });

const draft = () => ({ name: $('#tree-name').value.trim(), note: $('#tree-note').value.trim(), color: picked('color'), topper: picked('topper'), trim: picked('trim'), readers: picked('readers') });
const drawDraft = () => { const d = draft(); $('#draft-tree').innerHTML = decorated(d, 12, false, d.name ? `${d.name}'s tree` : 'Your tree'); };
const drawHeld = () => { $('#held').innerHTML = branchSVG(view?.data?.tree.color ?? 'pine', picked('shape'), picked('paint')); };
function paintShapes() {
  document.querySelectorAll('#pick-shape input').forEach((i) => { i.nextSibling.innerHTML = ornamentIcon(i.value, picked('paint')); });
  drawHeld();
}

// ---------- which page is showing ----------
// Shared links are real addresses (/t/ID), because Instagram can drop whatever follows a # in a link.
// The preview on claude.ai has no server to answer those, so it keeps #tree-ID. Old # links still open.
const byPath = () => !preview;
const treeURL = (id) => (byPath() ? `${location.origin}/t/${id}` : `${location.origin}${location.pathname}#tree-${id}`);
const shownId = () => {
  const hash = location.hash.slice(1);
  if (hash === 'example') return 'example';
  return (byPath() && /^\/t\/([a-z0-9]{6,20})\/?$/.exec(location.pathname)?.[1]) || /^tree-([a-z0-9]{6,20})$/.exec(hash)?.[1] || '';
};
function visit(id) {
  if (byPath()) {
    history.pushState(null, '', id === 'example' ? '/#example' : id ? `/t/${id}` : '/');
    go();
  } else {
    const hash = id && id !== 'example' ? `tree-${id}` : id;
    if (location.hash.slice(1) === hash) go(); else location.hash = hash;
  }
}
addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#"], a[data-tree]');
  if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  visit(a.dataset.tree ?? a.getAttribute('href').slice(1));
});

function show(name) {
  for (const id of ['boot', 'home', 'tree', 'message']) $(`#${id}`).hidden = id !== name;
  $('#home-more').hidden = name !== 'home';
  $('#nav-make').hidden = name === 'home';
  if (name !== 'tree') { $('#reading').hidden = true; setDock([]); }
}

function message(title, text, link = 'Make a tree', onclick = null) {
  $('#message-title').textContent = title;
  $('#message-text').textContent = text;
  const a = $('#message-link');
  a.parentNode.hidden = !link;
  a.textContent = link || '';
  a.onclick = onclick;
  show('message');
}

async function go() {
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  const id = shownId();
  if (byPath() && location.hash.startsWith('#tree-') && id) history.replaceState(null, '', `/t/${id}`);
  scrollTo(0, 0);
  if (!id) {
    view = null;
    document.title = 'Confession Tree';
    drawMine();
    return show('home');
  }
  view = { id, key: keyFor(id), data: null, page: 0, asVisitor: false, newest: null };
  const mineNow = view;
  const slow = setTimeout(() => { if (view === mineNow && !view.data) message('Finding the tree', 'One moment.', null); }, 400);
  await load(true);
  clearTimeout(slow);
}

async function load(first) {
  const at = view;
  try {
    const data = await store(at.id).get(at.id, at.key);
    if (view !== at) return;
    const same = JSON.stringify(data) === JSON.stringify(at.data);
    at.data = data;
    if (first || !same) drawTree();
    if (first) show('tree');
  } catch (error) {
    if (view !== at || !first) return;
    if (error.status === 404) message("This tree isn't here", 'The link may be missing a letter, or the owner deleted the tree.');
    else message("The tree didn't load", error.message, 'Try again', (e) => { e.preventDefault(); go(); });
  }
}

// ---------- one tree ----------
const isOwner = () => view.data.owner && !view.asVisitor;
const canRead = () => isOwner() || view.data.tree.readers === 'everyone';

function drawTree() {
  const { tree, confessions } = view.data;
  const total = confessions.length;
  const pages = Math.max(1, Math.ceil(total / PER_TREE));
  view.page = Math.min(view.page, pages - 1);
  const end = total - view.page * PER_TREE;
  const start = Math.max(0, end - PER_TREE);

  document.title = `${tree.name}'s tree`;
  $('#tree-title').textContent = `${tree.name}'s tree`;
  $('#tree-message').textContent = tree.note || `Hang something you never told ${tree.name}.`;

  const hang = confessions.slice(start, end).map((c, n) => {
    const i = start + n;
    return hangAt(i, c.shape, c.color, `role="button" tabindex="0" data-i="${i}" aria-label="Confession ${i + 1}, ${colorOf(c.color)} ${shapeOf(c.shape)}"`, `orn${c.id === view.newest ? ' new' : ''}`);
  }).join('');
  // Three bulbs for every confession, so twelve confessions light the whole tree.
  $('#live-tree').innerHTML = treeSVG(tree, { hang, lit: Math.min(BULB_COUNT, total * 3), sign: `${tree.name}'s tree` });
  $('#live-tree').style.setProperty('--glow', Math.min(1, total / 12));
  view.newest = null;

  const panel = isOwner() ? ownerPanel(tree, total) : visitorPanel(tree, total);
  $('#actions').replaceChildren(...panel, ...(pages > 1 ? [pager(start, end, total, pages)] : []));
  dockFor(tree);
  drawNotes(tree, confessions);
}

function pager(start, end, total, pages) {
  const turn = (step) => () => { view.page += step; drawTree(); };
  return el('div', { className: 'pager' },
    el('button', { type: 'button', textContent: 'Older', disabled: view.page >= pages - 1, onclick: turn(1) }),
    el('span', { textContent: `${start + 1} to ${end} of ${total}` }),
    el('button', { type: 'button', textContent: 'Newer', disabled: view.page === 0, onclick: turn(-1) }));
}

function visitorPanel(tree, total) {
  const out = [];
  if (tree.paused) out.push(el('p', { textContent: `${tree.name} isn't taking new confessions right now.` }));
  else out.push(el('button', { type: 'button', className: 'primary big', id: 'main-action', textContent: 'Hang a confession', onclick: openHang }));
  const who = tree.readers === 'everyone' ? 'Tap an ornament to read it.' : `Only ${tree.name} can open them.`;
  out.push(el('p', { textContent: total ? `${plural(total, 'confession')} on this tree. ${who}` : 'This tree is still dark. Your confession would light it.' }));
  if (view.data.owner) out.push(el('button', { type: 'button', className: 'quiet', textContent: 'Back to your view', onclick: () => { view.asVisitor = false; drawTree(); } }));
  return out;
}

function copyField(id, label, value, help) {
  const input = el('input', { id, value, readOnly: true, onfocus: (e) => e.target.select() });
  const button = el('button', { type: 'button', className: 'secondary', textContent: 'Copy' });
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast(`${label} copied.`);
    } catch {
      input.focus();
      input.select();
      toast('Press and hold, or press Ctrl+C, to copy.');
    }
  };
  return el('div', {}, el('label', { htmlFor: id, textContent: label }), el('div', { className: 'copy' }, input, button), help ? el('p', { className: 'small', textContent: help }) : null);
}

function ownerPanel(tree, total) {
  const box = el('div', { className: 'tag' });
  const error = el('p', { className: 'error', hidden: true });
  error.setAttribute('role', 'alert');
  const act = (fn) => async (e) => {
    e.target.disabled = true;
    error.hidden = true;
    try { await fn(); } catch (err) { error.textContent = err.message; error.hidden = false; }
    e.target.disabled = false;
  };
  const pause = el('button', { type: 'button', className: 'quiet', textContent: tree.paused ? 'Allow new confessions' : 'Stop new confessions' });
  pause.onclick = act(async () => { await store(tree.id).pause(tree.id, view.key, !tree.paused); await load(); });
  const del = el('button', { type: 'button', className: 'quiet danger', textContent: 'Delete tree' });
  del.onclick = twice(del, 'Delete it and every confession?', act(async () => {
    await store(tree.id).remove(tree.id, view.key);
    forget(tree.id);
    visit('');
    toast('Your tree was deleted.');
  }));
  const story = el('button', { type: 'button', className: 'primary', id: 'main-action', textContent: 'Share to Instagram story', onclick: () => openStory() });
  const send = navigator.share && !preview ? el('button', { type: 'button', className: 'quiet', textContent: 'Send link to friends', onclick: () => sendLink(tree) }) : null;
  box.append(...[
    el('h2', { textContent: total ? plural(total, 'confession') : 'No confessions yet' }),
    el('p', { textContent: total ? 'Tap an ornament to read it.' : 'Your tree stays dark until the first one. Send your link to light it.' }),
    story,
    preview
      ? el('p', { className: 'small', textContent: 'Your share link appears here once the site is online. For now, use "See it as a visitor" to hang a confession yourself.' })
      : copyField('share-link', 'Share link', treeURL(tree.id)),
    send,
    inApp || !storageWorks ? el('p', { className: 'inapp', textContent: `${inApp ? `You're in ${inApp}'s browser, which may forget this tree.` : "This browser isn't saving your tree."} Save your owner key before you close it.` }) : null,
    copyField('own-key', 'Owner key', `${tree.id}-${view.key}`, 'Save this. It is the only way to open your tree on another device, and anyone who has it can read everything.'),
    el('div', { className: 'row' }, el('button', { type: 'button', className: 'quiet', textContent: 'See it as a visitor', onclick: () => { view.asVisitor = true; drawTree(); } }), pause, del),
    error].filter(Boolean));
  return [box];
}

// First click asks, second click does it.
function twice(button, question, action) {
  const label = button.textContent;
  let armed = false;
  return (e) => {
    if (armed) return action(e);
    armed = true;
    button.textContent = question;
    setTimeout(() => { armed = false; button.textContent = label; }, 5000);
  };
}

const signature = (c) => c.from || 'No name given'; // only confessions from before names were required

function drawNotes(tree, confessions) {
  const open = canRead() && confessions.length > 0;
  $('#reading').hidden = !open;
  if (!open) { strands.delete($('#notes')); return $('#notes').replaceChildren(); }
  $('#reading-title').textContent = isOwner() ? 'What people confessed' : `Confessions to ${tree.name}`;
  strand($('#notes'), confessions.map((c, i) => {
    const orb = el('span', { className: 'orb' });
    orb.innerHTML = ornamentIcon(c.shape, c.color);
    const note = el('button', { type: 'button', className: 'note', onclick: () => openRead(i) }, orb, el('span', { className: 'body', textContent: c.text }), el('span', { className: 'by', textContent: signature(c) }));
    note.style.setProperty('--tint', pick(COLORS, c.color)[['white', 'pink'].includes(c.color) ? 'shade' : 'light']);
    return note;
  }).reverse(), 230);
}

// Hangs cards from sagging cords, as many to a cord as fit across.
const strands = new Map();
function strand(box, cards, min) {
  strands.set(box, { cards, min, across: 0 });
  layStrand(box);
  strandSize.observe(box);
}
function layStrand(box) {
  const s = strands.get(box), width = box.clientWidth;
  if (!s || !width) return;
  const across = Math.max(1, Math.min(Math.floor((width + 20) / (s.min + 20)), Math.max(3, s.cards.length)));
  if (across === s.across) return;
  s.across = across;
  const lines = [];
  for (let i = 0; i < s.cards.length; i += across) {
    const line = el('div', { className: across === 1 ? 'line solo' : 'line' });
    line.style.setProperty('--n', across);
    if (across > 1) line.innerHTML = '<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4Q50 64 100 4" vector-effect="non-scaling-stroke"/></svg>';
    s.cards.slice(i, i + across).forEach((card, n) => {
      const k = ((n + 0.5) / across) * 2 - 1;
      const pin = el('div', { className: 'pin' }, card);
      pin.style.setProperty('--y', `${across === 1 ? 0 : 4 + 30 * (1 - k * k)}px`);
      pin.style.setProperty('--r', `${[-1.6, 1.1, -0.7, 1.8, -1.2, 0.6, 1.4][(i + n) % 7]}deg`);
      line.append(pin);
    });
    lines.push(line);
  }
  box.replaceChildren(...lines);
}
const strandSize = new ResizeObserver((entries) => entries.forEach((e) => layStrand(e.target)));

// ---------- hang a confession ----------
const hangBox = $('#hang'), readBox = $('#read');

function openHang() {
  const { tree } = view.data;
  if (!$('#confession').value) {
    const any = (name) => { const list = document.querySelectorAll(`input[name=${name}]`); list[Math.floor(Math.random() * list.length)].checked = true; };
    any('shape');
    any('paint');
  }
  paintShapes();
  $('#hang-title').textContent = `Confess to ${tree.name}`;
  $('#who-reads').textContent = tree.readers === 'everyone' ? 'Anyone with the link can read this and see your name.' : `Only ${tree.name} can open this and see your name. They can choose to share it, without your name.`;
  $('#hang-error').hidden = true;
  mark('confession', '');
  mark('signed', '');
  countWords();
  hangBox.showModal();
  hangBox.scrollTop = 0;
}
const countWords = () => { $('#count').textContent = `${$('#confession').value.length} / 600`; };

$('#hang-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const error = $('#hang-error');
  error.hidden = true;
  if (!allFilled('confession', 'signed')) return;
  const at = view;
  await busy($('#hang-form .primary'), 'Hanging it', async () => {
    try {
      const { id } = await store(at.id).confess(at.id, { text: $('#confession').value.trim(), from: $('#signed').value.trim(), shape: picked('shape'), color: picked('paint') });
      $('#confession').value = '';
      hangBox.close();
      if (view === at) {
        at.newest = id;
        at.page = 0;
        await load();
        $('#live-tree').scrollIntoView({ block: 'nearest' });
      }
      navigator.vibrate?.([25, 40, 25]);
      toast(`Your confession is on ${at.data.tree.name}'s tree.`);
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
    }
  });
});

// ---------- read a confession ----------
let readAt = 0;
function openRead(i) {
  const { tree, confessions } = view.data;
  const c = confessions[i];
  if (!c) return;
  const readable = canRead();
  if (readBox.open && i !== readAt && !calm.matches) $('.hanger').animate([{ transform: `translateX(${i > readAt ? 70 : -70}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'ease-out' });
  readAt = i;
  $('#read-count').textContent = readable && confessions.length > 1 ? `${i + 1} of ${confessions.length}` : '';
  $('#read-held').innerHTML = ornamentIcon(c.shape, c.color);
  $('#read-text').textContent = readable ? c.text : `Only ${tree.name} can open this one.`;
  const day = readable && c.at ? new Date(c.at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : '';
  $('#read-from').textContent = readable ? [signature(c), day].filter(Boolean).join(', ') : 'Sealed confession';
  $('#read-error').hidden = true;
  const turn = (label, to) => el('button', { type: 'button', className: 'quiet', textContent: label, disabled: to < 0 || to >= confessions.length, onclick: () => openRead(to) });
  const buttons = readable && confessions.length > 1 ? [turn('Previous', i - 1), turn('Next', i + 1)] : [];
  if (isOwner()) {
    const del = el('button', { type: 'button', className: 'quiet danger', textContent: 'Take it down' });
    del.onclick = twice(del, 'Take it down for good?', async () => {
      del.disabled = true;
      try {
        await store(tree.id).takeDown(tree.id, view.key, c.id);
        readBox.close();
        await load();
        toast('Taken down.');
      } catch (err) {
        $('#read-error').textContent = err.message;
        $('#read-error').hidden = false;
        del.disabled = false;
      }
    });
    buttons.push(del, el('button', { type: 'button', className: 'primary wide', textContent: 'Share to Instagram story', onclick: () => openStory(c) }));
  }
  $('#read-actions').replaceChildren(...buttons);
  if (!readBox.open) readBox.showModal();
}

// Swipe left and right to move between confessions.
let touch = null;
readBox.addEventListener('touchstart', (e) => { touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
readBox.addEventListener('touchend', (e) => {
  if (!touch || !canRead()) return;
  const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1];
  touch = null;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6) openRead(readAt + (dx < 0 ? 1 : -1));
}, { passive: true });

// ---------- share to a story ----------
const storyBox = $('#story');
let picture = null;

async function openStory(confession) {
  const { tree, confessions } = view.data;
  const link = preview ? 'https://confession-tree.vercel.app' : treeURL(tree.id);
  const job = {};
  picture = job;
  $('#story-title').textContent = confession ? 'Share this confession' : 'Share to your story';
  $('#story-note').textContent = confession ? "The writer's name stays off the picture." : '';
  $('#story-link').hidden = preview;
  $('#story-error').hidden = true;
  $('#story-picture').hidden = true;
  $('#story-wait').hidden = false;
  $('#story-send').disabled = true;
  $('#story-send').textContent = 'Share picture';
  $('#story-how').textContent = 'Share the picture, choose Instagram, then Story.';
  $('#story-copy').textContent = 'Copy link';
  $('#story-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(link); $('#story-copy').textContent = 'Copied'; } catch { showStoryError(`Your link is ${link}`); }
  };
  if (readBox.open) readBox.close();
  storyBox.showModal();
  storyBox.scrollTop = 0;
  try {
    const made = confession ? await confessionStory(confession, link) : await treeStory(tree, confessions, link);
    if (picture !== job) return;
    job.file = made.file;
    $('#story-picture').src = made.src;
    $('#story-picture').hidden = false;
    $('#story-wait').hidden = true;
    let canShare = false;
    try { canShare = !preview && Boolean(navigator.canShare?.({ files: [made.file] })); } catch { /* not supported */ }
    if (canShare) {
      $('#story-send').hidden = false;
      $('#story-send').onclick = sharePicture;
    } else if (inApp || preview) {
      // Browsers inside other apps can't save files, but holding a picture always works.
      $('#story-send').hidden = true;
      $('#story-how').textContent = 'Press and hold the picture, save it, then add it to your story.';
    } else {
      $('#story-send').hidden = false;
      $('#story-send').textContent = 'Save picture';
      $('#story-how').textContent = 'Save the picture, then add it to your story.';
      $('#story-send').onclick = () => { el('a', { href: made.src, download: made.file.name }).click(); };
    }
    $('#story-send').disabled = false;
  } catch (error) {
    if (picture !== job) return;
    $('#story-wait').hidden = true;
    showStoryError(error.message);
  }
}
const showStoryError = (text) => { $('#story-error').textContent = text; $('#story-error').hidden = false; };
async function sharePicture() {
  try {
    await navigator.share({ files: [picture.file] });
  } catch (error) {
    if (error.name !== 'AbortError') showStoryError('Sharing was blocked here. Press and hold the picture to save it instead.');
  }
}
async function sendLink(tree) {
  try {
    await navigator.share({ title: `${tree.name}'s confession tree`, text: 'Hang a confession on my Christmas tree.', url: treeURL(tree.id) });
  } catch (error) {
    if (error.name !== 'AbortError') toast('Sharing was blocked here. Copy the link instead.');
  }
}

// ---------- the button that stays at the bottom of a phone screen ----------
let mainSeen = null;
function setDock(buttons) {
  $('#dock').replaceChildren(...buttons);
  mainSeen?.disconnect();
  $('#dock').hidden = true;
  document.body.classList.toggle('docked', buttons.length > 0);
  const main = $('#main-action');
  if (!buttons.length || !main) return;
  mainSeen = new IntersectionObserver(([entry]) => { $('#dock').hidden = entry.isIntersecting; });
  mainSeen.observe(main);
}
function dockFor(tree) {
  if (isOwner()) setDock([el('button', { type: 'button', className: 'primary', textContent: 'Share to Instagram story', onclick: () => openStory() })]);
  else setDock(tree.paused ? [] : [el('button', { type: 'button', className: 'primary', textContent: 'Hang a confession', onclick: openHang })]);
}

const ornFrom = (e) => e.target.closest?.('.orn');
$('#live-tree').addEventListener('click', (e) => { const o = ornFrom(e); if (o) openRead(+o.dataset.i); });
$('#live-tree').addEventListener('keydown', (e) => {
  const o = ornFrom(e);
  if (o && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openRead(+o.dataset.i); }
});
for (const box of [hangBox, readBox, storyBox]) {
  box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('[data-close]')) box.close(); });
}

// ---------- home ----------
function drawMine() {
  const list = mine();
  $('#mine').hidden = !list.length;
  $('#forest').replaceChildren(...list.map((t) => {
    const pic = el('div');
    pic.innerHTML = decorated(t, 7, true);
    const link = el('a', { href: treeURL(t.id) }, pic, `${t.name}'s tree`);
    link.dataset.tree = t.id;
    return link;
  }));
}

$('#make').addEventListener('input', drawDraft);
$('#shuffle').addEventListener('click', () => {
  for (const name of ['color', 'topper', 'trim']) {
    const others = [...document.querySelectorAll(`input[name=${name}]:not(:checked)`)];
    others[Math.floor(Math.random() * others.length)].checked = true;
  }
  drawDraft();
});
$('#make').addEventListener('submit', async (e) => {
  e.preventDefault();
  const error = $('#make-error');
  error.hidden = true;
  if (!allFilled('tree-name', 'tree-note')) return;
  const tree = draft();
  await busy($('#make .primary'), 'Creating your tree', async () => {
    try {
      const { id, key } = await store().create(tree);
      remember({ id, key, name: tree.name, color: tree.color, topper: tree.topper, trim: tree.trim });
      $('#make').reset();
      drawDraft();
      visit(id);
      toast('Your tree is ready.');
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
    }
  });
});

$('#unlock').addEventListener('submit', async (e) => {
  e.preventDefault();
  const error = $('#unlock-error');
  error.hidden = true;
  if (!allFilled('owner-key')) return;
  const [id, key] = $('#owner-key').value.trim().toLowerCase().split('-');
  await busy($('#unlock button'), 'Opening', async () => {
    try {
      const { tree, owner } = await store(id).get(id, key);
      if (!owner) throw new Error("That key doesn't match this tree. Check that you copied all of it.");
      remember({ id, key, name: tree.name, color: tree.color, topper: tree.topper, trim: tree.trim });
      $('#owner-key').value = '';
      visit(id);
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
    }
  });
});

$('#pick-shape').addEventListener('change', drawHeld);
$('#pick-paint').addEventListener('change', paintShapes);
$('#confession').addEventListener('input', countWords);

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 3500);
}

// ---------- falling snow ----------
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('#snowfall'), ctx = canvas.getContext('2d');
const flakes = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), r: 1.2 + Math.random() * 2.8, v: 0.02 + Math.random() * 0.04, p: Math.random() * 7 }));
let last = 0;
function sizeSnow() {
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = canvas.clientWidth * d;
  canvas.height = canvas.clientHeight * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  drawSnow(0);
}
function drawSnow(dt) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#fff6f1';
  for (const f of flakes) {
    f.y += f.v * dt;
    f.p += dt * 0.8;
    if (f.y > 1) { f.y = -0.02; f.x = Math.random(); }
    ctx.globalAlpha = f.r > 2.6 ? 0.9 : 0.55;
    ctx.beginPath();
    ctx.arc(f.x * w + Math.sin(f.p) * 10, f.y * h, f.r, 0, 7);
    ctx.fill();
  }
}
function tick(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!document.hidden && !calm.matches) drawSnow(dt);
  requestAnimationFrame(tick);
}
const snowSize = new ResizeObserver(sizeSnow);
snowSize.observe(canvas);
requestAnimationFrame(tick);

// ---------- when things go wrong ----------
const online = () => { $('#offline').hidden = navigator.onLine !== false; };
addEventListener('offline', online);
addEventListener('online', () => { online(); toast("You're back online."); if (view && !view.data) go(); else refresh(); });
online();
// Only for faults in this site's own scripts. Browsers inside other apps add scripts that fail on their own.
const ours = (text) => /\/(app|art|share)\.js/.test(text || '');
const fault = () => toast('Something went wrong. Refresh the page and try again.');
addEventListener('error', (e) => { if (ours(e.filename)) fault(); });
addEventListener('unhandledrejection', (e) => { if (ours(e.reason?.stack)) fault(); });

// ---------- add to home screen ----------
let installPrompt = null;
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $('#install').hidden = false;
  $('#install-button').hidden = false;
});
$('#install-button').addEventListener('click', async () => {
  installPrompt?.prompt();
  const choice = await installPrompt?.userChoice;
  installPrompt = null;
  if (choice?.outcome === 'accepted') $('#install').hidden = true;
});
if (/iPhone|iPad/.test(navigator.userAgent) && !inApp && !standalone && !preview) {
  $('#install').hidden = false;
  $('#install-how').textContent = 'In Safari, tap Share, then Add to Home Screen. Open it from there and paste your owner key once.';
}
if (inApp) {
  $('#make-inapp').hidden = false;
  $('#make-inapp').textContent = `You're in ${inApp}'s browser. You can make a tree here, but save your owner key, because this browser may forget it.`;
}

// ---------- start ----------
$('#bunting').innerHTML = [[250, 262, 440, 330, 676, 276], [702, 276, 930, 344, 1184, 258]].flatMap(([x0, y0, cx, cy, x1, y1], line) => Array.from({ length: 11 }, (_, i) => {
  const t = (i + 1) / 12, u = 1 - t;
  const x = u * u * x0 + 2 * t * u * cx + t * t * x1, y = u * u * y0 + 2 * t * u * cy + t * t * y1;
  return `<path d="M${x - 8} ${y}h16l-8 17z" fill="${['#ffc933', '#ff9fb4', '#fff6f1', '#63bfe6', '#ff8242'][(i + line) % 5]}"/>`;
})).join('');
$('#draft-tree').classList.add('ignite');
setTimeout(() => $('#draft-tree').classList.remove('ignite'), 3000);
$('#step-tree').innerHTML = decorated({ color: 'frost', topper: 'star', trim: 'ribbon' }, 9, true);
$('#step-hang').innerHTML = `<svg viewBox="0 0 300 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M60 0V52M150 0V84M240 0V36" stroke="#ffe9a3" stroke-width="2"/>
  <g transform="translate(60 48) scale(1.350)">${ornament('heart', 'pink')}</g><g transform="translate(150 80) scale(1.350)">${ornament('parol', 'yellow')}</g><g transform="translate(240 32) scale(1.350)">${ornament('bell', 'red')}</g></svg>`;
$('#step-read').append(el('p', { className: 'tag mini', textContent: "I have your umbrella. I've had it since June." }));

strand($('#steps'), [...$('#steps').children], 230);

const refresh = () => { if (view?.data && !document.hidden && !hangBox.open && !readBox.open && !storyBox.open) load(); };
addEventListener('visibilitychange', refresh);
setInterval(refresh, 60000);
addEventListener('hashchange', () => { if (!byPath()) go(); });
addEventListener('popstate', () => { if (byPath()) go(); });

// On claude.ai a new version reloads the page: keep whatever was typed.
const hot = self.claude?.hot;
const FIELDS = ['tree-name', 'tree-note', 'confession', 'signed'];
hot?.snapshot?.(() => ({ fields: FIELDS.map((id) => $(`#${id}`).value), picks: ['color', 'topper', 'trim', 'readers', 'shape', 'paint'].map((n) => [n, picked(n)]), hanging: hangBox.open }));
async function start(saved = {}) {
  saved?.fields?.forEach((v, i) => { $(`#${FIELDS[i]}`).value = v; });
  saved?.picks?.forEach(([n, v]) => { const i = document.getElementById(`${n}-${v}`); if (i) i.checked = true; });
  drawDraft();
  paintShapes();
  await detectPreview();
  await go();
  if (saved?.hanging && view?.data) openHang();
}
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
}
