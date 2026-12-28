/**
 * @fileoverview ToyCraft Factory — UI Controller, Animations & Confetti.
 *
 * Connects the pure economics engine (ToyFactoryEcon), custom SVG art
 * (ToyFactorySVG), and procedural Web Audio (ToyFactoryAudio) to the DOM using
 * clean event delegation and zero external dependencies.
 */

/** @param {!Object} root */
(function(root) {
'use strict';

let state = null;
let activeTab = 'build';  // 'build' | 'shop' | 'market'
let lastToast = null;
let toastTimer = null;
let bounceActive = false;
let initialized = false;
let confettiParticles = [];
let confettiRaf = 0;

/** @return {!Object} */
function econ() {
  return root.ToyFactoryEcon;
}

/** @return {!Object} */
function svg() {
  return root.ToyFactorySVG;
}

/** @return {!Object} */
function audio() {
  return root.ToyFactoryAudio;
}

/**
 * Escapes HTML special characters to prevent XSS.
 * @param {*} str
 * @return {string}
 */
function escapeHtml(str) {
  return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
}

/**
 * Looks up a DOM element by id safely in browser or Node environments.
 * @param {string} id
 * @return {?HTMLElement}
 */
function byId(id) {
  return typeof document !== 'undefined' ? document.getElementById(id) : null;
}

/**
 * Shows a brief feedback toast at the top of the stage.
 * @param {string} text
 * @param {string=} kind 'info' | 'good' | 'warn' | 'badge'
 */
function showToast(text, kind = 'info') {
  lastToast = {text, kind};
  renderToast();
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    lastToast = null;
    renderToast();
  }, 3600);
}

/** Triggers a celebratory canvas confetti burst in browser sessions. */
function burstConfetti() {
  const canvas = byId('confetti-canvas');
  if (!canvas || typeof window === 'undefined') return;
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = window.innerWidth || 1000;
  canvas.height = window.innerHeight || 700;
  const colors =
      ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#ec4899', '#8b5cf6'];
  for (let i = 0; i < 48; i++) {
    confettiParticles.push({
      x: canvas.width * (0.25 + Math.random() * 0.5),
      y: canvas.height * 0.3,
      vx: (Math.random() - 0.5) * 11,
      vy: -Math.random() * 9 - 2,
      size: 6 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      color: colors[i % colors.length],
      life: 65,
    });
  }
  if (!confettiRaf) tickConfetti();
}

function tickConfetti() {
  const canvas = byId('confetti-canvas');
  if (!canvas) {
    confettiRaf = 0;
    return;
  }
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) {
    confettiRaf = 0;
    return;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  confettiParticles = confettiParticles.filter((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.28;
    p.rot += p.vrot;
    p.life -= 1;
    if (p.life <= 0) return false;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
    ctx.restore();
    return true;
  });

  if (confettiParticles.length > 0) {
    confettiRaf = requestAnimationFrame(tickConfetti);
  } else {
    confettiRaf = 0;
  }
}

/** Pulses the cash pill when coins are earned. */
function pulseCash() {
  const el = byId('hud-cash');
  if (!el || !el.parentNode || !el.parentNode.classList) return;
  el.parentNode.classList.remove('pulse-up');
  // Force a synchronous reflow so @keyframes coinPop replays on every sale.
  void el.parentNode.offsetWidth;
  el.parentNode.classList.add('pulse-up');
}

/**
 * Counts how many waiting customers can be served right now from the shelf.
 * @return {number}
 */
function countReadySales() {
  if (!state) return 0;
  const shelfCounts = {};
  for (const item of state.shelf) {
    shelfCounts[item.toyId] = (shelfCounts[item.toyId] || 0) + 1;
  }
  let matches = 0;
  for (const c of state.customers) {
    if (shelfCounts[c.wantedToyId] > 0) {
      matches += 1;
      shelfCounts[c.wantedToyId] -= 1;
    }
  }
  return matches;
}

/** Renders the top HUD numbers, rank, and mode toggle. */
function renderHud() {
  const E = econ();
  const rank = E.getFactoryRank(state.totalProfit);
  const cashEl = byId('hud-cash');
  if (cashEl) cashEl.textContent = `$${state.cash}`;
  const dayEl = byId('hud-day');
  if (dayEl) dayEl.textContent = String(state.day);
  const soldEl = byId('hud-sold');
  if (soldEl) soldEl.textContent = String(state.totalSales);
  const profitEl = byId('hud-profit');
  if (profitEl) {
    profitEl.textContent = state.totalProfit >= 0 ?
        `$${state.totalProfit}` :
        `-$${Math.abs(state.totalProfit)}`;
  }
  const rankEl = byId('hud-rank');
  if (rankEl) rankEl.textContent = `${rank.emoji} ${rank.title}`;

  const badgeCountEl = byId('hud-badge-count');
  if (badgeCountEl) {
    badgeCountEl.textContent =
        `${state.unlockedBadges.length}/${E.ECON_BADGES.length}`;
  }

  const modeBtn = byId('btn-mode-toggle');
  if (modeBtn) {
    if (state.mode === 'tycoon') {
      modeBtn.textContent = '🚀 Ages 8–10';
      modeBtn.classList.add('tycoon-active');
    } else {
      modeBtn.textContent = '🌱 Ages 5–7';
      modeBtn.classList.remove('tycoon-active');
    }
  }

  const soundBtn = byId('btn-sound');
  if (soundBtn) {
    soundBtn.textContent = audio().isMuted() ? '🔇 Muted' : '🔊 Sound';
  }
}

/** Renders the Town Toy News ticker & waiting customer preview strip. */
function renderNewsBanner() {
  const el = byId('news-banner');
  if (!el) return;
  const E = econ();
  const ev = E.getMarketEvent(state.marketEventId);
  const hotOffer = E.getEffectiveToyOffer(state, ev.hotToyId, 'fair');
  const saleMat = E.getMaterial(ev.saleMaterialId);
  const saleOpt = E.getMaterialBuyOptions(
      state,
      saleMat.id).find((o) => o.packType === 'single');
  const saleDesc = saleOpt.qty > 1 ?
      `${saleMat.emoji} ${saleOpt.qty} ${saleMat.shortName} for $${
          saleOpt.price}!` :
      `${saleMat.emoji} ${saleMat.shortName} only $${saleOpt.price}!`;

  const waitingChips =
      state.customers
          .map((c) => {
            const toy = E.getToy(c.wantedToyId);
            const hasToy =
                state.shelf.some((item) => item.toyId === c.wantedToyId);
            return `<button type="button" class="waiting-chip ${
                hasToy ? 'ready-match' :
                         ''}" data-action="switch-tab" data-tab="shop" title="${
                escapeHtml(c.name)} wants a ${escapeHtml(toy.name)}">
      <span>${escapeHtml(c.emoji)}</span>
      <span>wants ${escapeHtml(toy.emoji)}</span>
      ${hasToy ? '<span>✅</span>' : ''}
    </button>`;
          })
          .join('');

  el.innerHTML = `
    <div class="news-item">
      <span class="hot-badge">🔥 HOT +$${Number(hotOffer.trendBonus)}</span>
      <span>${escapeHtml(ev.emoji)} ${escapeHtml(ev.headline)}</span>
    </div>
    <div class="news-item">
      <span class="sale-badge">🏷️ SALE</span>
      <span>${escapeHtml(saleDesc)}</span>
    </div>
    <div class="waiting-strip">
      <span class="stat-label">In Shop:</span>
      ${waitingChips}
    </div>
  `;
}

