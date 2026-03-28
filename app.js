const SCREENS = ['home', 'games', 'wallet', 'profile'];
const BETS = [0.2, 0.5, 1, 2, 5, 10, 20, 50];
const SYMBOLS = [
  { key: 'heart', payout: 0.5, scatter: false, svg: heartSvg('#ff5b85', '#ff2d68') },
  { key: 'candyBlue', payout: 0.6, scatter: false, svg: candySvg('#5bb6ff', '#2054ff') },
  { key: 'square', payout: 0.7, scatter: false, svg: squareCandySvg('#b86dff', '#7d34ff') },
  { key: 'hex', payout: 0.8, scatter: false, svg: gemHexSvg('#7bff9a', '#15c85b') },
  { key: 'apple', payout: 0.9, scatter: false, svg: fruitSvg('#ff5e58', '#d91c1c', 'apple') },
  { key: 'grape', payout: 1.0, scatter: false, svg: fruitSvg('#7b4dff', '#4a1fd7', 'grape') },
  { key: 'banana', payout: 1.1, scatter: false, svg: fruitSvg('#ffd85a', '#ffb200', 'banana') },
  { key: 'plum', payout: 1.2, scatter: false, svg: fruitSvg('#ff7be0', '#d433a8', 'plum') },
  { key: 'scatter', payout: 0, scatter: true, svg: scatterSvg() }
];
const BOMB_VALUES = [2, 3, 5, 8, 10, 12, 15, 20, 25, 50, 100];
const weightsBase = [14, 14, 13, 13, 11, 11, 10, 10, 4];
const weightsBonus = [13, 13, 12, 12, 11, 11, 10, 10, 8];

const state = {
  balance: 1250,
  betIndex: 2,
  spinning: false,
  turbo: false,
  board: [],
  freeSpins: 0,
  inBonus: false,
  lastWin: 0,
  totalWagered: 0,
  totalWon: 0,
  tumble: 0
};

const boardEl = document.getElementById('board');
const bombTrayEl = document.getElementById('bombTray');
const overlayEl = document.getElementById('slotOverlay');
const overlayCardEl = document.getElementById('overlayCard');
const infoModal = document.getElementById('infoModal');

function currentBet() { return BETS[state.betIndex]; }
function fmt(n) { return `${n.toFixed(2)}`; }
function clampWin(win, bet) { return Math.min(win, bet * 3000); }

function navigate(screen) {
  SCREENS.forEach(name => {
    document.getElementById(`screen-${name}`).classList.toggle('active', name === screen);
  });
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.screen === screen);
  });
}
document.querySelectorAll('[data-screen]').forEach(btn => btn.addEventListener('click', () => navigate(btn.dataset.screen)));
document.querySelectorAll('[data-nav="games"]').forEach(btn => btn.addEventListener('click', () => navigate('games')));
document.getElementById('infoBtn').addEventListener('click', () => infoModal.classList.remove('hidden'));
document.getElementById('closeInfoBtn').addEventListener('click', () => infoModal.classList.add('hidden'));
infoModal.addEventListener('click', e => { if (e.target === infoModal) infoModal.classList.add('hidden'); });

document.getElementById('betDown').addEventListener('click', () => { if (state.spinning) return; state.betIndex = Math.max(0, state.betIndex - 1); updateUi(); });
document.getElementById('betUp').addEventListener('click', () => { if (state.spinning) return; state.betIndex = Math.min(BETS.length - 1, state.betIndex + 1); updateUi(); });
document.getElementById('turboBtn').addEventListener('click', () => { state.turbo = !state.turbo; document.getElementById('turboBtn').textContent = state.turbo ? 'Turbo On' : 'Turbo'; });
document.getElementById('spinBtn').addEventListener('click', spin);
document.getElementById('buyBonusBtn').addEventListener('click', buyBonus);

