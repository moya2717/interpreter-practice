// The scene above each game. It shows how the round is going, never anything about the answer.
// A scene is drawn from the round itself, so it's still while you listen and speak. It moves once, when something has just been decided.
const put = (art, x, y, size = 1, more = '') => `<g transform="translate(${x} ${y}) scale(${size})" ${more}>${art}</g>`;
const bust = (art, x, floor, size, more) => put(art, x - 80 * size, floor - 160 * size, size, more); // a head and shoulders, centered on x and cut off at the floor
const scenery = (name, art, moving) => `<svg class="scenery ${name} ${moving ? 'moving' : ''}" viewBox="0 0 360 180" aria-hidden="true">${art}</svg>`;
const each = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const slide = (art, from, to = [0, 0]) => `<g class="slide" style="--x:${from[0] - to[0]}px;--y:${from[1] - to[1]}px"><g transform="translate(${to})">${art}</g></g>`; // ends at its place, so without movement it's simply there
const calm = () => !window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches;

// A redraw of the same moment stays still, so a tap on a mark never plays the movement again.
let shownMoment = '';
const justNow = r => { const moment = [r.now?.n, r.phase, r.at, !!r.fault].join(); return moment !== shownMoment && !!(shownMoment = moment); };
// The next line waits until the scene has settled.
const settle = (play, ms = 1200) => { const r = S.run; if (calm()) return play(); setTimeout(() => S.run === r && r.phase === 'hear' && !r.heard && play(), ms); };

const HEADSET = '<path d="M47 60C44 4 116 4 113 60" fill="none" stroke="#ffd166" stroke-width="7"/><rect x="40" y="52" width="14" height="24" rx="7" fill="#ffd166"/><rect x="106" y="52" width="14" height="24" rx="7" fill="#ffd166"/><path d="M47 76q2 18 20 18" fill="none" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/>';
const YOU = person('short', '#2b211d', '#c68a63', '#2743e6') + HEADSET;
const JUDGE = person('bun', '#8b8580', '#8d5a3c', '#17151c', '<path d="M66 114l14 12 14-12 4 14H62z" fill="#fff"/>');
const voiceAt = (x, y, way) => `<g class="voice" transform="translate(${x} ${y}) scale(${way} 1)"><path d="M0-7q6 7 0 14M8-13q11 13 0 26"/></g>`;
const bubble = (x, y, share, tail = -1) => `<g transform="translate(${x} ${y})"><path d="M${tail * 22} 26l${tail * 12} 18 ${tail * -26}-14z" fill="#fff"/><rect x="-46" y="-34" width="92" height="66" rx="14" fill="#fff"/>${each(5, i => `<path class="${i < Math.round(share * 5) ? 'told' : 'untold'}" style="--i:${i}" d="M-34 ${i * 11 - 23}h${[66, 54, 62, 46, 58][i]}"/>`)}</g>`;
const CONFETTI = `<g class="confetti">${each(26, i => `<rect x="${(i * 53 + 17) % 350}" y="${(i * 37) % 96 + 4}" width="6" height="9" rx="1.5" transform="rotate(${i * 47} ${(i * 53 + 17) % 350} ${(i * 37) % 96 + 4})" fill="${['#ffd166', '#ff7d5c', '#9dabff', '#7be0b8'][i % 4]}" style="--i:${i % 7}"/>`)}</g>`;
const GAVEL_UP = '<g class="gavel"><rect x="-4" y="-2" width="8" height="40" rx="4" fill="#d9a066"/><rect x="-19" y="-18" width="38" height="20" rx="5" fill="#8c4f2b"/><path d="M-13-18v20M13-18v20" stroke="#ffd166" stroke-width="3"/></g>';

/* The rally: the players back away, the stands fill and the evening comes as the sentence grows ------------------ */