/**
 * Renders the friendly Recycle Grant banner when completely out of resources.
 */
function renderGrantBanner() {
  const el = byId('grant-banner');
  if (!el) return;
  const E = econ();
  if (!E.needsRecycleGrant(state)) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  el.hidden = false;
  el.innerHTML = `
    <div>
      <strong>♻️ Community Toy Recycle Grant!</strong>
      <p class="section-sub">Running low on coins and supplies? Claim a free starter bundle (2 Wood + 1 Gears) to build a Wooden Train and bounce right back!</p>
    </div>
    <button type="button" class="btn-pill btn-green" data-action="claim-grant">
      🎁 Claim Free Starter Crate!
    </button>
  `;
}

/** Renders the active toast message. */
function renderToast() {
  const el = byId('toast-bar');
  if (!el) return;
  if (!lastToast) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = `<div class="toast-pill ${escapeHtml(lastToast.kind)}">${
      escapeHtml(lastToast.text)}</div>`;
}

/** Renders the 3 top-level Factory Room navigation tabs. */
function renderTabs() {
  const el = byId('room-tabs');
  if (!el) return;
  const E = econ();
  const readySales = countReadySales();
  const craftableCount =
      E.TOYS.filter((t) => E.canCraftToy(state, t.id)).length;
  const affordableUpgrade = E.UPGRADES.some(
      (u) => !E.hasUpgrade(state, u.id) && state.cash >= u.cost);

  const buildBadge = state.activeBench ?
      `<span class="tab-badge notify-amber">Step ${
          state.activeBench.step}/4</span>` :
      `<span class="tab-badge">${craftableCount} ready</span>`;

  const shopBadge = readySales > 0 ?
      `<span class="tab-badge notify-green">${
          readySales} ready to sell!</span>` :
      `<span class="tab-badge">${state.shelf.length} on shelf</span>`;

  const marketBadge = affordableUpgrade ?
      `<span class="tab-badge notify-green">Upgrade Ready!</span>` :
      `<span class="tab-badge">🏷️ Sale!</span>`;

  el.innerHTML = `
    <button type="button" class="room-tab ${
      activeTab === 'build' ? 'active' :
                              ''}" data-action="switch-tab" data-tab="build">
      <span>🛠️ Build Bench</span> ${buildBadge}
    </button>
    <button type="button" class="room-tab ${
      activeTab === 'shop' ? 'active' :
                             ''}" data-action="switch-tab" data-tab="shop">
      <span>🏪 Shop Counter</span> ${shopBadge}
    </button>
    <button type="button" class="room-tab ${
      activeTab === 'market' ? 'active' :
                               ''}" data-action="switch-tab" data-tab="market">
      <span>🚚 Supply Market</span> ${marketBadge}
    </button>
  `;
}

/**
 * Renders the Build Bench room (either blueprint picker or active assembly).
 * @return {string}
 */