function updateUi() {
  const bet = currentBet();
  document.getElementById('betDisplay').textContent = fmt(bet);
  document.getElementById('betLabel').textContent = fmt(bet);
  document.getElementById('balanceTop').textContent = `${fmt(state.balance)} USDT`;
  document.getElementById('balanceSlot').textContent = fmt(state.balance);
  document.getElementById('walletBalance').textContent = `${fmt(state.balance)} USDT`;
  document.getElementById('walletWagered').textContent = `${fmt(state.totalWagered)} USDT`;
  document.getElementById('walletWon').textContent = `${fmt(state.totalWon)} USDT`;
  document.getElementById('lastWinLabel').textContent = fmt(state.lastWin);
  document.getElementById('fsLeft').textContent = `FS ${state.freeSpins}`;
  document.getElementById('bonusState').textContent = state.inBonus ? 'On' : 'Off';
  document.getElementById('tumbleLabel').textContent = `${state.tumble}`;
}
function weightedSymbol(bonusMode = false) {
  const weights = bonusMode ? weightsBonus : weightsBase;
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < SYMBOLS.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return JSON.parse(JSON.stringify(SYMBOLS[i]));
  }
  return JSON.parse(JSON.stringify(SYMBOLS[0]));
}
function buildBoard(bonusMode = false) { return Array.from({ length: 30 }, () => weightedSymbol(bonusMode)); }
function renderBoard(board, { spinning = false, winning = [] } = {}) {
  boardEl.innerHTML = '';
  board.forEach((symbol, idx) => {
    const cell = document.createElement('div');
    cell.className = 'cell';
    if (spinning) cell.classList.add('spinning');
    if (winning.includes(idx)) cell.classList.add('winning');
    const img = document.createElement('img');
    img.className = 'symbol-img';
    img.alt = symbol.key;
    img.src = symbol.svg;
    cell.appendChild(img);
    boardEl.appendChild(cell);
  });
}
function showOverlay(text, ms = 1000) {
  overlayCardEl.textContent = text;
  overlayEl.classList.add('show');
  setTimeout(() => overlayEl.classList.remove('show'), ms);
}
function countScatters(board) { return board.filter(x => x.key === 'scatter').length; }
function findClusters(board) {
  const byKey = new Map();
  board.forEach((symbol, idx) => {
    if (symbol.scatter) return;
    if (!byKey.has(symbol.key)) byKey.set(symbol.key, []);
    byKey.get(symbol.key).push(idx);
  });
  const wins = [];
  for (const [key, idxs] of byKey.entries()) {
    if (idxs.length >= 8) wins.push({ key, indexes: idxs, count: idxs.length, symbol: board[idxs[0]] });
  }
  return wins;
}
function randomBombs() {
  const bombs = [];
  const count = Math.random() < 0.25 ? 0 : (Math.random() < 0.55 ? 1 : Math.random() < 0.85 ? 2 : 3);
  for (let i = 0; i < count; i++) bombs.push(BOMB_VALUES[Math.floor(Math.random() * BOMB_VALUES.length)]);
  return bombs;
}
function displayBombs(bombs) {
  bombTrayEl.innerHTML = '';
  bombs.forEach(value => {
    const pill = document.createElement('div');
    pill.className = 'bomb-pill';
    pill.textContent = `Bomb ${value}x`;
    bombTrayEl.appendChild(pill);
  });
}
function applyTumble(board, removeIndexes) {
  const removeSet = new Set(removeIndexes);
  const next = board.map((sym, idx) => (removeSet.has(idx) ? null : sym));
  for (let col = 0; col < 6; col++) {
    const colValues = [];
    for (let row = 4; row >= 0; row--) {
      const idx = row * 6 + col;
      if (next[idx]) colValues.push(next[idx]);
    }
    for (let row = 4; row >= 0; row--) {
      const idx = row * 6 + col;
      next[idx] = colValues[4 - row] || weightedSymbol(state.inBonus);
    }
  }
  return next;
}
async function animateSpin() {
  const duration = state.turbo ? 500 : 1300;
  const start = performance.now();
  while (performance.now() - start < duration) {
    renderBoard(buildBoard(state.inBonus), { spinning: true });
    await wait(state.turbo ? 70 : 110);
  }
}
async function spin() {
  if (state.spinning) return;
  const bet = currentBet();
  const costsCredits = state.freeSpins === 0;
  if (costsCredits && state.balance < bet) return showOverlay('Недостаточно баланса', 1200);

  state.spinning = true;
  state.lastWin = 0;
  state.tumble = 0;
  displayBombs([]);
  if (costsCredits) {
    state.balance -= bet;
    state.totalWagered += bet;
  } else {
    state.freeSpins -= 1;
  }
  updateUi();

  await animateSpin();
  let board = buildBoard(state.inBonus);
  state.board = board;
  renderBoard(board);
  await wait(state.turbo ? 100 : 220);

  let spinWin = 0;
  let tumbleRound = 0;
  let continueTumble = true;
  let triggeredByScatter = false;
  const scatterCount = countScatters(board);
  document.getElementById('scatterState').textContent = `${scatterCount} / 4`;
  if (scatterCount >= 4 && !state.inBonus) {
    state.inBonus = true;
    state.freeSpins += 10;
    triggeredByScatter = true;
    showOverlay('10 Free Spins', 1400);
  }

  while (continueTumble) {
    const clusters = findClusters(board);
    if (!clusters.length) {
      continueTumble = false;
      break;
    }
    tumbleRound += 1;
    state.tumble = tumbleRound;
    const removeIndexes = [...new Set(clusters.flatMap(c => c.indexes))];
    renderBoard(board, { winning: removeIndexes });
    await wait(state.turbo ? 180 : 400);

    const clusterMultiplier = clusters.reduce((sum, c) => sum + c.symbol.payout * (c.count / 8), 0);
    const baseClusterWin = bet * clusterMultiplier;
    const bombs = (state.inBonus || triggeredByScatter || Math.random() < 0.15) ? randomBombs() : [];
    const bombMultiplier = bombs.reduce((sum, value) => sum + value, 0);
    displayBombs(bombs);

    let cascadeWin = baseClusterWin;
    if (bombMultiplier > 0) cascadeWin = baseClusterWin * bombMultiplier;
    spinWin += cascadeWin;
    spinWin = clampWin(spinWin, bet);
    state.lastWin = spinWin;
    updateUi();

    if (baseClusterWin > 0) {
      const bombText = bombMultiplier > 0 ? ` + Bombs ${bombMultiplier}x` : '';
      showOverlay(`Win ${fmt(cascadeWin)}${bombText}`, state.turbo ? 500 : 900);
      await wait(state.turbo ? 220 : 560);
    }
    board = applyTumble(board, removeIndexes);
    state.board = board;
    renderBoard(board);
    [...boardEl.children].forEach(cell => cell.classList.add('falling'));
    await wait(state.turbo ? 140 : 320);
    [...boardEl.children].forEach(cell => cell.classList.remove('falling'));
    const scattersAfter = countScatters(board);
    document.getElementById('scatterState').textContent = `${scattersAfter} / 4`;
  }

  if (spinWin <= 0) showOverlay('No Win', 700);
  state.balance += spinWin;
  state.totalWon += spinWin;
  if (state.inBonus && state.freeSpins === 0) {
    state.inBonus = false;
    showOverlay('Bonus Finished', 1000);
  }
  updateUi();
  state.spinning = false;
}
function buyBonus() {
  if (state.spinning) return;
  const cost = currentBet() * 100;
  if (state.balance < cost) return showOverlay('Недостаточно баланса', 1200);
  state.balance -= cost;
  state.totalWagered += cost;
  state.inBonus = true;
  state.freeSpins += 10;
  updateUi();
  showOverlay('Bonus Buy Activated', 1200);
}
function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

