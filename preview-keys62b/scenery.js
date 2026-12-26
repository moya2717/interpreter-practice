// The scene above each game: neon at night. It shows how the round is going, never anything about the answer.
// A scene is drawn from the round itself. Everyone in it breathes, blinks and follows your words, and it moves once when something has just been decided.
const put = (art, x, y, size = 1, more = '') => `<g transform="translate(${x} ${y}) scale(${size})" ${more}>${art}</g>`;
const bust = (art, x, floor, size, more) => put(`<g class="breathes"${x ? ` style="--d:${-(x * 7 % 38) / 10}s"` : ''}>${art}</g>`, x - 80 * size, floor - 160 * size, size, more); // a head and shoulders, centered on x and cut off at the floor
const scenery = (name, art, moving, heat = '') => `<svg class="scenery ${name} ${moving ? 'moving' : ''} ${heat}" viewBox="0 0 360 180" aria-hidden="true">${art}${/hot/.test(heat) ? fire() : ''}</svg>`; // heat: from heat() in reply.js
const each = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const as = (part, art) => `<g class="${part}">${art}</g>`; // speaks: whose mouth moves. heeds: who follows your words
const fire = () => `<g class="flare">${rays(180, 96, 16, GOLD, .55)}</g><g class="embers" fill="${GOLD}">${each(12, i => `<circle cx="${i * 97 % 344 + 8}" cy="184" r="${1.6 + i % 3}" style="--i:${i}"/>`)}</g><path class="edge" d="M0 0h360v180H0z" fill="none" stroke="${GOLD}" stroke-width="9"/>`; // three clean lines in a row
const slide = (art, from, to = [0, 0]) => `<g class="slide" style="--x:${from[0] - to[0]}px;--y:${from[1] - to[1]}px"><g transform="translate(${to})">${art}</g></g>`; // ends at its place, so without movement it's simply there

// A redraw of the same moment stays still, so a tap on a mark never plays the movement again.
// The next line starts in that same tap, never after the scene: an iPhone ties its sound and microphone to your taps.
let shownMoment = '', shownAt = 0;
const justNow = r => { const moment = [r.now?.n, r.phase, r.at, !!r.fault, r.stood].join(); if (moment !== shownMoment) { shownMoment = moment; shownAt = performance.now(); } return performance.now() - shownAt < 60; };

const NIGHT = '#0e0726', GOLD = '#ffc83d', MINT = '#4ff0b8', CORAL = '#ff5d4a';
const you = mood => as('me', cast('You', mood)), glow = (x, y, r, color, o = .35) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${o * .6}"/><circle cx="${x}" cy="${y}" r="${r * .72}" fill="${color}" opacity="${o}"/>`;
const rays = (x, y, n, color, o, turn = 0) => `<path fill="${color}" opacity="${o}" d="${each(n, i => { const a = (i + turn) * 2 * Math.PI / n, w = Math.PI / n * .55, to = t => `${(x + 420 * Math.cos(t)).toFixed()} ${(y + 420 * Math.sin(t)).toFixed()}`; return `M${x} ${y}L${to(a - w)} ${to(a + w)}Z`; })}"/>`;
const spark = (x, y, r, color) => { const at = (k, q) => `${(x + q * Math.cos(k * Math.PI / 9 - .3)).toFixed(1)} ${(y + q * Math.sin(k * Math.PI / 9 - .3)).toFixed(1)}`, star = size => `M${Array.from({ length: 18 }, (_, k) => at(k, size * (k % 2 ? .52 : 1 + k * 7 % 5 / 14))).join('L')}Z`; return `<g class="spark" style="transform-origin:${x}px ${y}px"><path d="${star(r)}" fill="${color}"/><path d="${star(r * .46)}" fill="#fff"/></g>`; };
const voiceAt = (x, y, way) => `<g class="voice" transform="translate(${x} ${y}) scale(${way} 1)"><path d="M0-7q6 7 0 14M8-13q11 13 0 26"/></g>`;
const bubble = (x, y, share, tail = -1) => `<g transform="translate(${x} ${y})"><path d="M${tail * 22} 26l${tail * 12} 18 ${tail * -26}-14z" fill="#fff"/><rect x="-46" y="-34" width="92" height="66" rx="14" fill="#fff"/>${each(5, i => `<path class="${i < Math.round(share * 5) ? 'told' : 'untold'}" style="--i:${i}" d="M-34 ${i * 11 - 23}h${[66, 54, 62, 46, 58][i]}"/>`)}</g>`;
const CONFETTI = `<g class="confetti">${each(26, i => `<rect x="${(i * 53 + 17) % 350}" y="${(i * 37) % 96 + 4}" width="6" height="9" rx="1.5" transform="rotate(${i * 47} ${(i * 53 + 17) % 350} ${(i * 37) % 96 + 4})" fill="${[GOLD, PINK, CYAN, MINT][i % 4]}" style="--i:${i % 7}"/>`)}</g>`;
const GAVEL_UP = '<g class="gavel"><rect x="-4" y="-2" width="8" height="40" rx="4" fill="#ff9a5c"/><rect x="-19" y="-18" width="38" height="20" rx="5" fill="#c0402f"/><path d="M-13-18v20M13-18v20" stroke="#ffc83d" stroke-width="3"/></g>';
const STARS = `<g fill="#fff">${each(30, i => `<circle cx="${i * 137 % 356 + 2}" cy="${(i * i * 29 + i * 17) % 86 + 4}" r="${i % 4 ? .9 : 1.8}" opacity="${i % 3 ? .6 : 1}"/>`)}</g>`;