function renderBuildRoom() {
  const E = econ();
  const S = svg();

  const supplyPills =
      E.MATERIALS
          .map((m) => {
            const count = E.getInventoryCount(state, m.id);
            return `<span class="supply-pill ${count === 0 ? 'empty' : ''}">
      ${S.renderMaterialSVG(m.id, 22)}
      <span>${escapeHtml(m.shortName)}: <strong>${count}</strong></span>
    </span>`;
          })
          .join('');

  const supplyStripHtml = `
    <div class="supply-strip">
      <span class="supply-strip-title">🧺 Your Parts Bin:</span>
      ${supplyPills}
      <button type="button" class="btn-pill btn-subtle" data-action="switch-tab" data-tab="market">
        ➕ Buy Materials
      </button>
    </div>
  `;

  if (state.activeBench) {
    const bench = state.activeBench;
    const toy = E.getToy(bench.toyId);
    const offer = E.getEffectiveToyOffer(state, toy.id, 'fair');
    const estProfit = offer.price - bench.partsCost;

    const stepperHtml =
        toy.stepLabels
            .map((lbl, idx) => {
              const n = idx + 1;
              const cls =
                  n < bench.step ? 'done' : (n === bench.step ? 'current' : '');
              return `<div class="step-pill ${cls}">${
                  n < bench.step ? '✅' : `${n}.`} ${escapeHtml(lbl)}</div>`;
            })
            .join('');

    const toySvgHtml = S.renderToySVG(toy.id, {
      step: bench.step,
      tapsInStep: bench.tapsInStep,
      tapsRequired: bench.tapsRequired,
      primaryColor: bench.primaryColor,
      accentColor: bench.accentColor,
      stickerId: bench.stickerId,
      boxed: bench.step === 4,
      size: 220,
    });

    let controlHtml = '';
    const isTapStep = bench.step === 1 || bench.step === 2;
    let dotsHtml = '';

    if (isTapStep) {
      const verb = bench.step === 1 ? toy.step1Verb : toy.step2Verb;
      const left = bench.tapsRequired - bench.tapsInStep;
      dotsHtml = `<div class="tap-dots" aria-label="Step progress">
        ${
          Array
              .from(
                  {length: bench.tapsRequired},
                  (_, i) => `<span class="tap-dot ${
                      i < bench.tapsInStep ? 'filled' : ''}"></span>`)
              .join('')}
      </div>`;
      controlHtml = `
        <h3 class="bench-instruction">Step ${bench.step}: ${
          escapeHtml(toy.stepLabels[bench.step - 1])}</h3>
        <p class="bench-sub">Tap the big button (or tap the toy!) <strong>${
          left} more ${
          left === 1 ? 'time' :
                       'times'}</strong> to put the pieces together.</p>
        <button type="button" class="btn-big btn-orange giant-tap-btn" data-action="tap-bench">
          ${escapeHtml(verb)} (${bench.tapsInStep}/${bench.tapsRequired})
        </button>
        <button type="button" class="btn-pill btn-subtle" data-action="cancel-bench">
          ↩ Switch Toy (Refund Parts)
        </button>
      `;
    } else if (bench.step === 3) {
      const renderSwatches = (selectedHex, actionName, labelPrefix) =>
          E.PAINT_COLORS
              .map(
                  (c) => `
        <button type="button" class="swatch-btn ${
                      selectedHex === c.hex ? 'selected' : ''}"
          style="background:${escapeHtml(c.hex)};"
          data-action="${actionName}" data-color="${escapeHtml(c.hex)}"
          title="${escapeHtml(c.name)}" aria-label="${labelPrefix} ${
                      escapeHtml(c.name)}"></button>
      `).join('');
      const primarySwatches =
          renderSwatches(bench.primaryColor, 'set-primary-color', 'Main color');
      const accentSwatches =
          renderSwatches(bench.accentColor, 'set-accent-color', 'Trim color');
      const stickerBtns =
          E.STICKERS
              .map(
                  (st) => `
        <button type="button" class="sticker-btn ${
                      bench.stickerId === st.id ? 'selected' : ''}"
          data-action="set-sticker" data-sticker="${escapeHtml(st.id)}"
          title="${escapeHtml(st.name)}" aria-label="${escapeHtml(st.name)}">${
                      escapeHtml(st.emoji)}</button>
      `).join('');

      controlHtml = `
        <h3 class="bench-instruction">Step 3: Paint &amp; Add a Sticker! 🎨</h3>
        <div class="palette-group">
          <span class="palette-label">Main Paint Color</span>
          <div class="swatch-row">${primarySwatches}</div>
        </div>
        <div class="palette-group">
          <span class="palette-label">Trim &amp; Accent Color</span>
          <div class="swatch-row">${accentSwatches}</div>
        </div>
        <div class="palette-group">
          <span class="palette-label">Finishing Sticker</span>
          <div class="swatch-row">${stickerBtns}</div>
        </div>
        <button type="button" class="btn-big btn-green giant-tap-btn" data-action="finish-paint">
          ✨ Done Painting! Next Step →
        </button>
      `;
    } else {
      controlHtml = `
        <h3 class="bench-instruction">Step 4: Ready for the Shop Shelf! 🎁</h3>
        <p class="bench-sub">Your custom <strong>${
          escapeHtml(
              toy.name)}</strong> looks amazing! Turning raw parts into a finished toy adds real value!</p>
        <div class="value-card">
          <div><span>Parts Cost</span><strong>$${bench.partsCost}</strong></div>
          <div><span>Fair Value</span><strong>$${offer.price}</strong></div>
          <div><span>Est. Profit</span><strong style="color:#15803d;">+$${
          estProfit}</strong></div>
        </div>
        <button type="button" class="btn-big btn-green giant-tap-btn" data-action="complete-toy">
          🎉 Test &amp; Pack onto Shelf!
        </button>
      `;
    }

    return `
      <div class="room-panel">
        ${supplyStripHtml}
        <div class="stepper-bar">${stepperHtml}</div>
        <div class="workbench-stage">
          <div class="workbench-canvas-card ${isTapStep ? 'tappable' : ''} ${
        bounceActive ? 'bounce' :
                       ''}" ${isTapStep ? 'data-action="tap-bench"' : ''}>
            <span class="bench-cost-chip">Parts Cost: $${bench.partsCost}</span>
            ${toySvgHtml}
            ${dotsHtml}
          </div>
          <div class="workbench-controls">
            ${controlHtml}
          </div>
        </div>
      </div>
    `;
  }

  // Idle bench: show the 5 Toy Blueprints!
  const shelfFull = state.shelf.length >= E.MAX_SHELF_SLOTS;
  const ev = E.getMarketEvent(state.marketEventId);
  const cardsHtml =
      E.TOYS
          .map((toy) => {
            const canCraft = E.canCraftToy(state, toy.id);
            const stdCost = E.getStandardToyCost(toy.id);
            const offer = E.getEffectiveToyOffer(state, toy.id, 'fair');
            const estProfit = offer.price - stdCost;
            const isHot = ev && ev.hotToyId === toy.id;
            const isWanted =
                state.customers.some((c) => c.wantedToyId === toy.id);

            const recipeHtml =
                Object.entries(toy.recipe)
                    .map(([matId, qty]) => {
                      const m = E.getMaterial(matId);
                      const have = E.getInventoryCount(state, matId);
                      const ok = have >= qty;
                      return `<span class="recipe-chip ${
                          ok ? 'ok' : 'missing'}">${m.emoji} ${have}/${qty} ${
                          escapeHtml(m.shortName)}</span>`;
                    })
                    .join('');

            let actionBtn = '';
            if (shelfFull) {
              actionBtn =
                  `<button type="button" class="btn-big btn-amber" data-action="switch-tab" data-tab="shop">🏪 Shelf Full — Sell Toys!</button>`;
            } else if (canCraft) {
              actionBtn =
                  `<button type="button" class="btn-big btn-green" data-action="start-craft" data-toy="${
                      toy.id}">🛠️ Build ${escapeHtml(toy.shortName)}!</button>`;
            } else {
              actionBtn =
                  `<button type="button" class="btn-big btn-blue" data-action="switch-tab" data-tab="market">🚚 Buy Missing Parts</button>`;
            }

            return `
      <article class="blueprint-card ${isHot ? 'is-hot' : ''} ${
                canCraft ? 'can-craft' : ''}">
        <div class="card-ribbon-row">
          ${
                isHot ? `<span class="hot-badge">🔥 HOT +$${
                            offer.trendBonus}</span>` :
                        ''}
          ${
                isWanted ?
                    `<span class="wanted-tag">🙋 Customer Waiting!</span>` :
                    ''}
        </div>
        <div class="blueprint-art">
          ${S.renderToySVG(toy.id, {
              step: 4,
              primaryColor: toy.defaultPrimary,
              accentColor: toy.defaultAccent,
              stickerId: toy.defaultSticker,
              size: 132,
            })}
        </div>
        <div class="blueprint-title">${toy.emoji} ${escapeHtml(toy.name)}</div>
        <div class="recipe-pills">${recipeHtml}</div>
        <div class="econ-preview">
          <span>Cost $${stdCost} → Sell $${offer.price}</span>
          <span class="econ-profit-tag">+$${estProfit}</span>
        </div>
        ${actionBtn}
      </article>
    `;
          })
          .join('');

  return `
    <div class="room-panel">
      <div class="section-head">
        <div>
          <h2>🛠️ Toy Workbench — Pick a Toy to Build!</h2>
          <p class="section-sub">Check which toys customers want and look for 🔥 HOT demand bonuses!</p>
        </div>
        ${
      state.shelf.length > 0 ?
          `<button type="button" class="btn-pill btn-gold" data-action="switch-tab" data-tab="shop">🏪 Go Sell (${
              state.shelf.length} on shelf) →</button>` :
          ''}
      </div>
      ${supplyStripHtml}
      <div class="blueprint-grid">${cardsHtml}</div>
    </div>
  `;
}

