// The aliens and the people, drawn for this app. Each is a head and shoulders in a 160 by 160 box, turned toward the right, with the light in front, the shadow behind and a bright edge along the back.
// .talk is the part that moves while they speak. facing() turns anyone the other way.
const facing = art => `<g transform="translate(160 0) scale(-1 1)">${art}</g>`;

/* Moods: the brows [back, front] of each eye, how open the eyes are, the mouth, and how far the head tips ------------------ */

const LIP = d => `<path class="lip" d="${d}"/>`;
const GRIN = '<path d="M84 85Q97 90 109 81 108 97 96 98 87 97 84 85Z" fill="#3b0b20"/><path d="M84 85Q97 90 109 81L108 86Q97 94 86 90Z" fill="#fff"/>';
const MOODS = {
  ready: { eyes: 'open', brows: [49, 51, 51, 49], mouth: LIP('M88 91Q97 94 105 88') },
  calm: { eyes: 'open', brows: [50, 48, 48, 50], mouth: LIP('M88 91Q97 95 105 89') },
  stern: { eyes: 'half', brows: [48, 54, 54, 50], mouth: LIP('M88 92Q97 90 105 92') },
  smug: { eyes: 'half', brows: [44, 53, 56, 53], mouth: `${LIP('M86 92Q98 97 107 85')}<path class="crease" d="M108 82q3 3 0 6"/>`, tip: -4 },
  grin: { eyes: 'open', brows: [48, 53, 55, 49], mouth: '<path d="M86 87Q97 92 108 83 105 96 96 96 88 95 86 87Z" fill="#fff"/>', tip: -3 },
  winning: { eyes: 'joy', brows: [43, 50, 50, 44], mouth: GRIN, tip: -7 },
  rattled: { eyes: 'wide', brows: [52, 45, 45, 51], mouth: '<path d="M87 88Q97 84 106 88L104 96Q96 92 89 96Z" fill="#fff"/><path d="M88 92Q97 88 105 92M93 87v7M98 86v7M102 87v7" stroke="#1b1228" stroke-width="1.4" fill="none"/>', tip: 3 },
  worried: { eyes: 'open', brows: [53, 47, 47, 52], mouth: LIP('M88 93Q97 88 105 92') },
  hurt: { eyes: 'shut', brows: [48, 56, 56, 49], mouth: LIP('M88 92l5-3 5 3 4-3 4 2'), tip: 8 },
  beaten: { eyes: 'shut', brows: [55, 48, 48, 54], mouth: LIP('M89 95Q97 88 105 94'), tip: 12 },
  shout: { eyes: 'open', brows: [46, 57, 57, 47], mouth: '<path d="M87 84Q97 80 107 83L104 99Q96 103 89 99Z" fill="#3b0b20"/><path d="M88 85Q97 81 106 84L105 88Q97 85 89 89Z" fill="#fff"/>', tip: 5 },
};
const LIDS = { open: [7, 6.5, 4.1], half: [3.5, 6, 3.9], wide: [9, 8, 2.6] };
function eye(x, w, eyes, iris) {
  const y = 62, l = x - w, r = x + w, [up, down, ball] = LIDS[eyes] || [];
  if (!ball) return `<path class="lid" d="M${l} ${eyes === 'joy' ? y + 2 : y}Q${x} ${eyes === 'joy' ? y - 7 : y + 6} ${r} ${eyes === 'joy' ? y + 2 : y}"/>`;
  return `<path d="M${l} ${y}Q${x} ${y - up} ${r} ${y - 1} ${x} ${y + down} ${l} ${y}Z" fill="#fff"/><circle cx="${x + 1.5}" cy="${y - .5}" r="${ball}" fill="${iris}"/><path class="lid" d="M${l - 1.5} ${y}Q${x} ${y - up - 1.5} ${r + 1} ${y - 1.5}"/>`;
}

/* People ------------------ */