const SKIES = [['#8fd0ff', '#dff2ff'], ['#ffc27a', '#ffe9c9'], ['#7a5bc4', '#ff9d7a'], ['#141a3a', '#39418a']]; // day, late day, dusk, floodlights
const FANS = 60, FAN = ['#ffd166', '#ff7d5c', '#9dabff', '#7be0b8', '#f3f3f0'];
const player = ({ x, way, shirt, skin, hair, arm = -38, swing = '', more = '' }) => `<g transform="translate(${x} 158) scale(${way} 1)"><ellipse cy="1" rx="20" ry="4" fill="#0003"/>
  <path d="M-3-28L-13-14-10-1M3-28L13-15 15-1" stroke="${skin}" stroke-width="7"/><path d="M-10-1h-5M15-1h6" stroke="#fff" stroke-width="6"/><path d="M-4-33h9" stroke="#1b2038" stroke-width="15"/><path d="M0-53v14" stroke="${shirt}" stroke-width="18"/><path d="M-3-54L-13-42-6-34" stroke="${skin}" stroke-width="6"/>
  <circle cy="-73" r="11" fill="${skin}" stroke="none"/><path d="M-11-73a11 11 0 0 1 21-5q-8 2-13-2-3 5-8 7z" fill="${hair}" stroke="none"/>${more}
  <g class="arm ${swing}" style="--turn:${arm}deg"><path d="M2-53h18" stroke="${skin}" stroke-width="6"/><path d="M20-53h10" stroke="#1b2038" stroke-width="4"/><ellipse cx="40" cy="-53" rx="11" ry="9" fill="#fff6" stroke="#1b2038" stroke-width="3"/></g></g>`;

// n of full details, and where the ball is: coming to you, in the net, or won.
function court({ who, n, full, was = n, ball = 'coming', moving }) {
  const grown = n / full, [top, low] = SKIES[Math.min(3, Math.floor(grown * 4))], reach = 58 + 82 * grown, you = 180 - reach, them = 180 + reach, peak = 72 - 52 * grown;
  const blue = '#2743e6', coral = '#f0532f', [mine, theirs] = who === 'Q' ? [coral, blue] : [blue, coral]; // each player wears the color of the language they speak
  const crowd = d => Math.round(8 + (FANS - 8) * d / full), at = t => [you + 26 + (them - you - 52) * t, 108 - 4 * t * (1 - t) * (108 - peak)], rest = ball === 'net' ? [170, 152] : at(.36);
  const fans = each(crowd(n), i => { const k = i * 23 % FANS, row = Math.floor(k / 20); return `<g class="fan ${i >= crowd(was) ? 'new' : ''}" style="--i:${i % 6}"><circle cx="${k % 20 * 18 + 9 + row % 2 * 5}" cy="${row * 15 + 74}" r="6" fill="${['#e9bd9c', '#a86e4c', '#7a4a33', '#c98f6b'][k % 4]}"/><path d="M${k % 20 * 18 + 1 + row % 2 * 5} ${row * 15 + 90}q8-16 16 0z" fill="${FAN[k % 5]}"/></g>`; });
  const flight = ball === 'net' ? 'fault' : ball === 'won' ? 'winner' : 'shot';
  return scenery('court', `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs><rect width="360" height="180" fill="url(#sky)"/>
    ${grown >= .75 ? '<g fill="#fffbe0"><path d="M40 8L-20 130h150z" opacity=".13"/><path d="M320 8L230 130h150z" opacity=".13"/><rect x="26" y="4" width="28" height="9" rx="3"/><rect x="306" y="4" width="28" height="9" rx="3"/></g>' : ''}
    <path d="M0 62h360v60H0z" fill="#1b2038" opacity=".55"/><g class="${ball === 'net' ? 'hushed' : ''}">${fans}</g><path d="M0 112h360v16H0z" fill="#22305c"/><path d="M0 128h360v52H0z" fill="#2f8f6f"/><path d="M12 162h336M180 128v34" stroke="#fff" stroke-width="2.5" opacity=".8"/>
    <path d="M${at(0)}Q180 ${2 * peak - 108} ${at(1)}" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="1 8" stroke-linecap="round" opacity="${ball === 'net' ? .25 : .8}"/>
    <g class="figures">${player({ x: you, way: 1, shirt: mine, skin: '#c68a63', hair: '#2b211d', arm: ball === 'won' ? -110 : ball === 'net' ? 48 : -30, swing: 'mine', more: '<path d="M-11-73a11 11 0 0 1 21-4" stroke="#ffd166" stroke-width="3"/><circle cx="-2" cy="-72" r="3.5" fill="#ffd166" stroke="none"/>' })}
    ${player({ x: them, way: -1, shirt: theirs, skin: '#e9bd9c', hair: '#8b8580', arm: ball === 'net' ? -80 : -30, swing: 'theirs' })}</g>
    <g class="${ball === 'net' ? 'shaken' : ''}"><path d="M176 126h8v36h-8z" fill="#fff" opacity=".85"/><path d="M176 133h8M176 140h8M176 147h8M176 154h8" stroke="#1b2038" stroke-width="1"/><path d="M174 125h12" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>
    <g class="across ${flight}" style="--from:${at(0)[0] - rest[0]}px;--far:${at(1)[0] - rest[0]}px"><g class="upward ${flight}" style="--low:${108 - rest[1]}px;--peak:${peak - rest[1]}px"><circle cx="${rest[0]}" cy="${rest[1]}" r="6.5" fill="#e4f34a" stroke="#1b2038" stroke-width="1.6"/></g></g>${ball === 'won' ? CONFETTI : ''}`, moving);
}
const rallySize = rally => details(rally.id, rally.lines.length - 1).length;
function rallyScene(r) {
  const rally = scriptOf(r.now.n), count = at => details(rally.id, at).length, n = count(r.at);
  return court({ who: rally.who, n, full: rallySize(rally), was: r.at && !r.fault ? count(r.at - 1) : n, ball: r.fault ? 'net' : 'coming', moving: justNow(r) && (r.at || r.fault) && !r.heard });
}
const rallyLast = x => { const rally = scriptOf(x.n), full = rallySize(rally); return court({ who: rally.who, n: x.row || 2, full, ball: x.row === full ? 'won' : 'net', moving: true }); };