/* The rally: the players back away, the stands fill and the night comes as the sentence grows ------------------ */

const SKIES = [['#3a1c9c', '#ff7bb0'], ['#2a1488', '#ff5d8a'], ['#1c0f66', '#c23fb0'], ['#0b0733', '#4a1fa8']]; // sundown to deep night
const FANS = 60, FAN = [GOLD, PINK, CYAN, MINT, VIOLET];
const player = ({ x, way, shirt, skin, hair, edge, arm = -38, swing = '', more = '' }) => `<g transform="translate(${x} 158) scale(${way} 1)"><ellipse cy="1" rx="22" ry="4" fill="${edge}" stroke="none" opacity=".45"/>
  <path d="M-3-28L-13-14-10-1M3-28L13-15 15-1" stroke="${skin}" stroke-width="7"/><path d="M-10-1h-5M15-1h6" stroke="#fff" stroke-width="6"/><path d="M-4-33h9" stroke="#120b2e" stroke-width="15"/><path d="M0-53v14" stroke="${shirt}" stroke-width="18"/><path d="M-9-55v17" stroke="${edge}" stroke-width="2.6"/><path d="M-3-54L-13-42-6-34" stroke="${skin}" stroke-width="6"/>
  <circle cy="-73" r="11" fill="${skin}" stroke="none"/><path d="M-11-73a11 11 0 0 1 3-7q0 9 6 17a11 11 0 0 1-9-10z" fill="#1d0b4a" opacity=".5" stroke="none"/><path d="${hair}" stroke="none"/>${more}
  <g class="arm ${swing}" style="--turn:${arm}deg"><path d="M2-53h18" stroke="${skin}" stroke-width="6"/><path d="M20-53h10" stroke="#fff" stroke-width="4"/><ellipse cx="40" cy="-53" rx="11" ry="9" fill="#ffffff30" stroke="${edge}" stroke-width="3.2"/></g></g>`;

// n of full details, and where the ball is: coming to you, in the net, or won.
function court({ foe, n, full, was = n, ball = 'coming', moving, heat }) {
  const grown = n / full, [high, low] = SKIES[Math.min(3, Math.floor(grown * 4))], reach = 58 + 82 * grown, mineX = 180 - reach, them = 180 + reach, peak = 72 - 52 * grown;
  const crowd = d => Math.round(8 + (FANS - 8) * d / full), at = t => [mineX + 26 + (them - mineX - 52) * t, 108 - 4 * t * (1 - t) * (108 - peak)], rest = ball === 'net' ? [170, 152] : at(.36);
  const fans = each(crowd(n), i => { const k = i * 23 % FANS, row = Math.floor(k / 20), x = k % 20 * 18 + 9 + row % 2 * 5; return `<g class="fan ${i >= crowd(was) ? 'new' : ''}" style="--i:${i % 6}"><path d="M${x - 8} ${row * 15 + 91}q0-13 5-13a5.5 5.5 0 1 1 6 0q5 0 5 13z" fill="#1a0d4a"/><path d="M${x - 5} ${row * 15 + 71}a5.5 5.5 0 0 1 9 1" fill="none" stroke="${FAN[k % 5]}" stroke-width="2.2" stroke-linecap="round"/></g>`; });
  const flight = ball === 'net' ? 'fault' : ball === 'won' ? 'winner' : 'shot';
  return scenery('court', `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${high}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs><rect width="360" height="180" fill="url(#sky)"/>${grown >= .5 ? STARS : ''}
    ${grown >= .75 ? '<g fill="#cfe9ff"><path d="M40 8L-20 130h150z" opacity=".16"/><path d="M320 8L230 130h150z" opacity=".16"/><rect x="26" y="4" width="28" height="7" rx="3"/><rect x="306" y="4" width="28" height="7" rx="3"/></g>' : ''}
    <path d="M0 62h360v60H0z" fill="#0b0530" opacity=".5"/><g class="${ball === 'net' ? 'hushed' : ''}">${fans}</g><path d="M0 110h360v18H0z" fill="#0b0530"/><path d="M0 111h360" stroke="${PINK}" stroke-width="3"/><path d="M0 128h360v52H0z" fill="#17106b"/><path d="M0 128h360L300 180H60z" fill="#231a96"/><path d="M12 162h336M180 128v34" stroke="${CYAN}" stroke-width="7" opacity=".25"/><path d="M12 162h336M180 128v34" stroke="#d9fbff" stroke-width="2.2"/>
    <path d="M${at(0)}Q180 ${2 * peak - 108} ${at(1)}" fill="none" stroke="#f4ff7a" stroke-width="2.6" stroke-dasharray="1 8" stroke-linecap="round" opacity="${ball === 'net' ? .3 : .95}"/>
    <g class="figures"><g class="bounces">${player({ x: mineX, way: 1, shirt: '#2f5bff', skin: '#d18d63', edge: CYAN, hair: 'M-12-70q-2-14 10-16l2 3 4-4 1 4 5-1-1 8-8 1-6 9z" fill="#231634', arm: ball === 'won' ? -110 : ball === 'net' ? 48 : -30, swing: 'mine', more: `<path d="M-8-72Q-10-88 4-87" stroke="${GOLD}" stroke-width="3"/><circle cx="-7" cy="-71" r="4" fill="${GOLD}" stroke="none"/>` })}</g>
    <g class="bounces theirs">${player({ x: them, way: -1, shirt: foe.shirt, skin: foe.skin, edge: foe.color, hair: `M-13-66q-3-16 8-18 14-2 15 8-10-3-14 3l-2 9z" fill="${foe.hair}`, more: `<path d="M-11-78Q0-83 11-77" stroke="${foe.color}" stroke-width="3.4"/>`, arm: ball === 'net' ? -80 : -30, swing: 'theirs' })}</g></g>
    <g class="${ball === 'net' ? 'shaken' : ''}"><path d="M176 126h8v36h-8z" fill="#fff" opacity=".85"/><path d="M176 133h8M176 140h8M176 147h8M176 154h8" stroke="#231a96" stroke-width="1"/><path d="M174 125h12" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/></g>
    <g class="across ${flight}" style="--from:${at(0)[0] - rest[0]}px;--far:${at(1)[0] - rest[0]}px"><g class="upward ${flight}" style="--low:${108 - rest[1]}px;--peak:${peak - rest[1]}px"><circle cx="${rest[0]}" cy="${rest[1]}" r="12" fill="#f4ff7a" opacity=".28"/><circle cx="${rest[0]}" cy="${rest[1]}" r="6.5" fill="#f4ff7a"/><circle cx="${rest[0] - 2}" cy="${rest[1] - 2}" r="2.2" fill="#fff"/></g></g>${ball === 'won' ? CONFETTI : ''}`, moving, heat);
}
const rallySize = rally => details(rally.id, rally.lines.length - 1).length;
function rallyScene(r) {
  const rally = scriptOf(r.now.n), count = at => details(rally.id, at).length, n = count(r.at);
  return court({ foe: playerOf(rally.id), n, full: rallySize(rally), was: r.at && !r.fault ? count(r.at - 1) : n, ball: r.fault ? 'net' : 'coming', moving: justNow(r) && (r.at || r.fault), heat: heat(r) });
}
const rallyLast = x => { const rally = scriptOf(x.n), full = rallySize(rally); return court({ foe: playerOf(rally.id), n: x.row || 2, full, ball: x.row === full ? 'won' : 'net', moving: true }); };