/**
 * Renders visual coin tokens for Junior Maker mode (up to 10 icons + count).
 * @param {number} count
 * @return {string}
 */
function renderCoinStack(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const shown = Math.min(n, 10);
  const coins = '🪙'.repeat(shown) + (n > 10 ? `+${n - 10}` : '');
  return `<span class="coin-visual" aria-label="${n} coins">${coins}</span>`;
}

/**
 * Renders the Shop Counter room (waiting customers + Display Shelf).
 * @return {string}
 */
function renderShopRoom() {
  const E = econ();
  const S = svg();
  const isTycoon = state.mode === 'tycoon';

  const customersHtml =
      state.customers
          .map((cust) => {
            const toyDef = E.getToy(cust.wantedToyId);
            const matchingToy =
                state.shelf.find((item) => item.toyId === cust.wantedToyId);
            const safeCustUid = escapeHtml(cust.uid);
            const safeToyUid = matchingToy ? escapeHtml(matchingToy.uid) : '';
            const offers = {
              bargain:
                  E.getEffectiveToyOffer(state, cust.wantedToyId, 'bargain'),
              fair: E.getEffectiveToyOffer(state, cust.wantedToyId, 'fair'),
              premium:
                  E.getEffectiveToyOffer(state, cust.wantedToyId, 'premium'),
            };
            const tier = isTycoon &&
                    Object.prototype.hasOwnProperty.call(
                        offers, cust.selectedTier) ?
                cust.selectedTier :
                'fair';
            const offer = offers[tier];
            const isHaggling = Boolean(
                isTycoon && cust.haggleOffer && matchingToy &&
                cust.haggleOffer.toyUid === matchingToy.uid);
            const mood =
                isHaggling ? 'thinking' : (matchingToy ? 'excited' : 'happy');

            let actionArea = '';
            if (isHaggling) {
              const askedPrice = Number(cust.haggleOffer.askedPrice);
              const counterPrice = Number(cust.haggleOffer.counterPrice);
              const hProfit = counterPrice - Number(matchingToy.partsCost);
              actionArea = `
        <div class="haggle-box">
          <span>🤔 "Whoa, $${
                  askedPrice} is a bit high for me! Would you take <strong>$${
                  counterPrice}</strong>?"</span>
          <div class="haggle-actions">
            <button type="button" class="btn-big btn-green" data-action="accept-haggle" data-cust="${
                  safeCustUid}" data-toy-uid="${safeToyUid}">
              🤝 Accept $${counterPrice} (${
                  hProfit >= 0 ? `+$${hProfit}` : `-$${Math.abs(hProfit)}`})
            </button>
            <button type="button" class="btn-big btn-subtle" data-action="decline-haggle" data-cust="${
                  safeCustUid}">
              ↩ Keep Toy
            </button>
          </div>
        </div>
      `;
            } else if (matchingToy) {
              const profit =
                  Number(offer.price) - Number(matchingToy.partsCost);
              if (isTycoon) {
                const premHint = offers.premium.acceptanceChance >= 0.99 ?
                    '😄 Loves it!' :
                    '🤔 Might haggle';
                const tierDefs = [
                  {id: 'bargain', label: '💚 Bargain', hint: '😄 Instant!'},
                  {id: 'fair', label: '⭐ Fair', hint: '🙂 Happy!'},
                  {id: 'premium', label: '💎 Premium', hint: premHint},
                ];
                const tiersHtml = `
        <div class="tier-row" role="group" aria-label="Choose sale price">
          ${
                    tierDefs
                        .map(
                            (td) => `
          <button type="button" class="tier-btn ${
                                tier === td.id ?
                                    'selected' :
                                    ''}" data-action="select-tier" data-cust="${
                                safeCustUid}" data-tier="${td.id}">
            <span>${td.label}</span>
            <strong>$${Number(offers[td.id].price)}</strong>
            <span>${td.hint}</span>
          </button>`).join('')}
        </div>
      `;
                actionArea = `
        ${tiersHtml}
        <button type="button" class="btn-big btn-green" data-action="sell-toy" data-cust="${
                    safeCustUid}" data-toy-uid="${safeToyUid}" data-tier="${
                    escapeHtml(tier)}">
          🤝 Sell for $${Number(offer.price)}! (Profit ${
                    profit >= 0 ? `+$${profit}` : `-$${Math.abs(profit)}`})
        </button>
      `;
              } else {
                const hotNote = offer.isHot ?
                    `<span class="hot-badge">🔥 +$${
                        Number(offer.trendBonus)} HOT!</span>` :
                    '';
                actionArea = `
        <div class="junior-price-box">
          <div>
            <strong>$${Number(offer.price)}</strong>
            ${hotNote}
          </div>
          ${renderCoinStack(offer.price)}
        </div>
        <button type="button" class="btn-big btn-green" data-action="sell-toy" data-cust="${
                    safeCustUid}" data-toy-uid="${safeToyUid}" data-tier="fair">
          🤝 Sell Toy for $${Number(offer.price)}! (Profit ${
                    profit >= 0 ? `+$${profit}` : `-$${Math.abs(profit)}`})
        </button>
      `;
              }
            } else {
              const canBuildNow =
                  E.canCraftToy(state, toyDef.id) && !state.activeBench;
              actionArea = `
        <div class="econ-preview">
          <span>Pays <strong>$${Number(offers.fair.price)}</strong></span>
          ${
                  offers.fair.isHot ?
                      `<span class="hot-badge">🔥 HOT +$${
                          Number(offers.fair.trendBonus)}</span>` :
                      '<span>No toy on shelf yet</span>'}
        </div>
        <button type="button" class="btn-big ${
                  canBuildNow ?
                      'btn-orange' :
                      'btn-blue'}" data-action="jump-build-toy" data-toy="${
                  escapeHtml(toyDef.id)}">
          ${
                  canBuildNow ? `🛠️ Build ${escapeHtml(toyDef.shortName)} Now!` :
                                `🛠️ Go Build ${escapeHtml(toyDef.shortName)}`}
        </button>
      `;
            }

            const greeting =
                cust.greeting ? `${escapeHtml(cust.greeting)} ` : '';
            return `
      <article class="customer-card ${matchingToy ? 'match-ready' : ''} ${
                isHaggling ? 'haggling' : ''}">
        <div class="customer-top">
          ${S.renderCustomerSVG(cust.charId, mood, 74)}
          <div class="speech-bubble">
            <div class="customer-name">${escapeHtml(cust.name)}</div>
            <p>"${greeting}Can I buy a <strong>${escapeHtml(toyDef.emoji)} ${
                escapeHtml(toyDef.name)}</strong>?"</p>
          </div>
        </div>
        ${actionArea}
      </article>
    `;
          })
          .join('');

  const shelfHtml = state.shelf.length === 0 ?
      `<p class="empty-shelf-note">Your Display Shelf is empty! Head to the 🛠️ Build Bench to craft a toy.</p>` :
      `<div class="shelf-grid">
        ${
          state.shelf
              .map((item) => {
                const t = E.getToy(item.toyId);
                const wanted =
                    state.customers.some((c) => c.wantedToyId === item.toyId);
                const costNum = Number(item.partsCost);
                return `<div class="shelf-item">
            ${S.renderToySVG(item.toyId, {
                  step: 4,
                  boxed: true,
                  primaryColor: item.primaryColor,
                  accentColor: item.accentColor,
                  stickerId: item.stickerId,
                  size: 98,
                })}
            <strong>${escapeHtml(t.name)}</strong>
            <span class="shelf-item-meta">Parts Cost: $${costNum}</span>
            ${
                    wanted ?
                        `<span class="wanted-tag">✨ Customer Wants!</span>` :
                        ''}
            <button type="button" class="btn-mini-clear" data-action="clear-toy" data-toy-uid="${
                    escapeHtml(
                        item.uid)}" title="Sell to wholesale bin for parts cost">
              ♻️ Wholesale ($${Math.max(1, costNum)})
            </button>
          </div>`;
              })
              .join('')}
      </div>`;

  const salesLeft = Math.max(0, E.SALES_PER_DAY - state.salesToday);
  const modeHint = isTycoon ?
      '🚀 Tycoon Mode: set Bargain, Fair, or Premium prices and negotiate counter-offers!' :
      '🌱 Junior Mode: friendly one-tap selling with coin counters! (Try 🚀 Ages 8–10 for price setting!)';
  return `
    <div class="room-panel">
      <div class="section-head">
        <div>
          <h2>🏪 Shop Counter — Sell Your Toys!</h2>
          <p class="section-sub">${modeHint} (${salesLeft} more ${
      salesLeft === 1 ? 'sale' : 'sales'} until tomorrow's new trends)</p>
        </div>
        <button type="button" class="btn-pill btn-subtle" data-action="next-day">
          🌙 End Day ${Number(state.day)}
        </button>
      </div>
      <div class="customer-grid">${customersHtml}</div>
      <section class="shelf-section">
        <div class="section-head" style="margin-bottom:4px;">
          <h3>🎁 Your Display Shelf (${state.shelf.length}/${
      E.MAX_SHELF_SLOTS})</h3>
          <button type="button" class="btn-pill btn-ghost" data-action="switch-tab" data-tab="build">
            🛠️ Build More Toys
          </button>
        </div>
        ${shelfHtml}
      </section>
    </div>
  `;
}