/* First contact: trust brings the two sides closer to the table, and to you ------------------ */

function talks({ left, right, level = 5, was = level, voice, trial, verdict, moving }) {
  const near = v => 34 + 5.6 * v, lean = v => (5 - v) * -2.2, warm = level > 6 ? '#ffd166' : level > 2 ? '#7f93ff' : '#ff5d4a';
  const side = (art, way, name) => { const x = v => 180 - way * (180 - near(v)), pose = v => `translate(${x(v)}px,152px) rotate(${way * lean(v)}deg)`; return `<g class="shift" style="--was:${pose(was)};--now:${pose(level)}">${put(art, -56, -112, .7, `class="${name}"`)}</g>`; };
  const wing = '<path d="M0 0C-10-26-34-22-28-6-32 8-12 14 0 0z"/>';
  return scenery('talks', `<rect width="360" height="180" fill="#141a3a"/><path d="M0 0h360v96H0z" fill="#0b1030"/><g fill="#fff">${each(34, i => `<circle cx="${i * 137 % 356 + 2}" cy="${(i * i * 29 + i * 17) % 86 + 4}" r="${i % 5 ? .8 : 1.5}" opacity="${i % 3 ? .6 : 1}"/>`)}</g><circle cx="292" cy="26" r="20" fill="#e98f6b"/><path d="M266 34q28-2 52-18" fill="none" stroke="#ffe0b8" stroke-width="3" stroke-linecap="round"/><circle cx="66" cy="22" r="8" fill="#7be0b8" opacity=".8"/>
    <path d="M0 94h360v6H0zM112 0h5v96h-5zM243 0h5v96h-5z" fill="#2a3470"/>${side(left, 1, 'left')}${side(right, -1, 'right')}${bust(YOU, 180, 150, .5)}
    <ellipse cx="180" cy="168" rx="172" ry="26" fill="#3a4690"/><ellipse cx="180" cy="163" rx="172" ry="24" fill="#5563b8"/><ellipse class="glow" cx="180" cy="161" rx="${26 + 7 * level}" ry="${6 + level}" fill="${trial ? '#c9a6ff' : warm}" opacity=".4"/>
    ${level < 3 && !trial ? '<path d="M150 141l10 10-6 8 14 9-4 16" fill="none" stroke="#141a3a" stroke-width="3" stroke-linejoin="round"/>' : ''}
    ${trial ? `<g class="butterfly ${verdict ?? ''}" transform="translate(180 163) scale(.85)" fill="${verdict === 'wrong' ? '#59608f' : '#e3c6ff'}">${wing}<g transform="scale(-1 1)">${wing}</g><path d="M0-14v22" stroke="#141a3a" stroke-width="4" stroke-linecap="round"/></g>`
      : `<g transform="translate(180 160)"><path d="M-24-10h48l6 20h-60z" fill="#fff8e6"/>${each(Math.ceil(level / 2.5), i => `<path d="M${-16 - i} ${i * 4 - 6}h${30 + 2 * i}" stroke="#7f93ff" stroke-width="2"/>`)}${level === 10 ? '<circle cx="17" cy="5" r="6" fill="#d63f1e"/>' : ''}</g>`}
    ${voice === 'left' ? voiceAt(near(level) + 46, 78, 1) : voice === 'right' ? voiceAt(314 - 5.6 * level - 34, 78, -1) : ''}${level === 10 || verdict === 'right' ? CONFETTI : ''}`, moving);
}

