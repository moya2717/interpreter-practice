// Choosing who to play: one screen for every game that has opponents. The next one stands out, and one tap opens it.
const HOW_HARD = { easy: 'Easy', medium: 'Medium', hard: 'Hard', boss: 'Boss' };
const pickCard = ({ act, arg, art, color, dark, level, where, name, line, note, locked, next }) => `<button class="foe${next ? ' next' : ''}" data-do="${act}" data-arg="${arg}" style="--foe:${color};--dark:${dark}"${locked ? ' disabled' : ''}>${art}<small><i class="${level}">${HOW_HARD[level]}</i>${where ? ` ${where}` : ''}</small><b>${name}</b><span>${locked || line}</span>${note ? `<em>${note}</em>` : ''}</button>`;
const pickView = (title, line, start, cards) => `<header class="pad">${button('allgames', 'All games', 'toall')}<h1>${title}</h1><p>${line}</p>${start}</header><section class="foes">${cards.join('')}</section>`;
const PICKS = { steal: () => ladderPick(), rally: () => rallyPick(), contact: () => racePick() }, pickActs = { allgames: () => go({ pick: null }) };