/**
 * Renders the Supply Market & Factory Upgrades room.
 * @return {string}
 */
function renderMarketRoom() {
  const E = econ();
  const S = svg();

  const matCardsHtml =
      E.MATERIALS
          .map((mat) => {
            const count = E.getInventoryCount(state, mat.id);
            const opts = E.getMaterialBuyOptions(state, mat.id);
            const isSale = opts[0].isFlashSale;

            const btnsHtml = opts.map(
                (opt) => {
                  const canAfford = opt.unlocked && state.cash >= opt.price;
                  const cls = opt.isFlashSale ? 'sale' : opt.packType;
                  const saveTag = opt.savings > 0 ?
                      `<span class="save-chip">Save $${opt.savings}!</span>` :
                      '';
                  const rightLabel =
                      !opt.unlocked ? '🔒 Card' : `$${opt.price}`;
                  return `<button type="button" class="pack-btn ${cls}" ${
                      canAfford ? '' : 'disabled'}
        data-action="buy-pack" data-material="${mat.id}" data-pack="${
                      opt.packType}">
        <span>${escapeHtml(opt.label)} ${saveTag}</span>
        <strong>${rightLabel}</strong>
      </button>`;
                }).join('');

            return `
      <article class="material-card ${isSale ? 'flash-sale' : ''}">
        <div class="material-top">
          ${S.renderMaterialSVG(mat.id, 52)}
          <div>
            <strong>${mat.emoji} ${escapeHtml(mat.name)}</strong>
            ${
                isSale ?
                    '<span class="sale-badge" style="margin-left:4px;">SALE!</span>' :
                    ''}
            <div><span class="material-stock">In Bin: ${count}</span></div>
          </div>
        </div>
        <p class="section-sub" style="font-size:0.8rem;">${
                escapeHtml(mat.description)}</p>
        <div class="pack-btn-stack">${btnsHtml}</div>
      </article>
    `;
          })
          .join('');

  const upCardsHtml =
      E.UPGRADES
          .map((up) => {
            const owned = E.hasUpgrade(state, up.id);
            const canAfford = !owned && state.cash >= up.cost;
            return `
      <article class="upgrade-card ${owned ? 'owned' : ''}">
        <div class="upgrade-top">
          ${S.renderUpgradeSVG(up.id, 54)}
          <div>
            <strong>${up.emoji} ${escapeHtml(up.name)}</strong>
            <p class="section-sub" style="font-size:0.84rem;">${
                escapeHtml(up.benefitShort)}</p>
          </div>
        </div>
        <div class="econ-tip-note">💡 ${escapeHtml(up.econLesson)}</div>
        ${
                owned ?
                    `<button type="button" class="btn-big btn-green" disabled>✅ Owned &amp; Active!</button>` :
                    `<button type="button" class="btn-big btn-purple" ${
                        canAfford ?
                            '' :
                            'disabled'} data-action="buy-upgrade" data-upgrade="${
                        up.id}">
              ⚡ Invest $${up.cost} ${
                        canAfford ? '' : `(Need $${up.cost - state.cash} more)`}
            </button>`}
      </article>
    `;
          })
          .join('');

  return `
    <div class="room-panel">
      <div class="section-head">
        <div>
          <h2>🚚 Supply Market — Buy Raw Materials!</h2>
          <p class="section-sub">Tip: Buying <strong>Bulk 3-Packs</strong> lowers your cost per toy so you keep MORE profit!</p>
        </div>
        <button type="button" class="btn-pill btn-gold" data-action="switch-tab" data-tab="build">
          🛠️ Back to Build Bench
        </button>
      </div>
      <div class="market-grid">${matCardsHtml}</div>

      <div class="section-head">
        <div>
          <h2>⚡ Factory Upgrades — Reinvest Your Profits!</h2>
          <p class="section-sub">Great businesses invest profit in better tools so every future toy earns even more.</p>
        </div>
      </div>
      <div class="upgrade-grid">${upCardsHtml}</div>
    </div>
  `;
}