const DARK = '#1b1228';
function person({ skin, hair, coat, rim = '#ff8a4c', iris = '#2a160e', brow = DARK, mood = 'ready', extra = '' }, now = mood) {
  const { eyes, brows: [a, b, c, d], mouth, tip = 0 } = MOODS[now], [back, top] = hair, head = art => `<g transform="rotate(${tip} 80 110)">${art}</g>`;
  return `${head(back)}<path d="M66 84L62 116 82 150 102 116 97 98Z" fill="${skin}"/><path d="M66 84L64 114Q84 122 98 106L97 98 86 106Z" fill="#1d0b4a" opacity=".5"/>${coat}<path d="M8 160Q10 126 48 118" fill="none" stroke="${rim}" stroke-width="3" stroke-linecap="round"/>
  ${head(`<path d="M58 40C58 20 104 16 110 40L112 54 109 60 114 73 107 91 97 105 86 106 66 93 60 74Z" fill="${skin}"/><path d="M58 40C58 30 68 23 80 21Q74 40 78 56L86 72 76 82 89 106 86 106 66 93 60 74Z" fill="#1d0b4a" opacity=".5"/><path d="M61 58Q50 54 52 66T63 78Z" fill="${skin}"/><path d="M52 66Q53 76 62 78L67 93 86 106" fill="none" stroke="${rim}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="crease" d="M101 60L107 76 98 78"/><g class="eyes">${eye(83, 9.5, eyes, iris)}${eye(103.5, 5, eyes, iris)}</g><path d="M73 ${a}L92 ${b}M99 ${c}L110 ${d}" stroke="${brow}" stroke-width="4.6" stroke-linecap="round"/><g class="talk">${mouth}</g>${top}${extra}`)}`;
}
const shine = (d, color) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/>`;
// Hair, each with the part behind the head and the part in front.
const HAIR = {
  swept: (c, s) => [`<path d="M70 14L26 26 42 34 18 48 40 52 22 72 46 70 44 92 66 80Z" fill="${s}"/>`, `<path d="M110 42Q112 18 84 9 54 4 40 28L26 26 40 40 34 54 50 50 52 62 58 56 62 72 66 56Q66 44 82 36L98 42 104 32Z" fill="${c}"/>${shine('M104 32Q84 18 50 34M98 42Q80 28 54 46M92 14Q66 10 46 26', s)}`],
  spikes: (c, s) => ['', `<path d="M111 44Q118 28 104 22L108 12 92 16 88 6 76 14 64 8 60 20 46 24 52 34 46 46 56 50 58 62 64 58Q64 46 74 40L82 44 88 36 98 42 102 36Z" fill="${c}"/>${shine('M96 24Q80 18 64 28M88 30Q76 28 66 36', s)}`],
  blade: (c, s) => [`<path d="M40 18L30 108 66 100 72 30Z" fill="#120b22"/>`, `<path d="M112 46Q116 14 82 10 42 8 40 44L34 112 62 98 60 62Q74 58 80 36L92 48 112 46Z" fill="${c}"/>${shine('M100 24Q70 14 52 40L46 88', s)}`],
  bun: (c, s) => [`<circle cx="46" cy="24" r="17" fill="${s}"/>`, `<path d="M111 44Q114 14 82 12 48 12 48 48L50 66 60 58Q66 42 88 36 104 34 111 44Z" fill="${c}"/>${shine('M98 22Q72 18 56 44', s)}`],
  waves: (c, s) => [`<path d="M66 16Q28 20 34 60T26 110Q42 124 68 112Z" fill="${s}"/>`, `<path d="M112 46Q118 16 86 10 46 6 42 46 46 70 36 88 44 108 56 104 66 90 60 72 58 60 70 52 90 48 94 32 100 46 112 46Z" fill="${c}"/>${shine('M98 20Q64 14 54 44 54 66 46 86', s)}`],
  crop: (c, s) => ['', `<path d="M110 40L112 24 98 14Q70 6 54 20 46 32 52 54L58 62 64 56 64 44Q80 34 110 40Z" fill="${c}"/>${shine('M100 22Q78 14 60 28', s)}`],
  part: (c, s) => ['', `<path d="M111 44Q120 22 100 12L80 8Q52 8 48 34L52 58 58 64 64 56 66 44Q78 44 90 30 98 40 111 44Z" fill="${c}"/>${shine('M104 24Q84 16 60 30M88 30Q74 30 62 40', s)}`],
  curls: (c, s) => ['', `<g fill="${c}"><circle cx="54" cy="46" r="12"/><circle cx="54" cy="30" r="13"/><circle cx="68" cy="18" r="13"/><circle cx="86" cy="15" r="13"/><circle cx="101" cy="23" r="12"/><circle cx="107" cy="35" r="7"/><path d="M56 30H104V38Q78 34 64 54H54Z"/></g><g fill="none" stroke="${s}" stroke-width="2.6" stroke-linecap="round"><path d="M60 22q6-7 13-3M80 13q7-5 13 1M50 38q3-7 9-6"/></g>`],
  long: (c, s) => [`<path d="M70 12Q34 14 36 60L28 124Q46 132 72 116Z" fill="${s}"/>`, `<path d="M112 46Q116 14 84 10 44 8 42 48L36 118 52 122 62 100 60 62Q80 56 86 34 96 44 112 46Z" fill="${c}"/>${shine('M98 20Q66 14 54 44L48 106', s)}`],
  tied: (c, s) => [`<path d="M52 34Q24 30 22 58T10 92Q34 92 42 70L58 54Z" fill="${s}"/>`, `<path d="M111 44Q114 14 82 12 48 12 48 46L52 64 60 58Q66 40 88 36 104 34 111 44Z" fill="${c}"/>${shine('M98 22Q72 18 58 40', s)}`],
  fade: (c, s) => ['', `<path d="M110 38Q110 18 88 14 58 10 54 34L56 60 63 56 65 42Q84 30 110 38Z" fill="${c}"/><path d="M54 40L56 60 63 56 64 42Z" fill="${s}"/>`],
};
// Clothes.
const suit = (coat, lapel, tie, shirt = '#f3f1ff') => `<path d="M8 160Q10 126 48 118L64 108 82 148 100 108 114 120Q146 128 150 160Z" fill="${coat}"/><path d="M63 111L82 142 101 110 104 160H76Z" fill="${shirt}"/>${tie ? `<path d="M80 128L90 126 98 160H82Z" fill="${tie}"/>` : ''}<path d="M58 100L44 126 74 160H88L70 128 68 104Z" fill="${lapel}"/><path d="M98 104L114 122 106 160H98L100 124Z" fill="${lapel}"/>`;
const knit = (color, neck, more = '') => `<path d="M8 160Q10 126 48 118L64 110Q82 132 100 110L112 118Q146 126 150 160Z" fill="${color}"/><path d="M60 111Q82 142 104 111L110 116Q84 154 52 116Z" fill="${neck}"/>${more}`;
const ROBE = '<path d="M4 160Q8 122 48 116L64 108 100 108 114 118Q150 124 154 160Z" fill="#150c2e"/><path d="M48 116L64 108 76 160H40Z" fill="#2b1b57"/><path d="M114 118L100 108 96 160H122Z" fill="#2b1b57"/><path d="M66 110L82 132 98 110 92 140H76Z" fill="#fff"/>';
// What someone wears on the face.
const GLASSES = '<g fill="#ffffff24" stroke="#ffc83d" stroke-width="3"><rect x="71" y="53" width="24" height="19" rx="8"/><rect x="98" y="53" width="14" height="19" rx="6"/><path d="M95 61h3M71 61l-12-1"/></g>';
const beard = c => `<path d="M62 78L68 94 86 107 97 106 108 90Q102 84 97 84 88 84 84 90 74 88 70 76Z" fill="${c}"/><path d="M88 92Q97 95 104 90" fill="none" stroke="#f0c0b0" stroke-width="3" stroke-linecap="round"/>`, STUBBLE = '<path d="M64 80L68 94 86 106 97 105 107 91Q97 99 86 95 74 92 70 78Z" fill="#1d0b4a" opacity=".35"/>';
const earring = c => `<circle cx="57" cy="82" r="4" fill="${c}"/>`;
const headset = (c, cup) => `<path d="M56 58Q46 6 90 8" fill="none" stroke="${c}" stroke-width="6.5" stroke-linecap="round"/><rect x="47" y="52" width="17" height="27" rx="8" fill="${c}"/><rect x="51" y="57" width="9" height="17" rx="4.5" fill="${cup}"/><path d="M57 78Q62 96 84 97" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/><circle cx="85" cy="97" r="3.6" fill="${c}"/>`;

const PINK = '#ff3d9a', AMBER = '#ffa94d', CYAN = '#2fe0ff', VIOLET = '#b18cff', RED = '#ff2d46';
const CAST = {
  You: { skin: '#d18d63', hair: HAIR.spikes('#231634', '#5a48a8'), coat: suit('#2743e6', '#4b69ff', ''), rim: CYAN, extra: headset('#ffc83d', '#d98a00') },
  // Your nemesis: you, gone wrong. The same face, hair and headset, in blood red and black, with a scar.
  Rival: { skin: '#c98b74', hair: HAIR.spikes('#1a060d', '#ff2d46'), coat: suit('#23080f', '#a30f2a', '', '#0d0407'), rim: RED, iris: '#ff1f3d', mood: 'smug', extra: `${headset(RED, '#3a0610')}<path d="M88 43L83 54M81 69L78 78" stroke="#fff0ea" stroke-width="2.8" stroke-linecap="round"/>` },
  Buzz: { skin: '#e9b48c', hair: HAIR.crop('#ff7a2f', '#ffc08a'), coat: suit('#d9b800', '#ffe14d', '', '#20242e'), rim: '#ffc83d', iris: '#1f6b4a', brow: '#a8431a', mood: 'grin', extra: headset('#20242e', '#ffe14d') + '<path d="M66 40L108 34 110 44 90 48 86 43 82 49 66 48Z" fill="#20242e"/><path d="M70 42L82 40M92 40l12-2" stroke="#7bf0ff" stroke-width="3" stroke-linecap="round"/>' },
  Penny: { skin: '#8f5a3c', hair: HAIR.curls('#6a2fd0', '#b18cff'), coat: suit('#0f8f7f', '#1fc9ae', ''), rim: '#4ff0b8', mood: 'calm', extra: headset('#4ff0b8', '#0c4a40') + earring('#ffc83d') },
  Velvet: { skin: '#d9a07c', hair: HAIR.part('#2a1140', '#7a4ab8'), coat: suit('#5b1d8f', '#8a3fd0', '#ffc83d', '#1a0b2e'), rim: VIOLET, iris: '#5b2d7a', mood: 'smug', extra: headset('#c98bff', '#3a1266') + '<path d="M85 84Q92 78 97 82 102 78 109 81 104 86 97 84 91 88 85 84Z" fill="#2a1140"/>' },
  Amy: { skin: '#e4ecff', hair: HAIR.long('#f4f8ff', '#9fc4ff'), coat: suit('#17324f', '#2f6a9c', '', '#bfe4ff'), rim: '#9ff0ff', iris: '#18b8d8', brow: '#6f8db8', mood: 'smug', extra: headset('#9ff0ff', '#17324f') },
  Quill: { skin: '#f1d6df', hair: HAIR.swept('#dfe4f7', '#8d93b8'), rim: PINK, iris: '#c0125f', brow: '#3a3350', mood: 'smug',
    coat: `<path d="M6 160Q12 122 52 114L62 104 98 108 112 118Q144 126 150 160Z" fill="#2a1850"/><path d="M6 160Q12 122 52 114L56 160Z" fill="#170b33"/><path d="M66 116L82 160H104L98 112Z" fill="#f2f0ff"/><path d="M80 120L94 118 100 160H86Z" fill="#d81b6f"/><path d="M52 98L44 128 80 160H92L66 124 66 100Z" fill="#3a2168"/><path d="M52 98L44 128 48 131 58 101Z" fill="${PINK}"/><path d="M100 104L112 122 106 160H100L98 122Z" fill="#3a2168"/><g transform="translate(57 136) rotate(24)"><path d="M0 14Q-6-2 6-14 12 0 2 10Z" fill="#dfe4f7"/><path d="M0 17Q1 4 5-10" stroke="#8d93b8" stroke-width="1.4" fill="none"/></g>`,
    extra: `<path d="M50 60L62 56 64 72 54 78Z" fill="#c9cfe8"/><circle cx="57" cy="66" r="3" fill="${PINK}"/><path d="M58 76Q64 92 82 95" fill="none" stroke="#c9cfe8" stroke-width="2.6" stroke-linecap="round"/><circle cx="83" cy="95" r="2.8" fill="${PINK}"/>` },
  Judge: { skin: '#a9693f', hair: HAIR.waves('#cfcadd', '#8f88a5'), coat: ROBE, rim: VIOLET, brow: '#5d5670', mood: 'stern' },
  // The people who testify
  'Doña Chela': { skin: '#d08f62', hair: HAIR.bun('#cfcadd', '#8f88a5'), coat: knit('#7a35c9', '#a964f2'), rim: AMBER, brow: '#8f88a5', mood: 'calm', extra: GLASSES + earring('#ff5d7a') },
  'Don Beto': { skin: '#bd7b50', hair: HAIR.part('#b9b4c9', '#837c9a'), coat: knit('#2b6f9e', '#4fa3d6', '<path d="M82 136v24" stroke="#1d4f73" stroke-width="3"/>'), rim: AMBER, brow: '#6d6684', mood: 'calm', extra: beard('#a59fb8') },
  Nayeli: { skin: '#cf8d61', hair: HAIR.tied('#2b1b2f', '#5b3a63'), coat: knit('#f0ecff', '#c9bff0', '<path d="M66 134v26M98 134v26" stroke="#c9bff0" stroke-width="4"/>'), rim: AMBER, mood: 'ready', extra: '<path d="M48 46Q46 12 84 11 112 14 111 42 100 32 84 34 62 38 58 56Z" fill="#ff5d4a"/><path d="M50 40L30 44 34 60 52 52Z" fill="#d63f1e"/>' },
  Memo: { skin: '#c5855a', hair: HAIR.curls('#2a1a2c', '#5b3a63'), coat: knit('#1f9e78', '#4fd6a8'), rim: AMBER, mood: 'worried', extra: beard('#2a1a2c') },
  Karla: { skin: '#e2ab84', hair: HAIR.long('#5b2538', '#8a3d56'), coat: knit('#34407f', '#5a6bc4', '<path d="M34 130l12-4 4 12-12 5z" fill="#ffc83d"/>'), rim: AMBER, mood: 'worried' },
  'Señor Tovar': { skin: '#b5784f', hair: HAIR.crop('#a7a1b5', '#d8d3e6'), coat: knit('#a8324a', '#e0607a'), rim: AMBER, brow: '#6d6684', mood: 'stern', extra: GLASSES },
  // The lawyers
  'Ms. Hart': { skin: '#f3c8a4', hair: HAIR.waves('#d9913a', '#a8642a'), coat: suit('#2b2f6e', '#4148a0', ''), rim: PINK, iris: '#2e6b4f', mood: 'smug', extra: earring('#ffc83d') },
  'Mr. Crane': { skin: '#edbf98', hair: HAIR.part('#6b3f2a', '#9c6440'), coat: suit('#4a4668', '#6b6690', '#ff5d4a'), rim: PINK, iris: '#31506e', mood: 'stern', extra: STUBBLE },
  'Ms. Voss': { skin: '#eeb491', hair: HAIR.blade('#1e1538', '#6d5bd0'), coat: suit('#0f7c80', '#17a7a5', ''), rim: PINK, iris: '#0d5c63', mood: 'stern', extra: '<path d="M60 80l-4 12 7-1z" fill="#ffc83d"/>' },
  'Mr. Stone': { skin: '#e8b48e', hair: HAIR.crop('#d9d6e8', '#a7a1c0'), coat: suit('#1d2450', '#343e85', '#ffc83d'), rim: PINK, iris: '#33608a', brow: '#7d778f', mood: 'smug' },
  'Mr. Okafor': { skin: '#8a5436', hair: HAIR.fade('#1a1224', '#6d6684'), coat: suit('#6b1f4a', '#96356c', '#ffc83d'), rim: PINK, mood: 'calm', extra: beard('#1a1224') },
  'Ms. Lind': { skin: '#f6d0b2', hair: HAIR.blade('#d8432f', '#ff8a6b'), coat: suit('#241a3d', '#42306b', ''), rim: PINK, iris: '#3b6b3a', brow: '#8f2a1c', mood: 'smug', extra: GLASSES },
};
const cast = (name, mood) => person(CAST[name] || CAST[lookOf(name)], mood);
// Someone from a book has no drawing of their own, so they borrow one, always the same.
const lookOf = name => { const names = Object.keys(CAST).filter(n => !['You', 'Rival', 'Judge'].includes(n)); return names[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % names.length]; };

/* The aliens. Each kind trains one kind of detail (KINDS in stats.js) ------------------ */

// mood: how the talks are going, from cold to glad.
const ALIENS = {
  Veshi: { kind: 't', hint: 'Proud and sarcastic. Keep the sting.', pitch: .97, glad: ['The Veshi raise their crest. From them, that’s a hug.', 'The Veshi yawn, which means you were perfect.'],
    draw: mood => `<path d="M62 60L4 22 36 56 10 60 44 76Z" fill="#8a1238"/><path d="${mood === 'glad' ? 'M56 54L8 4 52 26 52-10 78 24 98-8 98 36Z' : 'M56 54L18 12 54 32 58 2 78 28 94 2 98 36Z'}" fill="#ff4d6d"/><path d="M8 160L20 128 58 116 64 100H100L104 118 144 132 152 160Z" fill="#3b0f3a"/><path d="M20 128L58 116 74 160H14Z" fill="#5c1750"/><path d="M14 132L2 118 34 112 58 116ZM144 134L156 122 128 116 104 118Z" fill="#ffb02e"/>
      <path d="M54 44Q60 24 92 28L112 44 118 58 110 62 116 78 104 100 90 112 76 104 56 82Z" fill="#e0294f"/><path d="M54 44Q60 24 78 27L70 50 82 74 74 88 90 112 76 104 56 82Z" fill="#5a0838" opacity=".55"/><path d="M82 30L92 50 112 46 92 28Z" fill="#ff7b8f"/><path d="M56 82L44 96 70 98ZM76 104L74 120 92 111Z" fill="#8a1238"/>
      <g class="eyes"><path d="M72 58L96 66 90 72 76 70ZM102 66L114 60 112 68 104 71Z" fill="#ffe45c"/><path d="M85 62l3 9M108 62l1 8" stroke="#1b0412" stroke-width="3.4" stroke-linecap="round"/></g><path d="${mood === 'glad' ? 'M68 54L96 58M102 57L117 54' : mood === 'cold' ? 'M66 50L98 66M102 65L118 52' : 'M68 52L98 63M102 62L117 55'}" stroke="#6d0a2b" stroke-width="5" stroke-linecap="round"/><path class="talk lip" d="${mood === 'cold' ? 'M84 97Q98 86 110 94' : 'M82 94Q98 97 111 84'}"/><path d="M96 92l2 7 4-8" fill="#fff"/><path d="M56 82L76 104 90 112M8 160L20 128 56 117" fill="none" stroke="#ffb02e" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>` },
  Orrun: { kind: 'm', hint: 'Long, winding sentences. Hold on to all of it.', pitch: .84, glad: ['The Orrun bow all the way down, one ring at a time.', 'The Orrun thank you. It takes them a while.'],
    draw: mood => `${[[136, 58, '#1f3fae'], [120, 48, '#3f7bff'], [105, 38, '#1f3fae']].map(([y, w, c]) => `<path d="M${80 - w} ${y}Q80 ${y + 16} ${80 + w} ${y}V${y + 11}Q80 ${y + 27} ${80 - w} ${y + 11}Z" fill="${c}"/>`).join('')}<path d="M48 10Q74-8 104 8L122 34 116 72 96 100 64 96 46 64Z" fill="#6fb0ff"/><path d="M48 10Q58 0 72 0L60 34 72 62 62 82 66 97 46 64Z" fill="#1a1a78" opacity=".5"/><path d="M48 10L30 0 40 26ZM104 8L126-6 118 28Z" fill="#2fe0ff"/>
      <g class="eyes"><path d="M74 44Q84 30 94 44 84 58 74 44ZM102 44Q109 32 116 43 110 56 102 44Z" fill="#071235"/><circle cx="87" cy="41" r="3.4" fill="#b8fff2"/><circle cx="111" cy="41" r="2.6" fill="#b8fff2"/></g><path d="${mood === 'cold' ? 'M70 28L94 35M101 35L117 28' : mood === 'glad' ? 'M70 29Q82 20 93 27M101 27Q110 21 118 29' : 'M68 32L92 28M101 28L118 32'}" fill="none" stroke="#1f3fae" stroke-width="5" stroke-linecap="round"/><ellipse class="talk" cx="98" cy="68" rx="9" ry="4" fill="#071235"/><g fill="none" stroke="#dff1ff" stroke-width="5.5" stroke-linecap="round"><path d="M84 80Q76 98 82 118M97 82Q96 104 90 126M108 80Q116 98 106 114"/></g><path d="M48 12L46 64 63 95M22 140Q30 150 52 154" fill="none" stroke="#2fe0ff" stroke-width="2.8" stroke-linecap="round"/>` },
  Tikk: { kind: 'n', hint: 'Numbers, dates and times. One wrong figure breaks the deal.', pitch: 1.12, glad: ['All eight of the Tikk’s eyes blink at once. That’s applause.', 'The Tikk check your numbers twice and find nothing to fix.'],
    draw: mood => `<g fill="none" stroke="#8a5200" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="${mood === 'cold' ? 'M66 36L40 34 26 48M98 34L122 30 138 42' : 'M66 36L52 14 34 10M98 34L112 10 132 6'}"/><path d="M36 108L14 94 6 112M38 128L16 126 8 146M126 106L148 90 156 106M126 126L146 124 154 142"/></g><g fill="#ffe45c">${mood === 'cold' ? '<circle cx="25" cy="49" r="7"/><circle cx="139" cy="43" r="7"/>' : '<circle cx="32" cy="10" r="7"/><circle cx="134" cy="6" r="7"/>'}</g><path d="M34 160L28 124 40 104H122L134 124 128 160Z" fill="#b36b00"/><path d="M34 160L28 124 40 104H66L58 160Z" fill="#5c2b00" opacity=".6"/><path d="M44 124H126M42 142H128" stroke="#5c2b00" stroke-width="4"/>
      <path d="M46 58L62 34H104L124 56 122 88 100 114H66L46 90Z" fill="#ffb02e"/><path d="M46 58L62 34H76L64 62 72 86 66 114 46 90Z" fill="#7a2f00" opacity=".5"/><path d="M96 34H104L124 56 112 58Z" fill="#ffe08a"/><g class="eyes" fill="#fff8e6"><circle cx="68" cy="62" r="7"/><circle cx="86" cy="54" r="9"/><circle cx="106" cy="56" r="8"/><circle cx="118" cy="66" r="4.5"/><circle cx="70" cy="80" r="5"/><circle cx="85" cy="75" r="7"/><circle cx="102" cy="74" r="6"/><circle cx="115" cy="80" r="3.6"/></g><g fill="#3a1500"><circle cx="70" cy="62" r="2.8"/><circle cx="89" cy="54" r="3.8"/><circle cx="109" cy="56" r="3.4"/><circle cx="119" cy="66" r="2"/><circle cx="72" cy="80" r="2.2"/><circle cx="87" cy="75" r="3"/><circle cx="104" cy="74" r="2.6"/><circle cx="116" cy="80" r="1.7"/></g><path class="talk" d="M78 92l7 5 7-5 7 5 8-6-6 12H85z" fill="#3a1500"/><path d="M62 34L46 58V90L66 114M34 160L28 124" fill="none" stroke="#fff08a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>` },
  Mur: { kind: 'h', hint: 'Never sure of anything. Don’t let a “perhaps” become a “yes”.', pitch: .92, glad: ['The Mur glow a little brighter. Perhaps.', 'The Mur nod, or it may have been the wind.'],
    draw: mood => `<g opacity="${mood === 'cold' ? .55 : 1}"><path d="M16 160Q2 132 22 118 14 92 40 88 34 52 62 44 72 8 104 18 134 24 128 58 150 72 136 98 156 116 142 140L146 160Z" fill="#5b45c9"/><path d="M34 160Q24 134 44 122 38 96 60 90 58 58 80 50 92 28 112 38 126 50 116 70 134 84 120 104 136 122 124 160Z" fill="#8f7bff"/><path d="M58 160Q52 140 68 128 62 106 78 98 76 76 94 70 114 72 108 92 120 106 108 124 116 142 106 160Z" fill="${mood === 'glad' ? '#ffe9ff' : '#cfc4ff'}"/><path d="M18 128Q14 96 40 88 36 54 62 44 70 14 98 17" fill="none" stroke="#7be0ff" stroke-width="2.8" stroke-linecap="round"/></g><g fill="#dff6ff"><circle cx="24" cy="50" r="4"/><circle cx="142" cy="34" r="5"/><circle cx="12" cy="84" r="3"/><circle cx="46" cy="22" r="3"/></g>
      <g class="eyes"><path d="M72 62Q84 48 94 62 84 74 72 62ZM102 62Q110 50 118 61 111 72 102 62Z" fill="#160a45"/><circle cx="87" cy="59" r="3" fill="#fff"/><circle cx="112" cy="59" r="2.4" fill="#fff"/></g><path class="talk" d="M86 ${mood === 'cold' ? '90Q98 82 108 90 98 88 86 90' : '86Q98 98 110 84 98 90 86 86'}Z" fill="#160a45"/>` },
  Dask: { kind: 'l', hint: 'They talk like a courthouse. Every legal word counts.', pitch: .8, glad: ['The Dask carve your words into their own shoulder.', 'The Dask stamp the page. It’s the loudest yes they have.'],
    draw: mood => `<path d="M4 160L10 118 44 100 60 112H104L122 100 152 120 156 160Z" fill="#2c4a4f"/><path d="M4 160L10 118 44 100 54 160Z" fill="#132b33"/><path d="M122 100L152 120 156 160H128Z" fill="#4a7a78"/><path d="M40 30L64 8 104 10 124 32 126 70 114 104 84 116 54 106 40 74Z" fill="#6fa39b"/><path d="M40 30L64 8 74 9 62 40 74 70 60 86 66 110 54 106 40 74Z" fill="#0f2f38" opacity=".55"/><path d="M88 10L104 10 124 32 100 36Z" fill="#a9d6c8"/><path d="${mood === 'cold' ? 'M54 44L94 58 128 44 126 56 96 70 56 60Z' : 'M54 48L92 46 130 48 126 58 92 58 56 60Z'}" fill="#2c4a4f"/>
      <g class="eyes"><path d="M70 62h22v9H72zM102 62h18l-2 9h-15z" fill="#ffd23f"/></g><path class="talk" d="M80 88h34l-4 9H84z" fill="#0b1c22"/><path d="M62 20l10 14-6 12M112 78l-8 10" fill="none" stroke="#ffd23f" stroke-width="2.4" stroke-linecap="round" opacity=".8"/><circle cx="84" cy="138" r="13" fill="${mood === 'glad' ? '#ff5d4a' : '#b8433a'}"/><path d="M78 138l5 5 8-9" fill="none" stroke="#ffe9d6" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M64 8L40 30V74L54 106M44 100L10 118 5 154" fill="none" stroke="#7bffd6" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>` },
  Ollo: { kind: 't', hint: 'Sayings and jokes. Carry the meaning, not the words.', pitch: 1.05, glad: ['The Ollo wobble with joy.', 'The Ollo laugh so hard that a bubble escapes.'],
    draw: mood => `<path d="M82 44Q76 16 90 4" stroke="#17b78a" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="92" cy="6" r="8" fill="#b6ffe0"/><path d="${mood === 'cold' ? 'M82 40Q138 40 142 112 144 160 126 160H36Q18 160 22 112 26 42 82 40Z' : 'M82 24Q136 26 140 104 142 158 126 160 112 148 100 158 84 164 72 156 54 148 38 160 18 154 24 104 28 26 82 24Z'}" fill="#17b78a"/><path d="M58 ${mood === 'cold' ? 46 : 31}Q26 48 24 104 18 154 38 160 50 150 60 154 44 100 66 52Z" fill="#064a4a" opacity=".6"/><path d="M96 ${mood === 'cold' ? 48 : 34}Q124 44 130 84" fill="none" stroke="#b6ffe0" stroke-width="7" stroke-linecap="round"/><g fill="#b6ffe0" opacity=".7"><circle cx="54" cy="130" r="6"/><circle cx="118" cy="132" r="9"/><circle cx="104" cy="118" r="4"/></g>
      <g class="eyes"><circle cx="76" cy="78" r="15" fill="#fff"/><circle cx="111" cy="76" r="12" fill="#fff"/><circle cx="81" cy="79" r="6.5" fill="#04251f"/><circle cx="115" cy="77" r="5.5" fill="#04251f"/></g><path class="talk" d="${mood === 'cold' ? 'M80 112Q96 102 112 110 96 108 80 112' : 'M76 102Q98 128 118 100 98 110 76 102'}Z" fill="#04251f"/><path d="M58 ${mood === 'cold' ? 46 : 31}Q26 48 24 104 20 140 28 154" fill="none" stroke="#7bfff0" stroke-width="2.8" stroke-linecap="round"/>` },
};

/* Portraits, for cards and lists ------------------ */

const face = art => `<svg class="face" viewBox="0 0 160 160" aria-hidden="true">${art}</svg>`;

const PODIUM = face(`${cast('Mr. Okafor', 'shout')}<path d="M126 74q9 12 0 24M138 64q15 22 0 44" fill="none" stroke="${PINK}" stroke-width="6" stroke-linecap="round"/>`);