/* First contact: trust brings the two sides closer to the table, and to you ------------------ */

const PLANET = `<rect width="360" height="180" fill="#070420"/><circle cx="180" cy="150" r="132" fill="#4a1b9c"/><circle cx="180" cy="158" r="120" fill="#7a2fd6"/><circle cx="180" cy="172" r="112" fill="#e0489f"/><path d="M40 60Q180 130 330 34" fill="none" stroke="#ffb98a" stroke-width="5" opacity=".8"/>${STARS}`;
const feeling = level => level > 7 ? 'glad' : level < 3 ? 'cold' : '';
function talks({ left, right, level = 5, was = level, voice, felt, trial, verdict, moving, heat }) { // felt: which side just heard you, and how it took it
  const near = v => 34 + 4.6 * v, lean = v => (5 - v) * -1.8, warm = level > 6 ? GOLD : level > 2 ? CYAN : '#ff3d4a', mood = trial ? verdict === 'wrong' ? 'cold' : '' : feeling(level);
  const side = (alien, way, name) => { const took = felt?.[0] === name && felt[1], does = took ? `speaks ${took === 'glad' ? 'hops' : 'flinches'}` : voice === name ? 'speaks' : voice ? 'heeds' : '', part = alien.draw(took || mood);
    const x = v => 180 - way * (180 - near(v)), pose = v => `translate(${x(v)}px,170px) rotate(${way * lean(v)}deg)`; return `<g class="shift" style="--was:${pose(was)};--now:${pose(level)}"><g class="${name} ${does}">${put(as('breathes', way > 0 ? part : facing(part)), -72, -144, .9)}</g></g>`; };
  const wing = '<path d="M0 0C-10-26-34-22-28-6-32 8-12 14 0 0z"/>';
  return scenery('talks', `${PLANET}${bust(you(level < 3 && !trial ? 'worried' : level > 7 ? 'grin' : 'ready'), 180, 158, .62)}${side(left, 1, 'left')}${side(right, -1, 'right')}
    <ellipse cx="180" cy="182" rx="196" ry="26" fill="#1b1160"/><path d="M-10 172Q180 144 370 172" fill="none" stroke="#5a48d8" stroke-width="3"/><ellipse class="glow" cx="180" cy="176" rx="${36 + 8 * level}" ry="${7 + level * .8}" fill="${trial ? VIOLET : warm}" opacity=".6"/>
    ${level < 3 && !trial ? '<path d="M150 156l10 7-6 5 14 6-4 8" fill="none" stroke="#070420" stroke-width="3" stroke-linejoin="round"/>' : ''}
    ${trial ? `<g class="butterfly ${verdict ?? ''}" transform="translate(180 170) scale(.8)" fill="${verdict === 'wrong' ? '#59608f' : '#f0d9ff'}">${wing}<g transform="scale(-1 1)">${wing}</g><path d="M0-14v22" stroke="#160a45" stroke-width="4" stroke-linecap="round"/></g>`
      : `<g transform="translate(180 170)"><path d="M-22-10h44l6 18h-56z" fill="#fff"/>${each(Math.ceil(level / 2.5), i => `<path d="M${-15 - i} ${i * 4 - 6}h${28 + 2 * i}" stroke="#7a2fd6" stroke-width="2"/>`)}${level === 10 ? `<circle cx="16" cy="4" r="6" fill="${CORAL}"/>` : ''}</g>`}
    ${voice === 'left' ? voiceAt(near(level) + 62, 74, 1) : voice === 'right' ? voiceAt(360 - near(level) - 62, 74, -1) : ''}${level === 10 || verdict === 'right' ? CONFETTI : ''}`, moving, heat);
}