/* The mock witness: the stand, the jury box, and a lawyer who jumps up ------------------ */

const PANEL = '<rect width="360" height="180" fill="#6b4632"/><path d="M0 0h360v14H0z" fill="#4d3123"/><g fill="none" stroke="#55372a" stroke-width="3"><path d="M20 26h64v62H20zM100 26h64v62h-64zM196 26h64v62h-64zM276 26h64v62h-64z"/></g><path d="M0 142h360v38H0z" fill="#3b2a22"/>';
const desk = (x, y, w, h, color = '#8c5a3c') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${color}"/><rect x="${x - 5}" y="${y - 5}" width="${w + 10}" height="9" rx="4" fill="#b87c52"/>`;
const stand = (witness, lawyer, voice) => scenery('stand', `${PANEL}<circle cx="180" cy="28" r="15" fill="#d9a066"/><circle cx="180" cy="28" r="10" fill="none" stroke="#6b4632" stroke-width="2"/>
    ${bust(JUDGE, 180, 106, .4)}${desk(134, 98, 92, 50, '#7a4a33')}${bust(witness, 58, 146, .62)}${bust(YOU, 116, 156, .48)}${desk(8, 136, 88, 44)}${bust(lawyer, 298, 158, .72)}${desk(262, 146, 72, 40)}${voice === 'left' ? voiceAt(96, 84, 1) : voice === 'right' ? voiceAt(258, 84, -1) : ''}`);

// Twelve jurors. Each one sits up while they follow you, and sinks back when they've lost the thread.
const BENCH = [['curls', '#6b4a35', '#eec4a2', '#7d4fa8'], ['short', '#1c1719', '#7a4a33', '#2f8f6f'], ['long', '#2b1b17', '#c98f6b', '#d9864a', GLASSES], ['short', '#b9b4b0', '#e9bd9c', '#4c6b8a', BEARD], ['bun', '#a9442c', '#f3cfb0', '#39406b'], ['curls', '#1c1719', '#8d5a3c', '#c94f6d', GLASSES],
  ['long', '#c98b3a', '#f0c7a4', '#2f8f6f'], ['short', '#4a3a34', '#b97f5a', '#8a3f36', STACHE], ['bun', '#23202a', '#a86e4c', '#e9a21b'], ['curls', '#b9b4b0', '#dba781', '#4c6b8a'], ['long', '#1c1719', '#6b4230', '#7d4fa8'], ['short', '#caa873', '#f2d3b8', '#39406b', GLASSES]].map(look => person(...look));
const juryBox = ({ level, was = level, moving }) => scenery('jury', `${PANEL}${[0, 1].map(row => `${BENCH.slice(row * 6, row * 6 + 6).map((art, i) => { const seat = row * 6 + i, up = seat < level, pose = on => on ? 'translate(0px,0px) rotate(0deg)' : `translate(0px,17px) rotate(${seat % 2 ? 9 : -9}deg)`; return `<g transform="translate(${40 + i * 56} ${row ? 156 : 92})"><g class="shift juror ${up ? '' : 'lost-you'} ${up !== seat < was ? 'turned' : ''}" style="--was:${pose(seat < was)};--now:${pose(up)}">${bust(art, 0, 0, .44)}</g></g>`; }).join('')}<path d="M0 ${row ? 148 : 84}h360v${row ? 32 : 12}H0z" fill="${row ? '#8c5a3c' : '#7a4a33'}"/><path d="M0 ${row ? 145 : 81}h360v7H0z" fill="#b87c52"/>`).join('')}${level === 12 ? CONFETTI : ''}`, moving);