/** Renders the Money Book & Econ Badges modal contents. */
function renderMoneyBookModal() {
  const body = byId('money-book-body');
  if (!body) return;
  const E = econ();

  const badgesHtml =
      E.ECON_BADGES
          .map((b) => {
            const unlocked = state.unlockedBadges.includes(b.id);
            return `<div class="badge-card ${unlocked ? 'unlocked' : ''}">
      <div class="badge-title">${unlocked ? b.emoji : '🔒'} ${
                escapeHtml(b.name)}</div>
      <div class="badge-desc">${escapeHtml(b.description)}</div>
      ${
                unlocked ? `<div class="badge-lesson">💡 ${
                               escapeHtml(b.lesson)}</div>` :
                           ''}
    </div>`;
          })
          .join('');

  const ledgerHtml = state.ledger.length === 0 ?
      `<p class="section-sub">No sales yet — craft and sell a toy to see your first profit receipt!</p>` :
      state.ledger.slice(0, 15)
          .map((r) => {
            const toy = E.getToy(r.toyId);
            const profitNum = Number(r.profit);
            return `<div class="ledger-row">
          <span>Day ${Number(r.day)} • ${escapeHtml(r.customerEmoji)} ${
                escapeHtml(toy.emoji)} ${escapeHtml(toy.shortName)} ${
                r.wasHot ? '🔥' : ''}</span>
          <span>Sold $${Number(r.salePrice)} − Cost $${
                Number(r.partsCost)} = <strong style="color:#15803d;">${
                profitNum >= 0 ? `+$${profitNum}` :
                                 `-$${Math.abs(profitNum)}`}</strong></span>
        </div>`;
          })
          .join('');

  body.innerHTML = `
    <div class="formula-banner">
      <div class="formula-box">
        <span>💵 Total Earned</span>
        <strong>$${Number(state.totalRevenue)}</strong>
      </div>
      <span class="formula-op">−</span>
      <div class="formula-box">
        <span>🪵 Parts Cost</span>
        <strong>$${Number(state.totalCogs)}</strong>
      </div>
      <span class="formula-op">=</span>
      <div class="formula-box profit-box">
        <span>📈 Total Profit</span>
        <strong>$${Number(state.totalProfit)}</strong>
      </div>
    </div>

    <h3 style="margin-bottom:8px;">🏅 Economics Explorer Badges (${
      state.unlockedBadges.length}/${E.ECON_BADGES.length})</h3>
    <div class="badge-grid">${badgesHtml}</div>

    <h3 style="margin-bottom:8px;">🧾 Recent Toy Receipts</h3>
    <div class="ledger-list">${ledgerHtml}</div>
  `;
}

/** Renders the End-of-Day Summary modal if pending. */
function renderDaySummaryModal() {
  const modal = byId('modal-day-summary');
  const body = byId('day-summary-body');
  const title = byId('day-summary-title');
  if (!modal || !body) return;
  if (!state.pendingDaySummary) {
    modal.hidden = true;
    return;
  }
  const sum = state.pendingDaySummary;
  const E = econ();
  const nextEvId = sum.nextEvent && sum.nextEvent.id ? sum.nextEvent.id :
                                                       state.marketEventId;
  const nextEv = E.getMarketEvent(nextEvId);
  const saleMat = E.getMaterial(nextEv.saleMaterialId);
  const dayProfit = Number(sum.profit);

  if (title) title.textContent = `🌙 Day ${Number(sum.day)} Workshop Report!`;
  body.innerHTML = `
    <div class="formula-banner">
      <div class="formula-box">
        <span>💵 Revenue</span>
        <strong>$${Number(sum.revenue)}</strong>
      </div>
      <span class="formula-op">−</span>
      <div class="formula-box">
        <span>🪵 Parts Cost</span>
        <strong>$${Number(sum.cogs || 0)}</strong>
      </div>
      <span class="formula-op">=</span>
      <div class="formula-box profit-box">
        <span>📈 Day Profit</span>
        <strong>${
      dayProfit >= 0 ? `+$${dayProfit}` : `-$${Math.abs(dayProfit)}`}</strong>
      </div>
    </div>
    <p class="section-sub" style="text-align:center;">
      Toys Sold Today: <strong>🧸 ${Number(sum.toysSold)}</strong> •
      Cash in Register: <strong>🪙 $${Number(sum.endingCash)}</strong>
    </p>
    <div class="next-day-preview">
      <div><strong>☀️ Tomorrow's Town Toy News (Day ${
      Number(state.day)}):</strong></div>
      <div style="margin-top:6px;">🔥 ${escapeHtml(nextEv.emoji)} ${
      escapeHtml(nextEv.headline)}</div>
      <div style="margin-top:4px;">🏷️ Flash Sale at Supply Market: <strong>${
      escapeHtml(saleMat.emoji)} ${escapeHtml(saleMat.name)}</strong>!</div>
    </div>
    <button type="button" class="btn-big btn-green" data-action="dismiss-day-summary">
      ☀️ Open Factory for Day ${Number(state.day)}!
    </button>
  `;
  modal.hidden = false;
}

/** Renders the full application UI. */
function render() {
  if (!state) return;
  renderHud();
  renderNewsBanner();
  renderGrantBanner();
  renderToast();
  renderTabs();

  const roomEl = byId('room-content');
  if (roomEl) {
    if (activeTab === 'shop') {
      roomEl.innerHTML = renderShopRoom();
    } else if (activeTab === 'market') {
      roomEl.innerHTML = renderMarketRoom();
    } else {
      roomEl.innerHTML = renderBuildRoom();
    }
  }
  renderDaySummaryModal();
}

/**
 * Announces all newly unlocked economics badges.
 * @param {!Array<string>} badgeIds
 */