function heartSvg(c1, c2) {
  return svgData(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient></defs><path d='M50 87C15 60 8 35 21 21c9-10 26-9 35 3 9-12 26-13 35-3 13 14 6 39-29 66l-12 0z' fill='url(#g)' stroke='rgba(255,255,255,.6)' stroke-width='4'/></svg>`);
}
function candySvg(c1, c2) {
  return svgData(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient></defs><g transform='rotate(-12 50 50)'><rect x='18' y='28' rx='18' ry='18' width='64' height='44' fill='url(#g)' stroke='rgba(255,255,255,.6)' stroke-width='4'/><path d='M14 36l-10 8 10 8' fill='none' stroke='${c1}' stroke-width='10' stroke-linecap='round' stroke-linejoin='round'/><path d='M86 36l10 8-10 8' fill='none' stroke='${c2}' stroke-width='10' stroke-linecap='round' stroke-linejoin='round'/></g></svg>`);
}
function squareCandySvg(c1, c2) {
  return svgData(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient></defs><rect x='18' y='18' width='64' height='64' rx='18' fill='url(#g)' stroke='rgba(255,255,255,.6)' stroke-width='4'/><path d='M26 50h48' stroke='rgba(255,255,255,.28)' stroke-width='8'/></svg>`);
}
function gemHexSvg(c1, c2) {
  return svgData(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient></defs><path d='M30 18h40l20 32-20 32H30L10 50z' fill='url(#g)' stroke='rgba(255,255,255,.6)' stroke-width='4'/><path d='M50 18v64M30 18l20 32 20-32M10 50h80' stroke='rgba(255,255,255,.24)' stroke-width='4'/></svg>`);
}
function fruitSvg(c1, c2, kind) {
  const shapes = {
    apple: `<path d='M50 28c-12-8-30 2-30 26 0 19 12 30 30 30s30-11 30-30c0-24-18-34-30-26z'/><path d='M50 24c4-10 13-13 20-11-4 8-10 11-20 11z' fill='#5aaa32'/><path d='M49 22c-2-6 1-11 7-14' stroke='#50310b' stroke-width='4' stroke-linecap='round' fill='none'/>`,
    grape: `<g><circle cx='35' cy='36' r='12'/><circle cx='50' cy='32' r='12'/><circle cx='65' cy='36' r='12'/><circle cx='40' cy='50' r='12'/><circle cx='55' cy='50' r='12'/><circle cx='47' cy='64' r='12'/><path d='M50 20c6-10 17-13 26-10-7 7-16 10-26 10z' fill='#5aaa32'/></g>`,
    banana: `<path d='M20 54c12 24 47 28 63 8 4-4 5-10 2-14-22 15-39 7-50-6-8 1-14 5-15 12z'/><path d='M24 58c12 16 38 19 53 7' stroke='rgba(255,255,255,.45)' stroke-width='4' fill='none' stroke-linecap='round'/>`,
    plum: `<path d='M50 20c-16 0-28 13-28 30s12 30 28 30 28-13 28-30-12-30-28-30z'/><path d='M50 18c8-7 18-8 25-4-7 7-15 8-25 8z' fill='#65c24c'/><path d='M50 18c-1-5 2-10 7-13' stroke='#4c2907' stroke-width='4' fill='none' stroke-linecap='round'/>`
  };
  return svgData(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient></defs><g fill='url(#g)' stroke='rgba(255,255,255,.56)' stroke-width='3'>${shapes[kind]}</g></svg>`);
}
function scatterSvg() {
  return svgData(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop stop-color='#ffeeb0'/><stop offset='1' stop-color='#f3a82e'/></linearGradient></defs><circle cx='50' cy='50' r='34' fill='url(#g)' stroke='rgba(255,255,255,.72)' stroke-width='4'/><path d='M50 18l8 18 19 2-14 13 4 19-17-9-17 9 4-19-14-13 19-2z' fill='#fff2c7'/><circle cx='50' cy='50' r='10' fill='#ff7ac9'/></svg>`);
}
function svgData(svg) { return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`; }

state.board = buildBoard();
renderBoard(state.board);
updateUi();