const rivalCounsel = scene => PEOPLE[['Ms. Voss', 'Mr. Stone'].find(name => !Object.values(scene.sides).some(([n]) => n === name))];
const objecting = (counsel, witness, moving) => scenery('objecting', `${PANEL}${bust(witness, 44, 150, .5)}${bust(YOU, 104, 158, .5)}${desk(6, 140, 76, 40)}<g class="jump"><path d="M284 88L306 44" stroke="#4a4f63" stroke-width="17" stroke-linecap="round"/><circle cx="309" cy="36" r="9" fill="#e9bd9c"/><path d="M309 34V14" stroke="#e9bd9c" stroke-width="7" stroke-linecap="round"/>${bust(counsel, 244, 172, .92)}</g>
    <g class="papers" fill="#fff" stroke="#c9b7a6" stroke-width="1.5"><path d="M172 104l20-6 6 22-20 6zM322 96l18 8-8 22-18-8zM190 66l16 3-4 18-16-3z"/></g>${desk(176, 148, 176, 40)}`, moving);
const ruling = moving => scenery('ruling', `${PANEL}${bust(JUDGE, 180, 146, .76)}<g transform="translate(262 92) rotate(24)">${GAVEL_UP}</g>${desk(60, 134, 240, 46, '#7a4a33')}<ellipse cx="248" cy="130" rx="22" ry="5" fill="#4d3123"/>`, moving);

const inTalks = (scene, r, more) => talks({ left: sideOf(scene, 'A').art, right: sideOf(scene, 'Q').art, trial: r.trial, ...more });
function meetingScene(r) { // while you listen and interpret, nothing here says how the line should go
  const scene = sceneOf(r), voice = lineOf(scene.id, r.lines[r.at]).who === 'Q' ? 'right' : 'left';
  return inCourt(scene) ? stand(sideOf(scene, 'A').art, sideOf(scene, 'Q').art, voice) : inTalks(scene, r, { voice, level: r.trial ? 5 : trustOf(r) });
}
function reactionScene(r) {
  const scene = sceneOf(r), moving = justNow(r); return inCourt(scene) ? juryBox({ level: r.level, was: r.was, moving }) : inTalks(scene, r, { level: trustOf(r), was: r.sawTrust ?? r.was, moving });
}
const objectionScene = r => objecting(rivalCounsel(sceneOf(r)), sideOf(sceneOf(r), 'A').art, justNow(r)), rulingScene = r => ruling(justNow(r));
const meetingLast = x => { const scene = scriptOf(x.n); return inCourt(scene) ? juryBox({ level: x.level, was: 6, moving: true }) : inTalks(scene, x, x.trial ? { verdict: x.turned == null ? 'right' : 'wrong', level: x.turned == null ? 8 : 1, was: 5, moving: true } : { level: x.level, was: 5, moving: true }); };

/* Steal the point: five medals between you and the rival ------------------ */

const SHELF = i => [128 + i * 26, 34];
function duel(points, { moving, over } = {}) {
  const mine = caught(points), won = over && mine > points.length / 2, last = points.at(-1), spot = i => { const p = points[i]; if (!p) return SHELF(i); const before = points.slice(0, i).filter(q => q.caught === p.caught).length; return p.caught ? [40 + before * 21, 135] : [320 - before * 21, 135]; };
  const medal = '<circle r="11" fill="#ffd166" stroke="#b97a08" stroke-width="2.5"/><path d="M-4-4l4-2v11" fill="none" stroke="#b97a08" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>';
  const rival = `<g class="${last ? last.caught ? 'beaten' : 'smug' : ''}">${bust(PEOPLE[RIVAL], 280, 150, .8)}${last?.caught ? '<path d="M324 62q9 13 0 17-9-4 0-17z" fill="#9fd4ff"/>' : ''}</g>`;
  return scenery('duel', `<rect width="360" height="180" fill="#2d1b4e"/><g fill="#4b2a7d">${each(9, i => `<path d="M${i * 42 - 6} 0h26q-5 90 0 150h-26q5-90 0-150z"/>`)}</g><path d="M0 0h360v12q-30 16-60 0-30 16-60 0-30 16-60 0-30 16-60 0-30 16-60 0-30 16-60 0z" fill="#d63f1e"/><path d="M0 150h360v30H0z" fill="#1c1033"/><ellipse cx="80" cy="152" rx="84" ry="9" fill="#fff" opacity=".12"/><ellipse cx="280" cy="152" rx="84" ry="9" fill="#fff" opacity=".12"/>
    ${bust(YOU, 80, 150, .8)}${rival}${desk(20, 146, 120, 40, '#2743e6')}${desk(220, 146, 120, 40, '#5a1f3d')}${each(5, i => i === points.length - 1 && moving && !over ? slide(medal, SHELF(i), spot(i)) : put(medal, ...spot(i)))}${won ? CONFETTI : ''}`, moving);
}
const duelScene = r => duel(r.points, { moving: justNow(r) && r.phase === 'point' }), duelLast = x => duel(x.points, { over: true, moving: true });