/* The mock witness: the stand, the jury box, and a lawyer who slams the table ------------------ */

const PANEL = `<rect width="360" height="180" fill="#1a0b3d"/><path d="${each(5, i => `M${6 + i * 80} 0h26v150h-26z`)}" fill="#2c1560"/><path d="${each(5, i => `M${9 + i * 80} 0v150`)}" stroke="#4a2a94" stroke-width="2"/><path d="M0 0h360v12H0z" fill="${NIGHT}"/>`;
const lamp = (x, color) => `<path d="M${x}-70L${x - 130} 180H${x + 130}Z" fill="${color}" opacity=".16"/>${glow(x, 74, 84, color, .3)}`;
const desk = (x, y, w, h, color = '#4a1f63', edge = AMBER) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/><path d="M${x - 5} ${y}h${w + 10}" stroke="${edge}" stroke-width="5" stroke-linecap="round"/>`;
const SEAL = `<circle cx="180" cy="26" r="15" fill="none" stroke="${GOLD}" stroke-width="2.6"/><path d="M180 16v18M170 20h20M170 20l-4 9h8zM190 20l-4 9h8zM174 35h12" fill="none" stroke="${GOLD}" stroke-width="2.2" stroke-linejoin="round"/>`;
const stand = (witness, lawyer, voice, heat) => scenery('stand', `${PANEL}${lamp(58, AMBER)}${lamp(302, PINK)}${SEAL}
    ${bust(cast('Judge'), 184, 108, .42)}${desk(140, 102, 84, 48, '#2a1358', VIOLET)}${as(voice === 'left' ? 'speaks' : 'heeds', bust(cast(witness), 58, 158, .84))}${bust(you(), 146, 170, .66)}${desk(-6, 152, 116, 34)}${as(voice === 'right' ? 'speaks' : 'heeds', bust(facing(cast(lawyer)), 296, 174, .98))}${desk(236, 162, 130, 24, '#5c1f58', PINK)}${voice === 'left' ? voiceAt(112, 80, 1) : voice === 'right' ? voiceAt(236, 80, -1) : ''}`, false, heat);

// Twelve jurors. Each one sits up while they follow you, and sinks back when they've lost the thread.
const BENCH = [['curls', '#6b3f2a', '#edbf98', '#7a35c9'], ['fade', '#1a1224', '#8a5436', '#1f9e78'], ['long', '#2b1b2f', '#d08f62', '#e0662f', GLASSES], ['part', '#b9b4c9', '#eebb95', '#2b6f9e', beard('#a59fb8')], ['bun', '#c0402f', '#f6d0b2', '#34407f'], ['curls', '#1a1224', '#a9693f', '#c93a78', GLASSES],
  ['waves', '#d9913a', '#f3c8a4', '#1f9e78'], ['crop', '#4a2f3d', '#c5855a', '#a8324a', beard('#4a2f3d')], ['bun', '#1e1538', '#b5784f', '#d99a1f'], ['curls', '#b9b4c9', '#e2ab84', '#2b6f9e'], ['long', '#1a1224', '#7a4a30', '#7a35c9'], ['part', '#c9a26a', '#f6d0b2', '#34407f', GLASSES]];
const juror = ([hair, color, skin, coat, extra], mood) => person({ skin, hair: HAIR[hair](color, '#ffffff40'), coat: knit(coat, '#ffffff30'), rim: VIOLET, mood, extra });
const seatAt = seat => [36 + seat % 6 * 57 + (seat > 5 ? 4 : 0), seat > 5 ? 162 : 94];
const juryBox = ({ level, was = level, talker, moving, heat }) => scenery('jury', `${PANEL}${lamp(180, level > 6 ? GOLD : '#5a48d8')}${[0, 1].map(row => `${BENCH.slice(row * 6, row * 6 + 6).map((look, i) => { const seat = row * 6 + i, up = seat < level, pose = on => on ? 'translate(0px,0px) rotate(0deg)' : `translate(0px,17px) rotate(${seat % 2 ? 9 : -9}deg)`, art = juror(look, up ? 'calm' : 'worried'); return `<g transform="translate(${seatAt(seat)})" style="--d:${-(seat * 7 % 10) / 2.6}s"><g class="shift juror ${up ? '' : 'lost-you'} ${up !== seat < was ? 'turned' : ''}" style="--was:${pose(seat < was)};--now:${pose(up)}">${as(seat === talker ? 'speaks hops' : '', bust(i > 2 ? facing(art) : art, 0, 0, .52))}</g></g>`; }).join('')}<path d="M0 ${row ? 154 : 86}h360v${row ? 26 : 44}H0z" fill="${row ? '#4a1f63' : '#2a1358'}"/><path d="M0 ${row ? 154 : 86}h360" stroke="${row ? AMBER : VIOLET}" stroke-width="4"/>`).join('')}${level === 12 ? CONFETTI : ''}`, moving, heat);

const rivalCounsel = scene => ['Ms. Voss', 'Mr. Stone'].find(name => !Object.values(scene.sides).some(([n]) => n === name));
function objecting(counsel, witness, moving) {
  const { skin } = CAST[counsel], sleeve = counsel === 'Ms. Voss' ? '#0f7c80' : '#1d2450';
  return scenery('objecting', `${PANEL}<path d="M262-60L-20 190H60ZM262-60L110 190H210ZM262-60L300 190H420Z" fill="#ff7a2f" opacity=".3"/>${glow(266, 74, 98, '#ff7a3d', .55)}${bust(cast(witness, 'rattled'), 40, 154, .74)}${bust(you('stern'), 112, 166, .8)}${desk(-6, 152, 156, 34)}
    <g class="papers" fill="#fff"><path d="M172 30l24-8 8 28-24 7zM330 44l22 9-9 28-22-9zM160 86l18 4-5 20-18-5z"/></g><g class="jump">${as('speaks', bust(facing(cast(counsel, 'shout')), 262, 178, 1.16))}</g>${desk(160, 150, 206, 36, '#5c2558', '#ff8a3d')}
    <g class="jump">${spark(196, 140, 24, '#ffe45c')}<path d="M206 150L180 148Q170 136 182 126L204 122 214 134Z" fill="${skin}"/><path d="M204 122L240 108 250 136 210 146Z" fill="${sleeve}"/><path d="M183 127l-3 18M191 125l-2 21" stroke="#5a2a2a" stroke-width="2" fill="none"/></g>`, moving);
}
const ruling = moving => scenery('ruling', `${PANEL}${rays(180, 70, 14, VIOLET, .16)}${glow(180, 70, 92, VIOLET, .4)}${as('speaks', bust(cast('Judge'), 172, 156, 1.02))}<g transform="translate(272 88) rotate(24)">${put(GAVEL_UP, 0, 0, 1.25)}</g>${desk(40, 144, 280, 40, '#2a1358', VIOLET)}<ellipse cx="256" cy="140" rx="24" ry="5" fill="#c0402f"/>`, moving);

const inTalks = (scene, r, more) => talks({ left: ALIENS[raceAt(scene, 'A', r.lines?.[r.at])], right: ALIENS[raceAt(scene, 'Q', r.lines?.[r.at])], trial: r.trial, ...more });
function meetingScene(r) { // while you listen and interpret, nothing here says how the line should go
  const scene = sceneOf(r), voice = lineOf(scene.id, r.lines[r.at]).who === 'Q' ? 'right' : 'left';
  return inCourt(scene) ? stand(scene.sides.A[0], scene.sides.Q[0], voice, heat(r)) : inTalks(scene, r, { voice, level: r.trial ? 5 : trustOf(r), heat: heat(r) });
}
function reactionScene(r) {
  const scene = sceneOf(r), moving = justNow(r); return inCourt(scene) ? juryBox({ level: r.level, was: r.was, talker: JURORS[r.reply?.who], moving, heat: heat(r) }) : inTalks(scene, r, { level: trustOf(r), was: r.sawTrust ?? r.was, felt: [hearer(r) === 'A' ? 'left' : 'right', r.streak ? 'glad' : 'cold'], moving, heat: heat(r) });
}
const objectionScene = r => objecting(rivalCounsel(sceneOf(r)), sceneOf(r).sides.A[0], justNow(r)), rulingScene = r => ruling(justNow(r));
const meetingLast = x => { const scene = scriptOf(x.n); return inCourt(scene) ? juryBox({ level: x.level, was: 6, moving: true }) : inTalks(scene, x, x.trial ? { verdict: x.turned == null ? 'right' : 'wrong', level: x.turned == null ? 8 : 1, was: 5, moving: true } : { level: x.level, was: 5, moving: true }); };

/* Steal the point: you and your worst self, face to face. The line between you moves toward whoever is losing ------------------ */

// rounds: true for each one you won. lead: how far ahead you are in this one. state: how the last call went.
const FACES = { '': ['ready', 'smug'], got: ['grin', 'rattled'], lost: ['hurt', 'winning'], won: ['winning', 'beaten'], beat: ['beaten', 'winning'] };
function duel({ foe = BOSS, rounds = [], of = 5, lead = 0, state = '', listens, moving, heat }) {
  const [mine, his] = FACES[state], ahead = rounds.filter(Boolean).length * 2 - rounds.length, now = Math.max(-42, Math.min(42, (ahead + lead) * 9)), won = rounds.filter(Boolean).length, lost = rounds.length - won;
  const edge = 'M208-4L190 82 171 94 152 184', gem = i => { const c = i < won ? GOLD : i >= of - lost ? RED : ''; return `<g transform="translate(${180 + (i - (of - 1) / 2) * gap} 164)"><path d="M0-10L9 0 0 10-9 0Z" fill="${c || '#ffffff22'}" stroke="${c ? '#fff' : '#fff9'}" stroke-width="1.6"/>${c ? '<path d="M0-10L3 0 0 10-9 0Z" fill="#fff" opacity=".3"/>' : ''}</g>`; }, gap = Math.min(28, 210 / of), wide = of * gap / 2 + 2;
  return scenery('duel', `<defs><clipPath id="myside"><path transform="translate(${now} 0)" d="${edge}H-60V-4Z"/></clipPath></defs><rect width="360" height="180" fill="${foe.dark}"/>${rays(300, 90, 16, foe.color, .24)}${glow(292, 70, 88, foe.color, .3)}<g class="rival ${listens ? 'heeds' : 'speaks'} ${state === 'got' ? 'shaken' : ''}">${bust(facing(cast(foe.face, his)), 284 + now / 3, 186, 1.18)}</g>
    <g clip-path="url(#myside)"><rect width="360" height="180" fill="#0a1450"/>${rays(64, 90, 16, CYAN, .16, .4)}${glow(70, 70, 88, '#2f6bff', .38)}<g class="${state === 'lost' ? 'shaken' : ''}">${bust(you(mine), 78 + now / 3, 190, 1.18)}</g></g>
    <g class="bolt" transform="translate(${now} 0)" fill="none"><path class="halo" d="${edge}" stroke="#ff8a9a" stroke-width="16" opacity=".28"/><path d="${edge}" stroke="#ffd7dc" stroke-width="8" opacity=".5"/><path d="${edge}" stroke="#fff" stroke-width="3.4"/></g>
    ${state === 'got' ? spark(208 + now, 96, 26, '#ffe45c') : state === 'lost' ? spark(154 + now, 100, 26, RED) : ''}<path d="M${180 - wide} 149H${180 + wide}L${190 + wide} 164 ${180 + wide} 179H${180 - wide}L${170 - wide} 164Z" fill="#0b0726" opacity=".84"/>${each(of, gem)}${state === 'won' ? CONFETTI : ''}`, moving, heat);
}

function duelScene(r) {
  const calls = callsSoFar(r), now = callNow(r), over = r.phase === 'card' && calls, rounds = r.fight.filter(x => x.calls.length === CALLS).map(x => tookRound(x.calls));
  return duel({ foe: foeOf(r), of: r.fight.length, rounds, lead: over ? 0 : 2 * wins(calls) - calls.length, state: over ? tookRound(calls) ? 'got' : 'lost' : now ? now.won ? 'got' : 'lost' : '', listens: r.phase === 'hear', moving: justNow(r) && (now || over), heat: heat(r) });
}

/* The docket: people wait, are heard and leave, while the files move across the bench ------------------ */

const WAITING = ['Nayeli', 'Don Beto', 'Karla', 'Memo', 'Doña Chela', 'Señor Tovar'];
function bench({ matters, now, lost = [], asking = true, moving, heat }) { // lost: whether something slipped in each matter that's done
  const folder = (color, loose) => `<path d="M0 0h16l4-5h20v28H0z" fill="${color}"/>${loose ? '<path d="M24-9l16 5-6 18-16-5z" fill="#fff"/>' : ''}`, all = matters.length, who = (i, mood) => cast(WAITING[(all ? setOf(matters[0]) + i : i) % WAITING.length], mood), hour = Math.min(now, 4);
  return scenery('bench', `${PANEL}${lamp(262, VIOLET)}${lamp(110, AMBER)}<rect x="24" y="20" width="52" height="46" rx="4" fill="${['#ff9a6b', '#7a8bff', '#6b5bff', '#e0489f', '#2a1488'][hour]}"/><circle cx="${32 + hour * 9}" cy="${50 - [0, 10, 16, 10, 0][hour]}" r="6" fill="${GOLD}"/><path d="M50 20v46M24 43h52M24 20h52v46H24z" fill="none" stroke="#120833" stroke-width="3"/>
    <circle cx="172" cy="26" r="15" fill="${NIGHT}" stroke="${CYAN}" stroke-width="2.6"/><path d="M172 26v-9M172 26l${[-7, -4, 0, 5, 7][hour]} ${[1, -5, -7, -5, 0][hour]}" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>${as(asking ? 'speaks' : 'heeds', bust(facing(cast('Judge')), 268, 122, .74))}${desk(204, 110, 162, 74, '#2a1358', VIOLET)}
    ${each(all - now - (now < all), i => put(folder('#ffb84d'), 208, 86 - i * 6, .9))}${each(Math.min(now, all), i => { const art = folder(lost[i] ? '#ff7d8a' : MINT, lost[i]); return i === now - 1 && moving ? slide(art, [236, 62], [316, 86 - i * 6]) : put(art, 316, 86 - i * 6, .98); })}
    ${now < all ? `${each(Math.max(0, all - now - 1), i => bust(who(now + 1 + i), 26 + i * 30, 176, .5, 'opacity=".7"'))}<g class="${moving ? 'stepup' : ''}">${as(asking ? 'heeds' : 'speaks', bust(who(now), 110, 172, .8))}</g>${bust(you(), 172, 178, .66)}${desk(76, 166, 70, 20)}` : bust(you('grin'), 140, 176, .84)}<g transform="translate(286 104) rotate(-60)">${put(GAVEL_UP, 0, 0, .55)}</g>`, moving, heat);
}
const mattersOf = lines => lines.filter(id => id.endsWith('q')).map(id => id.slice(0, -1)), slipped = (lines, missed) => mattersOf(lines).map(key => !!(missed[key + 'q']?.length || missed[key + 'a']?.length));
const benchScene = r => bench({ matters: mattersOf(r.lines), now: r.phase === 'meet' ? 0 : Math.floor(r.at / 2), lost: slipped(r.lines, r.missed), asking: r.at % 2 === 0, moving: justNow(r) && r.phase === 'hear' && r.at > 0 && r.at % 2 === 0, heat: heat(r) });
const benchLast = x => { const ids = Object.keys(x.lines); return bench({ matters: mattersOf(ids), now: ids.length / 2, lost: slipped(ids, x.lines), moving: true }); };

/* Simultaneous: the speaker's words run across the room, and your place in them is your décalage ------------------ */

function booth({ pace, lag = null, kept = null, range = RANGE, moving }) {
  const quick = PACES.indexOf(pace) + 1 || 2, x = s => 112 + Math.min(s, 9) * 23, at = lag ?? 4;
  return scenery('booth', `${PANEL}${lamp(54, PINK)}${lamp(x(4), CYAN)}${as('speaks', bust(cast('Mr. Okafor', 'ready'), 54, 160, .92))}${desk(-6, 150, 104, 36, '#5c1f58', PINK)}${each(quick, i => `<path d="M${104 + i * 9} ${74 - i * 5}q${6 + i * 2} ${8 + i * 5} 0 ${16 + i * 10}" fill="none" stroke="${PINK}" stroke-width="4" stroke-linecap="round" opacity="${1 - i * .13}"/>`)}
    ${kept == null ? '' : bubble(x(at) > 230 ? x(at) - 84 : x(at) + 84, 52, kept, x(at) > 230 ? 1 : -1)}${slide(bust(you(kept == null || kept > .7 ? 'ready' : 'worried'), 0, 0, .78), [x(4), 150], [x(at), 150])}
    <path d="M104 150H360V180H104Z" fill="${NIGHT}"/><rect x="${x(range[0])}" y="152" width="${x(range[1]) - x(range[0])}" height="24" rx="8" fill="${MINT}" opacity=".4"/><path d="M${x(0)} 164H352" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-dasharray="${26 - quick * 2} 13" opacity=".85"/>`, moving);
}
const boothScene = r => booth({ pace: r.pace || simSet().pace });
function boothLast(s) { const timed = s.lag.map(l => l.s).filter(t => t != null).sort((a, b) => a - b); return booth({ pace: s.pace, lag: timed.length ? timed[timed.length >> 1] : null, kept: (s.of - s.lost) / s.of, moving: true }); }

/* The note-taking gym: you at a desk by lamplight, and a pad of notes ------------------ */

const notepad = sheet => scenery('notepad', `${PANEL}${lamp(70, AMBER)}${lamp(300, CYAN)}${bust(you(), 74, 160, .95)}${as('speaks', bust(facing(cast(sheet.lines[0][0] === 'Q' ? 'Ms. Hart' : 'Doña Chela', 'calm')), 306, 160, .9))}${desk(-6, 146, 372, 40, '#5c1f58', PINK)}
    <g transform="translate(140 60) rotate(-4)"><path d="M0 0h104v104H0z" fill="#fff"/><path d="M10 0v104" stroke="${CORAL}" stroke-width="2"/>${each(9, i => `<circle cx="${10 + i * 10.5}" cy="0" r="3" fill="${NIGHT}"/>`)}${['3:15 → $', '✗ no', '≈ 2 d <'].map((t, i) => `<text x="20" y="${30 + i * 26}" font-size="17" font-weight="700" fill="#2743e6">${esc(t)}</text>`).join('')}</g><path d="M214 146l34-40 7 6-34 40-11 5z" fill="${GOLD}"/>`);

/* Sight translation: a clerk's window at night, a listener, and the clock ------------------ */

function counter({ who = 'Q', alien, used = 0, kept = null, moving }) {
  const turn = Math.min(360, used / SIGHT * 360), late = used > SIGHT, ink = who === 'Q' ? '#2f5bff' : CORAL;
  return scenery('counter', `<rect width="360" height="180" fill="#0c1040"/><path d="M0 0h360v14H0z" fill="${NIGHT}"/><path d="${each(6, i => `M${i * 64 + 4} 14h56v112h-56z`)}" fill="#151b66"/><path d="M0 126h360" stroke="${CYAN}" stroke-width="3" opacity=".7"/>${lamp(100, CYAN)}${lamp(296, AMBER)}
    <g transform="translate(212 40)"><circle r="25" fill="${NIGHT}" stroke="${late ? CORAL : CYAN}" stroke-width="4"/><path d="M0-19v4M0 15v4M-19 0h4M15 0h4" stroke="#fff" stroke-width="2.6"/><path class="hand" style="--turn:${turn}deg" d="M0 0V-14" stroke="${late ? CORAL : GOLD}" stroke-width="4" stroke-linecap="round"/><circle r="3.5" fill="#fff"/></g>
    ${bust(you(), 100, 172, .98)}${kept == null ? `<g transform="translate(128 106) rotate(-6)"><path d="M0 0h44v54H0z" fill="#fff"/><path d="M7 11h30M7 20h30M7 29h22M7 38h28" stroke="${ink}" stroke-width="3" stroke-linecap="round"/></g>` : ''}${as('speaks', alien ? put(facing(alien.draw()), 226, 34, .84) : bust(facing(cast(who === 'Q' ? 'Doña Chela' : 'Ms. Hart', 'calm')), 290, 174, .98))}${kept == null ? '' : bubble(196, 112, kept, 1)}<path d="M0 162h360v20H0z" fill="#4a1f63"/><path d="M0 162h360" stroke="${AMBER}" stroke-width="5"/>`, moving);
}
const counterScene = r => counter({ who: scriptOf(r.now.n).who, alien: ALIENS[listenerOf(scriptOf(r.now.n))] }), counterLast = x => { const s = scoreRun(x); return counter({ who: scriptOf(x.n).who, alien: ALIENS[listenerOf(scriptOf(x.n))], used: x.used, kept: (s.of - s.lost) / s.of, moving: true }); };

/* The runaway lawyer: a new place for every level, through one long night ------------------ */

const COLUMN = '<path d="M-13 0h26v8h-26zM-9 8H9v100H-9zM-13 108h26v8h-26z"/>', TREE = '<path d="M-4 0h8v-34h-8z" fill="#1c0f52"/><circle cy="-52" r="25" fill="#0f8f8a"/><circle cx="-15" cy="-38" r="15" fill="#17b78a"/>';
const house = (x, w, h, color, light = GOLD) => `<rect x="${x}" y="${152 - h}" width="${w}" height="${h}" fill="${color}"/>${each(Math.floor(h / 26), row => each(Math.floor(w / 20), i => (row * 3 + i * 5 + x) % 4 ? `<rect x="${x + 7 + i * 20}" y="${162 - h + row * 24}" width="8" height="12" rx="1.5" fill="${light}" opacity=".85"/>` : ''))}`;
const dusk = (a, b) => `<defs><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="M0 0h360v180H0z" fill="url(#dusk)"/>`;
const PLACES = [
  () => `${dusk('#5a2bd0', '#ff6fa8')}<path d="M0 0h360v26H0z" fill="#34148f"/><g fill="#7f4be8">${each(5, i => put(COLUMN, 20 + i * 80, 26))}</g>`,
  () => `${dusk('#3a1fb0', '#ff8a7a')}<path d="M180 6L320 48H40z" fill="#8f5bf0"/><path d="M46 48h268v10H46z" fill="#5a2bd0"/><g fill="#a574ff">${each(6, i => put(COLUMN, 62 + i * 47, 58, .8))}</g><path d="M30 146h300v8H30z" fill="#5a2bd0"/>`,
  () => `${dusk('#1f1a8f', '#4fc3c9')}<circle cx="304" cy="32" r="16" fill="#fff3c4"/>${glow(304, 32, 34, '#fff3c4', .2)}${[24, 118, 212, 330].map((x, i) => put(TREE, x, 154, i % 2 ? .95 : 1.25)).join('')}`,
  () => `${dusk('#4a1fa8', '#ff7a5c')}${house(0, 66, 124, '#a8327f')}${house(72, 50, 88, '#5a3fd0', CYAN)}${house(128, 68, 138, '#d1487a')}${house(202, 54, 100, '#2f7fb8', CYAN)}${house(262, 98, 126, '#7a35c9')}`,
  () => `${dusk('#7a2fb8', '#ff9a6b')}<circle cx="180" cy="112" r="40" fill="#ffe08a"/><path d="M0 120h360v60H0z" fill="#3a2bb0"/><g fill="none" stroke="#2a0f5e"><path d="M66 154V24M294 154V24" stroke-width="10"/><path d="M-20 60Q30 120 66 26 180 190 294 26 330 120 380 60" stroke-width="4"/><path d="M100 80v72M136 108v44M180 118v34M224 108v44M260 80v72" stroke-width="2"/></g>`,
  () => `${dusk('#2a48d8', '#c96fff')}<path d="M0 60h72v22h72v22h72v22h72v22h72v32H0z" fill="#5a2bd0"/><path d="M0 60h72v22h72v22h72v22h72v22h72" fill="none" stroke="${CYAN}" stroke-width="3"/><path d="M0 28L300 128" stroke="${PINK}" stroke-width="5" stroke-linecap="round"/><path d="M36 40v26M108 64v24M180 88v22M252 112v20" stroke="${PINK}" stroke-width="3.5"/>`,
  () => `${dusk('#1a1080', '#d13f9a')}${STARS}${house(0, 80, 110, '#3a22a8', PINK)}${house(92, 60, 134, '#4a2bc0', CYAN)}${house(280, 80, 120, '#3a22a8')}<g transform="translate(222 92)"><path d="M0 30l18-26h62l20 26h20v32H-8V34z" fill="${GOLD}"/><path d="M24 10h22v20H10zM52 10h24l14 20H52z" fill="#7be8ff"/><path d="M38-6h26v10H38z" fill="#fff"/><path d="M-8 44h128" stroke="#120833" stroke-width="4" stroke-dasharray="7 7"/><circle cx="18" cy="62" r="12" fill="#120833"/><circle cx="92" cy="62" r="12" fill="#120833"/><path d="M50 36h22v24H50z" fill="#ffe08a" stroke="#120833" stroke-width="2"/></g>`,
];
const chase = (level, pace, heat) => scenery('chase', `${PLACES[Math.min(level, PLACES.length) - 1]()}<path d="M0 153h360v27H0z" fill="#120833"/><path d="M0 153h360" stroke="${CYAN}" stroke-width="3"/><svg x="60" y="12" width="222" height="157" viewBox="0 0 240 170">${runner(pace)}</svg>`, !!heat, heat);
const chaseScene = r => chase(levelOf(r.at), r.phase === 'talk' && paceOf(r.at), r.phase === 'talk' ? heat(r).trim() : '');