function celebrateBadges(badgeIds) {
  if (!badgeIds || badgeIds.length === 0) return;
  const E = econ();
  const unlocked =
      badgeIds.map((id) => E.ECON_BADGES.find((item) => item.id === id))
          .filter(Boolean);
  if (unlocked.length > 0) {
    const names = unlocked.map((b) => `${b.emoji} ${b.name}`).join(' + ');
    showToast(`🏅 New Econ Badge Unlocked: ${names}!`, 'badge');
    burstConfetti();
  }
}

/** Persists state to localStorage and re-renders the UI. */
function saveAndRender() {
  econ().saveState(state);
  render();
}

/**
 * Plays celebration feedback after any completed toy sale.
 * @param {!Object} res Sale result object.
 * @param {string} toastText Feedback message.
 */
function completeSaleEffects(res, toastText) {
  const A = audio();
  A.playCashRegister();
  pulseCash();
  burstConfetti();
  showToast(toastText, 'good');
  celebrateBadges(res.newBadges);
  if (res.dayAdvanced) A.playDayChime();
  saveAndRender();
}

/**
 * Checks whether any modal dialog is currently visible.
 * @return {boolean}
 */
function isAnyModalOpen() {
  return ['modal-money-book', 'modal-reset', 'modal-day-summary'].some((id) => {
    const el = byId(id);
    return Boolean(el && !el.hidden);
  });
}

/**
 * Central action dispatcher used by click delegation and unit tests.
 * @param {string} action
 * @param {!Object=} payload
 */
function handleAction(action, payload = {}) {
  const E = econ();
  const A = audio();

  if (action === 'switch-tab') {
    if (['build', 'shop', 'market'].includes(payload.tab)) {
      activeTab = payload.tab;
      A.playToggle();
      render();
    }
    return;
  }

  if (action === 'toggle-mode') {
    const nextMode = state.mode === 'tycoon' ? 'junior' : 'tycoon';
    E.setMode(state, nextMode);
    A.playToggle();
    showToast(
        nextMode === 'tycoon' ?
            '🚀 Tycoon Mode (Ages 8–10): 3-tier pricing, haggling & bigger bonuses!' :
            '🌱 Junior Maker Mode (Ages 5–7): one-tap friendly sales & coin counters!',
        'info');
    saveAndRender();
    return;
  }

  if (action === 'toggle-sound') {
    A.setMuted(!A.isMuted());
    if (!A.isMuted()) A.playToggle();
    renderHud();
    return;
  }

  if (action === 'open-money-book') {
    A.playToggle();
    renderMoneyBookModal();
    const m = byId('modal-money-book');
    if (m) m.hidden = false;
    return;
  }

  if (action === 'open-reset') {
    A.playToggle();
    const m = byId('modal-reset');
    if (m) m.hidden = false;
    return;
  }

  if (action === 'close-modals') {
    const mb = byId('modal-money-book');
    const mr = byId('modal-reset');
    const wasOpen = Boolean((mb && !mb.hidden) || (mr && !mr.hidden));
    if (mb) mb.hidden = true;
    if (mr) mr.hidden = true;
    if (wasOpen) A.playToggle();
    return;
  }

  if (action === 'confirm-reset') {
    const mode = payload.mode === 'tycoon' ? 'tycoon' : 'junior';
    E.clearSavedState();
    state = E.createInitialState({mode});
    E.saveState(state);
    activeTab = 'build';
    const mr = byId('modal-reset');
    if (mr) mr.hidden = true;
    A.playDayChime();
    showToast('🏭 Brand new factory opened! Pick a toy to build!', 'good');
    render();
    return;
  }

  if (action === 'start-craft') {
    const res = E.startAssembly(state, payload.toyId);
    if (!res.ok) {
      showToast(res.error, 'warn');
      return;
    }
    A.playToggle();
    activeTab = 'build';
    E.saveState(state);
    render();
    return;
  }

  if (action === 'jump-build-toy') {
    activeTab = 'build';
    if (!state.activeBench && E.canCraftToy(state, payload.toyId) &&
        state.shelf.length < E.MAX_SHELF_SLOTS) {
      E.startAssembly(state, payload.toyId);
      E.saveState(state);
    } else if (!E.canCraftToy(state, payload.toyId)) {
      showToast('Tip: Buy any missing parts at the 🚚 Supply Market!', 'info');
    }
    A.playToggle();
    render();
    return;
  }

  if (action === 'cancel-bench') {
    const res = E.cancelAssembly(state);
    if (res.ok) {
      A.playToggle();
      showToast('↩ Parts returned to your bin!', 'info');
      E.saveState(state);
      render();
    }
    return;
  }

  if (action === 'tap-bench') {
    if (!state.activeBench) return;
    const toy = E.getToy(state.activeBench.toyId);
    const soundType =
        state.activeBench.step === 1 ? toy.step1Sound : toy.step2Sound;
    const res = E.tapAssemblyStep(state);
    if (!res.ok) return;

    if (res.stepCompleted) {
      A.playStepComplete();
      showToast(
          res.step === 2 ? '✨ Step 1 complete! Now attach the moving parts!' :
                           '🎨 Awesome build! Now paint and add a sticker!',
          'good');
    } else if (soundType === 'wood') {
      A.playWoodTap();
    } else if (soundType === 'plush') {
      A.playPlushPuff();
    } else {
      A.playGearClick();
    }

    bounceActive = true;
    E.saveState(state);
    render();
    bounceActive = false;
    return;
  }

  if (action === 'set-primary-color') {
    E.customizeBenchToy(state, {primaryColor: payload.color});
    A.playPaintSwoosh();
    E.saveState(state);
    render();
    return;
  }

  if (action === 'set-accent-color') {
    E.customizeBenchToy(state, {accentColor: payload.color});
    A.playPaintSwoosh();
    E.saveState(state);
    render();
    return;
  }

  if (action === 'set-sticker') {
    E.customizeBenchToy(state, {stickerId: payload.sticker});
    A.playToggle();
    E.saveState(state);
    render();
    return;
  }

  if (action === 'finish-paint') {
    const res = E.finishPaintStep(state);
    if (res.ok) {
      A.playStepComplete();
      E.saveState(state);
      render();
    }
    return;
  }

  if (action === 'complete-toy') {
    const res = E.completeAssembly(state);
    if (!res.ok) return;
    A.playBoxPop();
    burstConfetti();
    const toy = E.getToy(res.toy.toyId);
    const hasBuyer =
        state.customers.some((c) => c.wantedToyId === res.toy.toyId);
    showToast(
        hasBuyer ?
            `🎁 ${toy.name} packed! Head to 🏪 Shop Counter to sell it!` :
            `🎁 ${toy.name} placed on your Display Shelf!`,
        'good');
    E.saveState(state);
    render();
    return;
  }

  if (action === 'select-tier') {
    const cust = state.customers.find((c) => c.uid === payload.custUid);
    if (cust && ['bargain', 'fair', 'premium'].includes(payload.tier)) {
      cust.selectedTier = payload.tier;
      cust.haggleOffer = null;
      A.playToggle();
      saveAndRender();
    }
    return;
  }

  if (action === 'sell-toy') {
    const requestedTier =
        state.mode === 'junior' ? 'fair' : (payload.tier || 'fair');
    const res =
        E.attemptSale(state, payload.custUid, payload.toyUid, requestedTier);
    if (!res.ok) {
      showToast(res.error, 'warn');
      return;
    }
    if (res.outcome === 'haggle') {
      A.playHaggle();
      showToast(`🤔 ${res.message}`, 'warn');
      saveAndRender();
      return;
    }
    completeSaleEffects(
        res,
        `🪙 Sold for $${res.salePrice}! (Cost $${res.partsCost} → Profit +$${
            res.profit}!)`);
    return;
  }

  if (action === 'accept-haggle') {
    const res = E.acceptCounterOffer(state, payload.custUid, payload.toyUid);
    if (!res.ok) return;
    completeSaleEffects(
        res, `🤝 Deal! Sold for $${res.salePrice} (Profit +$${res.profit}!)`);
    return;
  }

  if (action === 'decline-haggle') {
    const cust = state.customers.find((c) => c.uid === payload.custUid);
    if (cust) {
      cust.haggleOffer = null;
      cust.selectedTier = 'fair';
      A.playToggle();
      saveAndRender();
    }
    return;
  }

  if (action === 'clear-toy') {
    const res = E.quickClearToy(state, payload.toyUid);
    if (res.ok) {
      A.playCoinBuy();
      showToast(
          `♻️ Sold to wholesale bin for $${res.refund} to free shelf space!`,
          'info');
      E.saveState(state);
      render();
    }
    return;
  }

  if (action === 'buy-pack') {
    const res = E.buyMaterialPack(state, payload.materialId, payload.packType);
    if (!res.ok) {
      showToast(res.error, 'warn');
      return;
    }
    A.playCoinBuy();
    const mat = E.getMaterial(payload.materialId);
    const saveMsg = res.savings > 0 ? ` (Saved $${res.savings}!)` : '';
    showToast(
        `📦 Bought +${res.qty} ${mat.shortName} for $${res.spent}${saveMsg}`,
        'good');
    celebrateBadges(res.newBadges);
    E.saveState(state);
    render();
    return;
  }

  if (action === 'buy-upgrade') {
    const res = E.buyUpgrade(state, payload.upgradeId);
    if (!res.ok) {
      showToast(res.error, 'warn');
      return;
    }
    A.playUpgradeFanfare();
    burstConfetti();
    showToast(`⚡ Upgrade Unlocked: ${res.upgrade.name}!`, 'badge');
    celebrateBadges(res.newBadges);
    E.saveState(state);
    render();
    return;
  }

  if (action === 'claim-grant') {
    const res = E.claimRecycleGrant(state);
    if (res.ok) {
      A.playUpgradeFanfare();
      burstConfetti();
      showToast('♻️ Claimed 2 Wood + 1 Gears! Go build a Wooden Train!', 'good');
      activeTab = 'build';
      E.saveState(state);
      render();
    }
    return;
  }

  if (action === 'next-day') {
    E.advanceDay(state);
    A.playDayChime();
    E.saveState(state);
    render();
    return;
  }

  if (action === 'dismiss-day-summary') {
    E.dismissDaySummary(state);
    A.playToggle();
    E.saveState(state);
    render();
  }
}