/* The docket: people wait, are heard and leave, while the files move across the bench ------------------ */

const WAITING = ['Nayeli', 'Don Beto', 'Karla', 'Memo', 'Doña Chela', 'Señor Tovar'];
function bench({ matters, now, lost = [], moving }) { // lost: whether something slipped in each matter that's done
  const folder = (color, loose) => `<path d="M0 0h16l4-5h20v28H0z" fill="${color}"/>${loose ? '<path d="M24-9l16 5-6 18-16-5z" fill="#fff" stroke="#c9b7a6"/>' : ''}`, who = i => PEOPLE[WAITING[(matters.length ? setOf(matters[i]) + i : i) % WAITING.length]], all = matters.length;
  return scenery('bench', `${PANEL}<rect x="24" y="22" width="52" height="46" rx="4" fill="${['#ffe0b0', '#cfeaff', '#cfeaff', '#ffd29a', '#8f7fd6'][Math.min(now, 4)]}"/><circle cx="${32 + now * 9}" cy="${52 - [0, 10, 16, 10, 0][Math.min(now, 4)]}" r="6" fill="#ffd166"/><path d="M50 22v46M24 45h52" stroke="#4d3123" stroke-width="3"/>
    <circle cx="180" cy="26" r="15" fill="#fff"/><path d="M180 26v-9M180 26l${[-7, -4, 0, 5, 7][Math.min(now, 4)]} ${[1, -5, -7, -5, 0][Math.min(now, 4)]}" stroke="#1b2038" stroke-width="2.5" stroke-linecap="round"/>${bust(JUDGE, 262, 118, .62)}${desk(204, 106, 148, 52, '#7a4a33')}
    ${each(all - now - (now < all), i => put(folder('#d9b36a'), 212, 86 - i * 6, .9))}${each(Math.min(now, all), i => { const art = folder(lost[i] ? '#f0a48c' : '#8fc9a8', lost[i]); return i === now - 1 && moving ? slide(art, [236, 62], [306, 82 - i * 6]) : put(art, 306, 82 - i * 6, .98); })}
    ${now < all ? `<g class="${moving ? 'stepup' : ''}">${bust(who(now), 116, 160, .6)}</g>${bust(YOU, 170, 164, .5)}${desk(84, 150, 64, 34)}` : bust(YOU, 150, 164, .6)}${each(Math.max(0, all - now - 1), i => bust(who(now + 1 + i), 54 - i * 24, 180, .42))}<g transform="translate(286 100) rotate(-60)">${put(GAVEL_UP, 0, 0, .55)}</g>`, moving);
}
const mattersOf = lines => lines.filter(id => id.endsWith('q')).map(id => id.slice(0, -1)), slipped = (lines, missed) => mattersOf(lines).map(key => !!(missed[key + 'q']?.length || missed[key + 'a']?.length));
const benchScene = r => bench({ matters: mattersOf(r.lines), now: r.phase === 'meet' ? 0 : Math.floor(r.at / 2), lost: slipped(r.lines, r.missed), moving: justNow(r) && r.phase === 'hear' && r.at > 0 && r.at % 2 === 0 && !r.heard });
const benchLast = x => { const ids = Object.keys(x.lines); return bench({ matters: mattersOf(ids), now: ids.length / 2, lost: slipped(ids, x.lines), moving: true }); };

/* Simultaneous: the speaker's words run across the room, and your place in them is your décalage ------------------ */

function booth({ pace, lag = null, kept = null, moving }) {
  const quick = PACES.indexOf(pace) + 1 || 2, x = s => 112 + Math.min(s, 9) * 23, at = lag ?? 4;
  return scenery('booth', `${PANEL}${bust(PEOPLE['Mr. Okafor'], 52, 150, .72)}${desk(20, 136, 64, 44)}${each(quick, i => `<path d="M${90 + i * 9} ${74 - i * 5}q${6 + i * 2} ${8 + i * 5} 0 ${16 + i * 10}" fill="none" stroke="#9dabff" stroke-width="4" stroke-linecap="round" opacity="${1 - i * .13}"/>`)}
    <rect x="${x(RANGE[0])}" y="146" width="${x(RANGE[1]) - x(RANGE[0])}" height="28" rx="8" fill="#7be0b8" opacity=".35"/><path d="M${x(0)} 160H352" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-dasharray="${26 - quick * 2} 13" opacity=".7"/>
    ${kept == null ? '' : bubble(x(at) > 230 ? x(at) - 78 : x(at) + 78, 56, kept, x(at) > 230 ? 1 : -1)}${slide(bust(YOU, 0, 0, .62), [x(4), 150], [x(at), 150])}`, moving);
}
const boothScene = r => booth({ pace: r.pace || simSet().pace });
function boothLast(s) { const timed = s.lag.map(l => l.s).filter(t => t != null).sort((a, b) => a - b); return booth({ pace: s.pace, lag: timed.length ? timed[timed.length >> 1] : null, kept: (s.of - s.lost) / s.of, moving: true }); }

/* Sight translation: a clerk's window, a listener, and the clock ------------------ */

function counter({ who = 'Q', used = 0, kept = null, moving }) {
  const turn = Math.min(360, used / SIGHT * 360), ink = who === 'Q' ? '#2743e6' : '#d63f1e';
  return scenery('counter', `<rect width="360" height="180" fill="#cfd9e8"/><path d="M0 0h360v22H0z" fill="#8a9ab8"/><path d="M0 138h360v42H0z" fill="#5d6f92"/><rect x="24" y="36" width="58" height="70" rx="4" fill="#fff"/><path d="M34 50h38M34 62h38M34 74h26M34 86h32" stroke="#b7c3d8" stroke-width="4" stroke-linecap="round"/>
    <g transform="translate(214 33) scale(.82)"><circle r="25" fill="#fff" stroke="#22305c" stroke-width="5"/><path d="M0-22v5M0 17v5M-22 0h5M17 0h5" stroke="#22305c" stroke-width="3"/><path class="hand" style="--turn:${turn}deg" d="M0 0V-16" stroke="${used > SIGHT ? '#d63f1e' : '#2743e6'}" stroke-width="4" stroke-linecap="round"/><circle r="3.5" fill="#22305c"/></g>
    ${bust(YOU, 116, 156, .72)}<g transform="translate(92 112) rotate(-6)"><path d="M0 0h44v50H0z" fill="#fff" stroke="#b7c3d8" stroke-width="1.5"/><path d="M7 11h30M7 20h30M7 29h22" stroke="${ink}" stroke-width="3" stroke-linecap="round"/></g>${bust(PEOPLE[who === 'Q' ? 'Doña Chela' : 'Ms. Hart'], 296, 158, .72)}${kept == null ? '' : bubble(214, 98, kept, 1)}<path d="M0 156h360v24H0z" fill="#8c5a3c"/><path d="M0 152h360v8H0z" fill="#b87c52"/>`, moving);
}
const counterScene = r => counter({ who: scriptOf(r.now.n).who }), counterLast = x => { const s = scoreRun(x); return counter({ who: scriptOf(x.n).who, used: x.used, kept: (s.of - s.lost) / s.of, moving: true }); };

/* The runaway lawyer: a new place for every level ------------------ */