/** Handles delegated clicks across the entire app shell. */
function onRootClick(ev) {
  const target = ev.target && ev.target.closest ?
      ev.target.closest('[data-action]') :
      null;
  if (!target) return;
  const ds = target.dataset || {};
  handleAction(ds.action, {
    tab: ds.tab,
    mode: ds.mode,
    toyId: ds.toy,
    toyUid: ds.toyUid,
    custUid: ds.cust,
    tier: ds.tier,
    color: ds.color,
    sticker: ds.sticker,
    materialId: ds.material,
    packType: ds.pack,
    upgradeId: ds.upgrade,
  });
}

/** Keyboard shortcuts: 1/2/3 switch rooms, Space/Enter taps workbench. */
function onKeyDown(ev) {
  if (!state) return;
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (ev.key === 'Escape') {
    handleAction('close-modals');
    return;
  }
  if (isAnyModalOpen()) return;
  if (ev.key === '1') {
    handleAction('switch-tab', {tab: 'build'});
  } else if (ev.key === '2') {
    handleAction('switch-tab', {tab: 'shop'});
  } else if (ev.key === '3') {
    handleAction('switch-tab', {tab: 'market'});
  } else if (
      (ev.key === ' ' || ev.key === 'Enter') && activeTab === 'build' &&
      state.activeBench &&
      (state.activeBench.step === 1 || state.activeBench.step === 2)) {
    const isInteractive = Boolean(
        ev.target && ev.target.closest &&
        ev.target.closest('button, a, input, select, textarea'));
    if (isInteractive) return;
    if (ev.preventDefault) ev.preventDefault();
    handleAction('tap-bench');
  }
}

/** Initializes the game from saved state or creates a fresh factory. */
function init() {
  const E = econ();
  state = E.loadState() || E.createInitialState({mode: 'junior'});
  activeTab = 'build';
  if (!initialized) {
    initialized = true;
    const appRoot = byId('app-root');
    if (appRoot) appRoot.addEventListener('click', onRootClick);
    if (typeof document !== 'undefined') {
      document.addEventListener('keydown', onKeyDown);
    }
  }
  render();
}

/** Resets module globals cleanly for isolated Node unit tests. */
function resetForTesting() {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  if (confettiRaf && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(confettiRaf);
  }
  if (initialized) {
    const appRoot = byId('app-root');
    if (appRoot && appRoot.removeEventListener) {
      appRoot.removeEventListener('click', onRootClick);
    }
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener('keydown', onKeyDown);
    }
  }
  state = null;
  activeTab = 'build';
  lastToast = null;
  bounceActive = false;
  initialized = false;
  confettiParticles = [];
  confettiRaf = 0;
}

/** @return {?Object} */
function getState() {
  return state;
}

if (typeof document !== 'undefined' && document.readyState !== 'loading') {
  init();
} else if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', init);
}

const api = {
  init,
  render,
  handleAction,
  getState,
  resetForTesting,
  escapeHtml,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
root.ToyFactoryGame = api;
})(typeof window !== 'undefined' ? window : globalThis);