const COLUMN = '<path d="M-13 0h26v8h-26zM-9 8H9v100H-9zM-13 108h26v8h-26z"/>', TREE = '<path d="M-4 0h8v-34h-8z" fill="#7a5a3c"/><circle cy="-52" r="25" fill="#5fae7a"/><circle cx="-15" cy="-38" r="15" fill="#6fc08b"/>';
const house = (x, w, h, color) => `<rect x="${x}" y="${152 - h}" width="${w}" height="${h}" fill="${color}"/>${each(Math.floor(h / 26), row => each(Math.floor(w / 20), i => `<rect x="${x + 7 + i * 20}" y="${162 - h + row * 24}" width="8" height="12" rx="1.5" fill="#fff" opacity=".65"/>`))}`;
const PLACES = [
  () => `<path d="M0 0h360v180H0z" fill="#efe4d2"/><path d="M0 0h360v26H0z" fill="#d8c6a8"/><g fill="#d8c6a8">${each(5, i => put(COLUMN, 20 + i * 80, 26))}</g>`,
  () => `<path d="M0 0h360v180H0z" fill="#d3ebfa"/><path d="M180 6L320 48H40z" fill="#f7efe1"/><path d="M46 48h268v10H46z" fill="#d8c6a8"/><g fill="#f7efe1">${each(6, i => put(COLUMN, 62 + i * 47, 58, .8))}</g><path d="M30 146h300v8H30z" fill="#d8c6a8"/>`,
  () => `<path d="M0 0h360v180H0z" fill="#d9f2e3"/><circle cx="304" cy="32" r="15" fill="#ffd166"/>${[24, 118, 212, 330].map((x, i) => put(TREE, x, 154, i % 2 ? .95 : 1.25)).join('')}`,
  () => `<path d="M0 0h360v180H0z" fill="#ffe7cf"/>${house(0, 66, 124, '#d98f6f')}${house(72, 50, 88, '#8fa6d6')}${house(128, 68, 138, '#c9b06f')}${house(202, 54, 100, '#8fc9a8')}${house(262, 98, 126, '#b58fc9')}`,
  () => `<path d="M0 0h360v180H0z" fill="#ffd9c2"/><path d="M0 120h360v60H0z" fill="#7fb2d9"/><g fill="none" stroke="#5a6fa8"><path d="M66 154V24M294 154V24" stroke-width="10"/><path d="M-20 60Q30 120 66 26 180 190 294 26 330 120 380 60" stroke-width="4"/><path d="M100 80v72M136 108v44M180 118v34M224 108v44M260 80v72" stroke-width="2"/></g>`,
  () => `<path d="M0 0h360v180H0z" fill="#e2dff5"/><path d="M0 60h72v22h72v22h72v22h72v22h72v32H0z" fill="#b9b2de"/><path d="M0 28L300 128" stroke="#5a4fa0" stroke-width="6" stroke-linecap="round"/><path d="M36 40v26M108 64v24M180 88v22M252 112v20" stroke="#5a4fa0" stroke-width="4"/>`,
  () => `<path d="M0 0h360v180H0z" fill="#2b2f5c"/>${house(0, 80, 110, '#3d4380')}${house(92, 60, 134, '#363b72')}${house(280, 80, 120, '#3d4380')}<g transform="translate(222 92)"><path d="M0 30l18-26h62l20 26h20v32H-8V34z" fill="#ffd166"/><path d="M24 10h22v20H10zM52 10h24l14 20H52z" fill="#dff2ff"/><path d="M38-6h26v10H38z" fill="#fff"/><path d="M-8 44h128" stroke="#1b2038" stroke-width="4" stroke-dasharray="7 7"/><circle cx="18" cy="62" r="12" fill="#1b2038"/><circle cx="92" cy="62" r="12" fill="#1b2038"/><path d="M50 36h22v24H50z" fill="#ffe08a" stroke="#1b2038" stroke-width="2"/></g>`,
];
const chase = (level, pace) => scenery('chase', `${PLACES[Math.min(level, PLACES.length) - 1]()}<path d="M0 153h360v27H0z" fill="#3b3f55"/><svg x="60" y="12" width="222" height="157" viewBox="0 0 240 170">${runner(pace)}</svg>`);
const chaseScene = r => chase(levelOf(r.at), r.phase === 'talk' && paceOf(r.at));
