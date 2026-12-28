/**
 * @fileoverview Automated unit tests for ToyCraft Factory economics engine,
 * SVG toy & customer renderer, Web Audio synthesizer, and UI controller.
 */

const assert = require('assert');

/**
 * Creates a lightweight mock DOMTokenList.
 * @return {!Object}
 */
function makeClassList() {
  const classes = new Set();
  return {
    add(...names) {
      names.forEach((n) => classes.add(n));
    },
    remove(...names) {
      names.forEach((n) => classes.delete(n));
    },
    toggle(name, force) {
      if (force === undefined) {
        if (classes.has(name)) {
          classes.delete(name);
        } else {
          classes.add(name);
        }
      } else if (force) {
        classes.add(name);
      } else {
        classes.delete(name);
      }
    },
    contains(name) {
      return classes.has(name);
    },
  };
}

const elements = {};
/**
 * Creates a mock DOM element tracking listeners, innerHTML, and reflow reads.
 * @param {string} id Element id or tag.
 * @return {!Object}
 */
function makeEl(id) {
  let innerHtmlVal = '';
  let reflowCount = 0;
  const children = [];
  return {
    id,
    get innerHTML() {
      return innerHtmlVal;
    },
    set innerHTML(val) {
      innerHtmlVal = String(val);
      children.length = 0;
    },
    get offsetWidth() {
      reflowCount += 1;
      return 120;
    },
    get _reflowCount() {
      return reflowCount;
    },
    children,
    parentNode: null,
    appendChild(child) {
      child.parentNode = this;
      children.push(child);
      return child;
    },
    removeChild(child) {
      const idx = children.indexOf(child);
      if (idx >= 0) children.splice(idx, 1);
      child.parentNode = null;
      return child;
    },
    textContent: '',
    value: '',
    disabled: false,
    hidden: false,
    style: {},
    dataset: {},
    classList: makeClassList(),
    listeners: {},
    addEventListener(ev, fn) {
      if (!this.listeners[ev]) this.listeners[ev] = [];
      this.listeners[ev].push(fn);
    },
    removeEventListener(ev, fn) {
      if (!this.listeners[ev]) return;
      this.listeners[ev] = this.listeners[ev].filter((f) => f !== fn);
    },
    dispatchEvent(ev, payload) {
      for (const fn of (this.listeners[ev] || [])) fn(payload || {});
    },
    setAttribute(k, v) {
      this[k] = v;
    },
    getAttribute(k) {
      return this[k] ?? null;
    },
    closest() {
      return null;
    },
    getBoundingClientRect() {
      return {left: 0, top: 0, width: 300, height: 200};
    },
    getContext() {
      return {
        clearRect() {},
        save() {},
        restore() {},
        translate() {},
        rotate() {},
        fillRect() {},
      };
    },
  };
}

const storageData = {};
let storageThrowMode = false;
global.localStorage = {
  getItem(k) {
    if (storageThrowMode) throw new Error('Storage denied');
    return Object.prototype.hasOwnProperty.call(storageData, k) ?
        storageData[k] :
        null;
  },
  setItem(k, v) {
    if (storageThrowMode) throw new Error('Quota exceeded');
    storageData[k] = String(v);
  },
  removeItem(k) {
    if (storageThrowMode) throw new Error('Storage denied');
    delete storageData[k];
  },
  clear() {
    for (const k of Object.keys(storageData)) delete storageData[k];
  },
};

const docListeners = {};
global.window = {
  innerWidth: 1200,
  innerHeight: 800,
  addEventListener() {},
  AudioContext: null,
  webkitAudioContext: null,
};

global.document = {
  readyState: 'loading',
  body: makeEl('body'),
  getElementById(id) {
    if (!elements[id]) {
      const el = makeEl(id);
      if (id.startsWith('modal-')) el.hidden = true;
      elements[id] = el;
    }
    return elements[id];
  },
  querySelectorAll() {
    return [];
  },
  querySelector() {
    return null;
  },
  createElement(tag) {
    return makeEl(tag);
  },
  addEventListener(ev, fn) {
    if (!docListeners[ev]) docListeners[ev] = [];
    docListeners[ev].push(fn);
  },
  removeEventListener(ev, fn) {
    if (!docListeners[ev]) return;
    docListeners[ev] = docListeners[ev].filter((f) => f !== fn);
  },
};

// Track real positive timer and animation-frame handles so leaks fail loudly.
let nextTimerId = 1;
const activeTimeouts = new Map();
const activeRafs = new Map();
let clearedTimeoutCount = 0;

/**
 * Mock setTimeout returning positive integer IDs.
 * @param {function()} fn
 * @param {number=} ms
 * @return {number}
 */
global.setTimeout = (fn, ms) => {
  const id = nextTimerId++;
  activeTimeouts.set(id, {fn, ms: ms || 0});
  return id;
};

/**
 * Mock clearTimeout tracking cancellations.
 * @param {number} id
 */
global.clearTimeout = (id) => {
  if (activeTimeouts.delete(id)) clearedTimeoutCount += 1;
};

/**
 * Mock requestAnimationFrame returning positive integer IDs.
 * @param {function()} fn
 * @return {number}
 */
global.requestAnimationFrame = (fn) => {
  const id = nextTimerId++;
  activeRafs.set(id, fn);
  return id;
};

/**
 * Mock cancelAnimationFrame tracking cancellations.
 * @param {number} id
 */
global.cancelAnimationFrame = (id) => {
  activeRafs.delete(id);
};

/** Flushes all pending mock timeouts once. */
function flushTimeouts() {
  const batch = Array.from(activeTimeouts.entries());
  activeTimeouts.clear();
  for (const [, entry] of batch) entry.fn();
}

const Econ = require('./econ_engine.js');
const ToySVG = require('./toy_svg.js');
const AudioMod = require('./audio.js');
global.window.ToyFactoryEcon = Econ;
global.window.ToyFactorySVG = ToySVG;
global.window.ToyFactoryAudio = AudioMod;
const Game = require('./game.js');

let passed = 0;
let failed = 0;

/**
 * Deterministic sequence RNG helper.
 * @param {!Array<number>} seq Numbers in [0, 1).
 * @return {function(): number}
 */
function makeRng(seq) {
  let i = 0;
  return () => seq[i++ % seq.length];
}

/**
 * Runs an isolated unit test with fresh storage, deterministic Math.random,
 * clean timer/RAF registries, and reset mock DOM.
 * @param {string} name Test description.
 * @param {function()} fn Test body.
 */
function runTest(name, fn) {
  storageThrowMode = false;
  global.localStorage.clear();
  for (const k of Object.keys(elements)) delete elements[k];
  for (const k of Object.keys(docListeners)) delete docListeners[k];
  activeTimeouts.clear();
  activeRafs.clear();
  clearedTimeoutCount = 0;
  AudioMod.setMuted(false);
  global.window.AudioContext = null;
  global.window.webkitAudioContext = null;
  const realRandom = Math.random;
  Math.random = makeRng([0.1, 0.25, 0.4, 0.6, 0.8]);
  Game.resetForTesting();
  try {
    fn();
    console.log(`✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ FAIL: ${name}`);
    console.error('  ', err.stack || err.message || err);
    failed++;
  } finally {
    Math.random = realRandom;
    storageThrowMode = false;
    Game.resetForTesting();
  }
}

// ============================================================
// 1. CATALOG & ECONOMICS INVARIANTS
// ============================================================
console.log('\n--- Testing Toy Catalog & Economics Invariants ---');

runTest('Catalog defines 5 materials, 5 toys, 4 upgrades, 8 badges', () => {
  assert.strictEqual(Econ.MATERIALS.length, 5);
  assert.strictEqual(Econ.TOYS.length, 5);
  assert.strictEqual(Econ.UPGRADES.length, 4);
  assert.strictEqual(Econ.ECON_BADGES.length, 8);
  assert.strictEqual(Econ.MARKET_EVENTS.length, 5);
  assert.strictEqual(Econ.CUSTOMERS.length, 8);
  assert.strictEqual(typeof Econ.getCustomerDef, 'undefined');

  const expectedCosts = {train: 4, bear: 5, car: 6, rocket: 6, robot: 8};
  for (const toy of Econ.TOYS) {
    const cost = Econ.getStandardToyCost(toy.id);
    assert.strictEqual(cost, expectedCosts[toy.id]);
    assert(toy.basePrice > cost);
    assert.strictEqual(toy.stepLabels.length, 4);
  }
  assert.strictEqual(Econ.getStandardToyCost('unknown'), 0);
});

runTest(
    'Initial state starts playable with starter parts, cash, and customers',
    () => {
      const s =
          Econ.createInitialState({mode: 'junior', rng: makeRng([0.0, 0.2])});
      assert.strictEqual(s.version, Econ.STATE_VERSION);
      assert.strictEqual(s.mode, 'junior');
      assert.strictEqual(s.day, 1);
      assert.strictEqual(s.cash, 6);
      assert.strictEqual(Econ.canCraftToy(s, 'train'), true);
      assert.strictEqual(Econ.canCraftToy(s, 'bear'), true);
      assert.strictEqual(s.customers.length, 2);
      assert.strictEqual(s.customers[0].wantedToyId, 'train');
      assert.strictEqual(s.customers[1].wantedToyId, 'bear');
      assert(
          typeof s.customers[0].greeting === 'string' &&
          s.customers[0].greeting.length > 0);
      assert.strictEqual(Econ.needsRecycleGrant(s), false);
    });

// ============================================================
// 2. MATERIAL MARKET, BULK DISCOUNTS & FIFO COST ACCOUNTING
// ============================================================
console.log('\n--- Testing Supply Market, Bulk Packs & FIFO Costs ---');

runTest(
    'Buying single & bulk packs deducts exact cash and tracks FIFO costs',
    () => {
      const s = Econ.createInitialState({mode: 'tycoon', rng: makeRng([0.0])});
      s.marketEventId = 'train_parade';  // plush is on sale; gears is regular
      s.cash = 20;
      s.inventory.gears = [];

      const nonSaleOpts = Econ.getMaterialBuyOptions(s, 'gears');
      assert.strictEqual(nonSaleOpts[0].isFlashSale, false);

      const singleRes = Econ.buyMaterialPack(s, 'gears', 'single');
      assert.strictEqual(singleRes.ok, true);
      assert.strictEqual(singleRes.spent, 2);
      assert.strictEqual(s.cash, 18);
      assert.deepStrictEqual(s.inventory.gears, [2]);

      const bulkRes = Econ.buyMaterialPack(s, 'gears', 'bulk');
      assert.strictEqual(bulkRes.ok, true);
      assert.strictEqual(bulkRes.spent, 5);
      assert.strictEqual(bulkRes.savings, 1);
      assert.strictEqual(s.cash, 13);
      assert.deepStrictEqual(s.inventory.gears, [2, 2, 2, 1]);

      const lockedWholesale = Econ.buyMaterialPack(s, 'gears', 'wholesale');
      assert.strictEqual(lockedWholesale.ok, false);
      assert.strictEqual(
          Econ.buyMaterialPack(s, 'unknown', 'single').ok, false);
    });

runTest(
    'Flash sales beat regular prices and preserve bulk/wholesale monotonicity',
    () => {
      const s = Econ.createInitialState({mode: 'tycoon', rng: makeRng([0.0])});
      for (const ev of Econ.MARKET_EVENTS) {
        s.marketEventId = ev.id;
        for (const mat of Econ.MATERIALS) {
          const opts = Econ.getMaterialBuyOptions(s, mat.id);
          const single = opts.find((o) => o.packType === 'single');
          const bulk = opts.find((o) => o.packType === 'bulk');
          const wholesale = opts.find((o) => o.packType === 'wholesale');
          const uSingle = single.price / single.qty;
          const uBulk = bulk.price / bulk.qty;
          const uWholesale = wholesale.price / wholesale.qty;
          assert(uBulk < uSingle);
          assert(uWholesale <= uBulk);
          if (ev.saleMaterialId === mat.id) {
            assert.strictEqual(single.isFlashSale, true);
            if (mat.unitPrice > 1) {
              assert.strictEqual(single.price, mat.unitPrice - 1);
              assert.strictEqual(single.qty, 1);
            } else {
              assert.strictEqual(single.price, 1);
              assert.strictEqual(single.qty, 2);
            }
          } else {
            assert.strictEqual(single.isFlashSale, false);
          }
        }
      }
    });

runTest('Cannot buy material pack when cash is insufficient', () => {
  const s = Econ.createInitialState({mode: 'junior', rng: makeRng([0.2])});
  s.cash = 1;
  const res = Econ.buyMaterialPack(s, 'battery', 'single');
  assert.strictEqual(res.ok, false);
  assert.strictEqual(s.cash, 1);
});

// ============================================================
// 3. STEP-BY-STEP TOY ASSEMBLY, BOUNDARIES & FIFO REFUND
// ============================================================
console.log('\n--- Testing Step-by-Step Toy Assembly & Error Guards ---');

runTest(
    'Complete 4-step assembly creates customized toy on shelf with exact FIFO cost',
    () => {
      const s = Econ.createInitialState({mode: 'junior', rng: makeRng([0.1])});
      s.inventory.wood = [0, 1, 2];
      s.inventory.gears = [2, 3];

      const startRes = Econ.startAssembly(s, 'train');
      assert.strictEqual(startRes.ok, true);
      assert.strictEqual(s.activeBench.step, 1);
      assert.strictEqual(s.activeBench.partsCost, 3);
      assert.deepStrictEqual(s.inventory.wood, [2]);
      assert.deepStrictEqual(s.inventory.gears, [3]);

      // Out-of-sequence paint/complete calls fail cleanly during Step 1.
      assert.strictEqual(Econ.finishPaintStep(s).ok, false);
      assert.strictEqual(Econ.completeAssembly(s).ok, false);

      assert.strictEqual(Econ.tapAssemblyStep(s).stepCompleted, false);
      assert.strictEqual(Econ.tapAssemblyStep(s).stepCompleted, false);
      assert.strictEqual(Econ.tapAssemblyStep(s).stepCompleted, true);
      assert.strictEqual(s.activeBench.step, 2);

      Econ.tapAssemblyStep(s);
      Econ.tapAssemblyStep(s);
      assert.strictEqual(Econ.tapAssemblyStep(s).stepCompleted, true);
      assert.strictEqual(s.activeBench.step, 3);

      // Step 3 is not a tap step.
      assert.strictEqual(Econ.tapAssemblyStep(s).ok, false);
      Econ.customizeBenchToy(s, {
        primaryColor: '#3b82f6',
        accentColor: '#facc15',
        stickerId: 'star',
      });
      assert.strictEqual(Econ.finishPaintStep(s).ok, true);
      assert.strictEqual(s.activeBench.step, 4);

      const doneRes = Econ.completeAssembly(s);
      assert.strictEqual(doneRes.ok, true);
      assert.strictEqual(s.activeBench, null);
      assert.strictEqual(s.shelf.length, 1);
      assert.strictEqual(s.shelf[0].toyId, 'train');
      assert.strictEqual(s.shelf[0].partsCost, 3);
      assert.strictEqual(s.shelf[0].primaryColor, '#3b82f6');
      assert.strictEqual(s.shelf[0].stickerId, 'star');
    });

runTest(
    'Canceling assembly restores non-uniform FIFO order to the FRONT of inventory',
    () => {
      const s = Econ.createInitialState({mode: 'junior', rng: makeRng([0.1])});
      s.inventory.wood = [0, 1, 2];
      s.inventory.gears = [2, 3];

      assert.strictEqual(Econ.cancelAssembly(s).ok, false);  // idle bench guard
      assert.strictEqual(Econ.startAssembly(s, 'train').ok, true);
      assert.deepStrictEqual(s.inventory.wood, [2]);
      assert.deepStrictEqual(s.inventory.gears, [3]);

      assert.strictEqual(Econ.cancelAssembly(s).ok, true);
      assert.strictEqual(s.activeBench, null);
      assert.deepStrictEqual(s.inventory.wood, [0, 1, 2]);
      assert.deepStrictEqual(s.inventory.gears, [2, 3]);
    });

runTest(
    'startAssembly enforces shelf limit (5 vs 6), busy bench, missing parts, unknown toy',
    () => {
      const s = Econ.createInitialState({mode: 'junior', rng: makeRng([0.1])});
      assert.strictEqual(Econ.startAssembly(s, 'does_not_exist').ok, false);

      // Missing materials leaves inventory untouched.
      s.inventory.battery = [];
      const woodBefore = [...s.inventory.wood];
      assert.strictEqual(Econ.startAssembly(s, 'rocket').ok, false);
      assert.deepStrictEqual(s.inventory.wood, woodBefore);

      // Shelf at 5/6 allows starting; busy bench blocks a second start.
      for (let i = 0; i < 5; i++) {
        s.shelf.push({
          uid: `s_${i}`,
          toyId: 'train',
          partsCost: 4,
          primaryColor: '#ef4444',
          accentColor: '#facc15',
          stickerId: 'star',
        });
      }
      assert.strictEqual(Econ.startAssembly(s, 'train').ok, true);
      assert.strictEqual(Econ.startAssembly(s, 'bear').ok, false);
      assert.strictEqual(Econ.cancelAssembly(s).ok, true);

      // Shelf at 6/6 blocks startAssembly cleanly.
      s.shelf.push({
        uid: 's_5',
        toyId: 'train',
        partsCost: 4,
        primaryColor: '#ef4444',
        accentColor: '#facc15',
        stickerId: 'star',
      });
      assert.strictEqual(Econ.startAssembly(s, 'train').ok, false);
    });

runTest(
    'Helper Bot reduces taps to 2 and auto-advances mid-assembly bench at 2/3 taps',
    () => {
      const s = Econ.createInitialState({mode: 'tycoon', rng: makeRng([0.1])});
      s.cash = 100;
      assert.strictEqual(Econ.startAssembly(s, 'train').ok, true);
      Econ.tapAssemblyStep(s);
      Econ.tapAssemblyStep(s);
      assert.strictEqual(s.activeBench.step, 1);
      assert.strictEqual(s.activeBench.tapsInStep, 2);

      // Buying helper_bot mid-step immediately advances step 1 -> step 2 (no
      // 2/2 stall!).
      assert.strictEqual(Econ.buyUpgrade(s, 'helper_bot').ok, true);
      assert.strictEqual(Econ.getTapsPerStep(s), 2);
      assert.strictEqual(s.activeBench.step, 2);
      assert.strictEqual(s.activeBench.tapsInStep, 0);
      assert.strictEqual(s.activeBench.tapsRequired, 2);

      // Step 2 completes in 2 taps.
      assert.strictEqual(Econ.tapAssemblyStep(s).stepCompleted, false);
      assert.strictEqual(Econ.tapAssemblyStep(s).stepCompleted, true);
      assert.strictEqual(s.activeBench.step, 3);
    });

// ============================================================
// 4. PRICING ORACLES, DEMAND TRENDS, HAGGLING & QUICK CLEAR
// ============================================================
console.log('\n--- Testing Pricing Oracles, Haggling & Quick Clear ---');

runTest(
    'getEffectiveToyOffer literal oracles across tiers, upgrades, and Junior/Tycoon modes',
    () => {
      const s = Econ.createInitialState({mode: 'junior', rng: makeRng([0.0])});
      s.marketEventId =
          'train_parade';  // train base 8, hot +3 (junior) / +4 (tycoon)

      // Junior hot train: fair = 8 + 3 = 11, bargain = 9, premium = 14 (100%
      // chance)
      const jFair = Econ.getEffectiveToyOffer(s, 'train', 'fair');
      assert.strictEqual(jFair.trendBonus, 3);
      assert.strictEqual(jFair.price, 11);
      assert.strictEqual(
          Econ.getEffectiveToyOffer(s, 'train', 'bargain').price, 9);
      const jHotPrem = Econ.getEffectiveToyOffer(s, 'train', 'premium');
      assert.strictEqual(jHotPrem.price, 14);
      assert.strictEqual(jHotPrem.acceptanceChance, 1.0);

      // Junior non-hot bear: base 10 -> premium 12, chance 0.75
      const jBearPrem = Econ.getEffectiveToyOffer(s, 'bear', 'premium');
      assert.strictEqual(jBearPrem.price, 12);
      assert.strictEqual(jBearPrem.acceptanceChance, 0.75);

      // Tycoon hot train: fair = 8 + 4 = 12; non-hot bear premium chance = 0.35
      Econ.setMode(s, 'tycoon');
      assert.strictEqual(
          Econ.getEffectiveToyOffer(s, 'train', 'fair').trendBonus, 4);
      assert.strictEqual(
          Econ.getEffectiveToyOffer(s, 'train', 'fair').price, 12);
      assert.strictEqual(
          Econ.getEffectiveToyOffer(s, 'bear', 'premium').acceptanceChance,
          0.35);

      // paint_studio adds +2 to every toy; shop_window alone boosts non-hot
      // premium chance to 1.0
      s.cash = 100;
      Econ.buyUpgrade(s, 'paint_studio');
      assert.strictEqual(
          Econ.getEffectiveToyOffer(s, 'bear', 'fair').price, 12);
      Econ.buyUpgrade(s, 'shop_window');
      assert.strictEqual(
          Econ.getEffectiveToyOffer(s, 'bear', 'premium').acceptanceChance,
          1.0);
      // Hot train with tycoon (+4) + shop_window (+2) + paint_studio (+2) = 8 +
      // 8 = 16
      assert.strictEqual(
          Econ.getEffectiveToyOffer(s, 'train', 'fair').price, 16);

      // Unknown toy returns zeroed fallback safely.
      assert.strictEqual(Econ.getEffectiveToyOffer(s, 'nope', 'fair').price, 0);
    });

runTest(
    'Selling a toy updates cash, revenue, COGS, profit, ledger & badges with literal oracles',
    () => {
      const s = Econ.createInitialState({mode: 'junior', rng: makeRng([0.1])});
      s.marketEventId = 'train_parade';  // Junior hot train fair price = 11
      s.customers[0].wantedToyId = 'train';
      s.shelf.push({
        uid: 'toy_test_1',
        toyId: 'train',
        partsCost: 4,
        primaryColor: '#ef4444',
        accentColor: '#facc15',
        stickerId: 'star',
      });

      // Wrong customer toy / missing IDs fail cleanly.
      assert.strictEqual(
          Econ.attemptSale(s, 'bad_cust', 'toy_test_1').ok, false);
      assert.strictEqual(
          Econ.attemptSale(s, s.customers[0].uid, 'bad_toy').ok, false);
      s.customers[1].wantedToyId = 'bear';
      assert.strictEqual(
          Econ.attemptSale(s, s.customers[1].uid, 'toy_test_1').ok, false);

      const res = Econ.attemptSale(
          s, s.customers[0].uid, 'toy_test_1', 'unknown_tier', makeRng([0.5]));
      assert.strictEqual(res.ok, true);
      assert.strictEqual(res.outcome, 'sold');
      assert.strictEqual(res.salePrice, 11);
      assert.strictEqual(res.profit, 7);
      assert.strictEqual(s.cash, 17);  // 6 + 11
      assert.strictEqual(s.totalRevenue, 11);
      assert.strictEqual(s.totalCogs, 4);
      assert.strictEqual(s.totalProfit, 7);
      assert.strictEqual(s.shelf.length, 0);
      assert.strictEqual(s.ledger.length, 1);
      assert(s.unlockedBadges.includes('first_sale'));
      assert(s.unlockedBadges.includes('trend_spotter'));
    });

runTest(
    'Premium acceptance boundaries, haggle contract guards, and stale haggle cleanup',
    () => {
      const s = Econ.createInitialState({mode: 'tycoon', rng: makeRng([0.1])});
      s.marketEventId =
          'rainy_day';  // bear hot; train non-hot (base 8, fair 8, prem 10)
      s.customers[0].wantedToyId = 'train';
      s.customers[1].wantedToyId = 'train';
      s.shelf.push(
          {
            uid: 'train_1',
            toyId: 'train',
            partsCost: 4,
            primaryColor: '#ef4444',
            accentColor: '#facc15',
            stickerId: 'star',
          },
          {
            uid: 'bear_1',
            toyId: 'bear',
            partsCost: 5,
            primaryColor: '#c08457',
            accentColor: '#f43f5e',
            stickerId: 'heart',
          });

      // Tycoon non-hot premium boundary: 0.35 triggers haggle with literal
      // counterPrice = 9
      const haggleRes = Econ.attemptSale(
          s, s.customers[0].uid, 'train_1', 'premium', makeRng([0.35]));
      assert.strictEqual(haggleRes.ok, true);
      assert.strictEqual(haggleRes.outcome, 'haggle');
      assert.strictEqual(haggleRes.askedPrice, 10);
      assert.strictEqual(haggleRes.counterPrice, 9);

      // Haggle contract guards: cannot accept counter-offer with wrong toy type
      // or wrong toyUid!
      assert.strictEqual(
          Econ.acceptCounterOffer(s, s.customers[0].uid, 'bear_1').ok, false);
      s.shelf.push({
        uid: 'train_2',
        toyId: 'train',
        partsCost: 4,
        primaryColor: '#ef4444',
        accentColor: '#facc15',
        stickerId: 'star',
      });
      assert.strictEqual(
          Econ.acceptCounterOffer(s, s.customers[0].uid, 'train_2').ok, false);

      // Selling train_1 to customer[1] clears stale haggleOffer on customer[0]!
      const directRes = Econ.attemptSale(
          s, s.customers[1].uid, 'train_1', 'premium', makeRng([0.34]));
      assert.strictEqual(directRes.outcome, 'sold');
      assert.strictEqual(directRes.salePrice, 10);
      assert.strictEqual(s.customers[0].haggleOffer, null);

      // Haggle on train_2 -> quickClearToy clears stale haggleOffer AND refunds
      // partsCost.
      Econ.attemptSale(
          s, s.customers[0].uid, 'train_2', 'premium', makeRng([0.99]));
      assert(s.customers[0].haggleOffer !== null);
      const clearRes = Econ.quickClearToy(s, 'train_2');
      assert.strictEqual(clearRes.ok, true);
      assert.strictEqual(clearRes.refund, 4);
      assert.strictEqual(s.customers[0].haggleOffer, null);

      // quickClearToy floors zero-cost recycled toy refund at $1 and rejects
      // unknown uid.
      s.shelf.push({
        uid: 'free_train',
        toyId: 'train',
        partsCost: 0,
        primaryColor: '#ef4444',
        accentColor: '#facc15',
        stickerId: 'star',
      });
      assert.strictEqual(Econ.quickClearToy(s, 'free_train').refund, 1);
      assert.strictEqual(Econ.quickClearToy(s, 'nope').ok, false);
    });

runTest('setMode to junior clears active Tycoon haggle offers', () => {
  const s = Econ.createInitialState({mode: 'tycoon', rng: makeRng([0.1])});
  s.marketEventId = 'rainy_day';
  s.customers[0].wantedToyId = 'train';
  s.shelf.push({
    uid: 't1',
    toyId: 'train',
    partsCost: 4,
    primaryColor: '#ef4444',
    accentColor: '#facc15',
    stickerId: 'star',
  });
  Econ.attemptSale(s, s.customers[0].uid, 't1', 'premium', makeRng([0.99]));
  assert(s.customers[0].haggleOffer !== null);
  Econ.setMode(s, 'junior');
  assert.strictEqual(s.customers[0].haggleOffer, null);
  assert.strictEqual(s.customers[0].selectedTier, 'fair');
});

runTest(
    'Day advances after 3 sales with summary, dayCogs, and fresh market trend',
    () => {
      const s = Econ.createInitialState({mode: 'junior', rng: makeRng([0.0])});
      const startEvent = s.marketEventId;
      for (let i = 0; i < Econ.SALES_PER_DAY; i++) {
        const cust = s.customers[0];
        const uid = `t_${i}`;
        s.shelf.push({
          uid,
          toyId: cust.wantedToyId,
          partsCost: 4,
          primaryColor: '#ef4444',
          accentColor: '#facc15',
          stickerId: 'star',
        });
        const res = Econ.attemptSale(s, cust.uid, uid, 'fair', makeRng([0.2]));
        assert.strictEqual(res.outcome, 'sold');
      }
      assert.strictEqual(s.day, 2);
      assert(s.pendingDaySummary !== null);
      assert.strictEqual(s.pendingDaySummary.day, 1);
      assert.strictEqual(s.pendingDaySummary.toysSold, 3);
      assert.strictEqual(s.pendingDaySummary.cogs, 12);
      assert.notStrictEqual(s.marketEventId, startEvent);
      Econ.dismissDaySummary(s);
      assert.strictEqual(s.pendingDaySummary, null);
    });

// ============================================================
// 5. UPGRADES & INDEPENDENT RECYCLE GRANT GUARDS
// ============================================================
console.log('\n--- Testing Upgrades & Recycle Grant Safety Net ---');

runTest(
    'Shiny Shop Window adds a 3rd customer; Wholesale Card unlocks 5-packs',
    () => {
      const s = Econ.createInitialState({mode: 'tycoon', rng: makeRng([0.2])});
      s.cash = 100;
      assert.strictEqual(s.customers.length, 2);
      assert.strictEqual(Econ.buyUpgrade(s, 'shop_window').ok, true);
      assert.strictEqual(s.customers.length, 3);
      assert.strictEqual(Econ.buyUpgrade(s, 'shop_window').ok, false);

      s.marketEventId =
          'train_parade';  // battery is non-sale ($3 single, $11 5-pack)
      assert.strictEqual(Econ.buyUpgrade(s, 'wholesale_card').ok, true);
      const res = Econ.buyMaterialPack(s, 'battery', 'wholesale');
      assert.strictEqual(res.ok, true);
      assert.strictEqual(res.qty, 5);
      assert.strictEqual(res.spent, 11);
      assert.strictEqual(res.savings, 4);
      assert.strictEqual(s.inventory.battery.length, 5);
    });

runTest(
    'needsRecycleGrant tests every guard independently from depleted baseline',
    () => {
      const makeDepleted = () => {
        const s =
            Econ.createInitialState({mode: 'junior', rng: makeRng([0.0])});
        // On space_week (battery sale), cheapest toy is train:
        // 2 wood ($2) + 1 gear ($2) = $4.
        s.marketEventId = 'space_week';
        s.cash = 0;
        s.shelf = [];
        s.activeBench = null;
        for (const m of Econ.MATERIALS) s.inventory[m.id] = [];
        return s;
      };

      // Baseline truly stuck -> true
      assert.strictEqual(Econ.needsRecycleGrant(makeDepleted()), true);

      // Guard 1: activeBench alone blocks grant
      const sBench = makeDepleted();
      sBench.activeBench = {
        toyId: 'train',
        step: 1,
        tapsInStep: 0,
        tapsRequired: 3,
        partsCost: 0,
        consumedCosts: {},
        primaryColor: '#ef4444',
        accentColor: '#facc15',
        stickerId: 'star',
      };
      assert.strictEqual(Econ.needsRecycleGrant(sBench), false);

      // Guard 2: non-empty shelf alone blocks grant
      const sShelf = makeDepleted();
      sShelf.shelf.push({
        uid: 'toy_1',
        toyId: 'train',
        partsCost: 4,
        primaryColor: '#ef4444',
        accentColor: '#facc15',
        stickerId: 'star',
      });
      assert.strictEqual(Econ.needsRecycleGrant(sShelf), false);

      // Guard 3: exact minCost boundary ($3 stuck vs $4 can buy parts for
      // train)
      const sBoundary = makeDepleted();
      sBoundary.cash = 3;
      assert.strictEqual(Econ.needsRecycleGrant(sBoundary), true);
      sBoundary.cash = 4;
      assert.strictEqual(Econ.needsRecycleGrant(sBoundary), false);

      // Guard 4: flash-sale reduction (grand_prix: wood 2-for-$1 -> train
      // minCost = $3)
      const sSale = makeDepleted();
      sSale.marketEventId = 'grand_prix';
      sSale.cash = 2;
      assert.strictEqual(Econ.needsRecycleGrant(sSale), true);
      sSale.cash = 3;
      assert.strictEqual(Econ.needsRecycleGrant(sSale), false);

      // Claiming grant unblocks crafting and prevents double-claim
      const sGrant = makeDepleted();
      assert.strictEqual(Econ.claimRecycleGrant(sGrant).ok, true);
      assert.strictEqual(Econ.canCraftToy(sGrant, 'train'), true);
      assert.strictEqual(Econ.needsRecycleGrant(sGrant), false);
      assert.strictEqual(Econ.claimRecycleGrant(sGrant).ok, false);
    });

// ============================================================
// 6. STRICT PERSISTENCE & CORRUPTION RECOVERY
// ============================================================
console.log('\n--- Testing Save/Load Strict Validation & Recovery ---');

runTest(
    'loadState persists valid state, clears cleanly, and rejects every corrupt shape',
    () => {
      const s = Econ.createInitialState({mode: 'tycoon', rng: makeRng([0.0])});
      s.cash = 42;
      s.totalProfit = 19;
      Econ.saveState(s);

      const loaded = Econ.loadState();
      assert(loaded !== null);
      assert.strictEqual(loaded.cash, 42);
      assert.strictEqual(loaded.totalProfit, 19);
      assert.strictEqual(loaded.mode, 'tycoon');

      // Corrupt / adversarial payloads must all return null safely (never
      // throw!).
      const badPayloads = [
        '{not-valid-json',
        'null',
        '42',
        '[]',
        JSON.stringify({...s, version: 999}),
        JSON.stringify({...s, cash: -5}),
        JSON.stringify({...s, cash: '10'}),
        JSON.stringify({...s, inventory: []}),
        JSON.stringify({...s, inventory: {...s.inventory, wood: ['bad']}}),
        JSON.stringify({...s, customers: []}),
        JSON.stringify({
          ...s,
          customers: [{uid: 'c1', charId: 'bear', wantedToyId: 'ghost'}]
        }),
        JSON.stringify({
          ...s,
          customers: [{uid: 'c1', charId: 'unknown', wantedToyId: 'train'}]
        }),
        JSON.stringify(
            {...s, shelf: [{uid: 't1', toyId: 'ghost', partsCost: 2}]}),
        JSON.stringify({
          ...s,
          activeBench: {
            toyId: 'ghost',
            step: 1,
            tapsInStep: 0,
            tapsRequired: 3,
            partsCost: 2,
            consumedCosts: {}
          }
        }),
        JSON.stringify({
          ...s,
          activeBench: {
            toyId: 'train',
            step: 9,
            tapsInStep: 0,
            tapsRequired: 3,
            partsCost: 2,
            consumedCosts: {}
          }
        }),
      ];
      for (const raw of badPayloads) {
        global.localStorage.setItem(Econ.STORAGE_KEY, raw);
        assert.strictEqual(
            Econ.loadState(), null,
            `Expected null for corrupt payload: ${raw}`);
      }

      // clearSavedState removes key; storage exceptions never throw.
      Econ.saveState(s);
      Econ.clearSavedState();
      assert.strictEqual(Econ.loadState(), null);

      storageThrowMode = true;
      assert.doesNotThrow(() => Econ.saveState(s));
      assert.doesNotThrow(() => Econ.clearSavedState());
      assert.strictEqual(Econ.loadState(), null);
    });

// ============================================================
// 7. SVG RENDERER, PROTOTYPE SAFETY & WEB AUDIO TESTS
// ============================================================
console.log('\n--- Testing SVG Renderer, Sanitization & Procedural Audio ---');

runTest(
    'All 5 toys render progressive stages, boxed gift wrap, and resist injection/prototype keys',
    () => {
      for (const toy of Econ.TOYS) {
        const step1Tap0 = ToySVG.renderToySVG(
            toy.id, {step: 1, tapsInStep: 0, tapsRequired: 3});
        const step1Tap1 = ToySVG.renderToySVG(
            toy.id, {step: 1, tapsInStep: 1, tapsRequired: 3});
        const step1Tap2 = ToySVG.renderToySVG(
            toy.id, {step: 1, tapsInStep: 2, tapsRequired: 3});
        // Progressive assembly must visibly add elements across taps 0 -> 1 ->
        // 2!
        assert(
            step1Tap1.length > step1Tap0.length,
            `${toy.id} tap 1 should add SVG parts`);
        assert(
            step1Tap2.length > step1Tap1.length,
            `${toy.id} tap 2 should add SVG parts`);

        // Helper bot (2 taps): tap 1 gives progress=0.5 -> reveals mid-step
        // parts on ALL 5 toys!
        const botTap1 = ToySVG.renderToySVG(
            toy.id, {step: 1, tapsInStep: 1, tapsRequired: 2});
        assert.strictEqual(
            botTap1, step1Tap2,
            `${toy.id} helper_bot tap 1 must reach mid-stage`);

        const unboxed = ToySVG.renderToySVG(toy.id, {
          step: 4,
          boxed: false,
          primaryColor: '#22c55e',
          accentColor: '#facc15',
          stickerId: 'star',
        });
        const boxed = ToySVG.renderToySVG(toy.id, {
          step: 4,
          boxed: true,
          primaryColor: '#22c55e',
          accentColor: '#facc15',
          stickerId: 'star',
        });
        assert(
            boxed.includes('#fef3c7') &&
            !unboxed.includes('y="168" width="172"'));
      }

      // Adversarial prototype-property, 5-digit hex, and XSS inputs are
      // neutralized.
      const hostile = ToySVG.renderToySVG('train"><script>alert(1)</script>', {
        step: 4,
        primaryColor: '#12345',
        accentColor: 'red" onload="x()',
        stickerId: 'toString',
      });
      assert(!hostile.includes('<script>'));
      assert(!hostile.includes('onload='));
      assert(!hostile.includes('#12345'));
      assert(!hostile.includes('function toString'));
    });

runTest(
    'Materials, owl tufts, prototype-safe customer avatars, and upgrades render cleanly',
    () => {
      for (const mat of Econ.MATERIALS) {
        const s = ToySVG.renderMaterialSVG(mat.id);
        assert(s.includes('<svg') && s.includes('</svg>'));
      }
      for (const cust of Econ.CUSTOMERS) {
        for (const mood of ['happy', 'excited', 'thinking']) {
          const s = ToySVG.renderCustomerSVG(cust.id, mood);
          assert(s.includes('<svg') && s.includes('</svg>'));
        }
      }
      // Owl must render ear tufts (<path ...>), distinct from round bear ears.
      const owlSvg = ToySVG.renderCustomerSVG('owl', 'happy');
      assert(
          owlSvg.includes('M18,28 L12,12'),
          'Owl should render distinct ear tufts');
      // Prototype key falls back cleanly to bear without "undefined" fills.
      const protoCust = ToySVG.renderCustomerSVG('constructor', 'happy');
      assert(!protoCust.includes('fill="undefined"'));
      assert(protoCust.includes('#b47443'));

      for (const up of Econ.UPGRADES) {
        const s = ToySVG.renderUpgradeSVG(up.id);
        assert(s.includes('<svg') && s.includes('</svg>'));
      }
    });

runTest(
    'Web Audio API safely no-ops without AudioContext and schedules tones when available',
    () => {
      assert.strictEqual(AudioMod.isMuted(), false);
      assert.doesNotThrow(() => {
        AudioMod.playWoodTap();
        AudioMod.playPlushPuff();
        AudioMod.playGearClick();
        AudioMod.playPaintSwoosh();
        AudioMod.playStepComplete();
        AudioMod.playBoxPop();
        AudioMod.playCashRegister();
        AudioMod.playCoinBuy();
        AudioMod.playHaggle();
        AudioMod.playUpgradeFanfare();
        AudioMod.playDayChime();
        AudioMod.playToggle();
      });

      // Exercise real AudioContext path (resume suspended + mute suppression).
      let oscCount = 0;
      let resumeCount = 0;
      global.window.AudioContext = class FakeAudioContext {
        constructor() {
          this.state = 'suspended';
          this.currentTime = 0;
          this.destination = {};
        }
        resume() {
          resumeCount += 1;
          this.state = 'running';
          return Promise.resolve();
        }
        createOscillator() {
          oscCount += 1;
          return {
            type: 'sine',
            frequency: {setValueAtTime() {}, exponentialRampToValueAtTime() {}},
            connect() {},
            start() {},
            stop() {},
          };
        }
        createGain() {
          return {
            gain: {
              setValueAtTime() {},
              linearRampToValueAtTime() {},
              exponentialRampToValueAtTime() {},
            },
            connect() {},
          };
        }
      };

      AudioMod.playCashRegister();
      assert.strictEqual(resumeCount, 1);
      assert.strictEqual(oscCount, 3);

      AudioMod.setMuted(true);
      assert.strictEqual(AudioMod.isMuted(), true);
      AudioMod.playCashRegister();
      assert.strictEqual(
          oscCount, 3, 'Muted audio must not create oscillators');
    });

// ============================================================
// 8. UI CONTROLLER, MODES, KEYBOARD SAFETY, XSS & TIMERS
// ============================================================
console.log('\n--- Testing UI Controller, Modes, Sanitization & Shortcuts ---');

runTest('escapeHtml encodes all HTML special characters safely', () => {
  assert.strictEqual(
      Game.escapeHtml(`<img src="x" onerror='alert(1)&'>`),
      '&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&amp;&#39;&gt;');
  assert.strictEqual(Game.escapeHtml(null), '');
  assert.strictEqual(Game.escapeHtml(undefined), '');
});

runTest(
    'Game runs full craft -> sell -> buy loop in Junior & Tycoon modes with reflow pulse',
    () => {
      // Wire cash parent so pulseCash reflow is exercised.
      const cashPill = makeEl('cash-pill-wrap');
      cashPill.appendChild(document.getElementById('hud-cash'));

      Game.init();
      const s = Game.getState();
      assert.strictEqual(s.mode, 'junior');
      assert.strictEqual(s.cash, 6);
      assert(elements['room-content'].innerHTML.includes('Wooden Train'));

      // Craft a Wooden Train (6 taps across steps 1-2, paint, pack).
      Game.handleAction('start-craft', {toyId: 'train'});
      for (let i = 0; i < 6; i++) Game.handleAction('tap-bench', {});
      Game.handleAction('finish-paint', {});
      Game.handleAction('complete-toy', {});
      assert.strictEqual(s.shelf.length, 1);
      const toyUid = s.shelf[0].uid;

      // Junior Mode shop renders visual coin stack & hides Tycoon 3-tier
      // picker.
      Game.handleAction('switch-tab', {tab: 'shop'});
      const juniorHtml = elements['room-content'].innerHTML;
      assert(juniorHtml.includes('junior-price-box'));
      assert(!juniorHtml.includes('tier-row'));

      // Sell the crafted train to the waiting customer!
      const trainCust = s.customers.find((c) => c.wantedToyId === 'train');
      assert(trainCust, 'Day 1 customer should want a train');
      Game.handleAction(
          'sell-toy', {custUid: trainCust.uid, toyUid, tier: 'fair'});
      assert.strictEqual(s.totalSales, 1);
      assert.strictEqual(s.shelf.length, 0);
      assert.strictEqual(s.cash, 17);  // 6 + 11 (hot train in junior)
      assert.strictEqual(
          cashPill._reflowCount, 1, 'pulseCash must trigger reflow');
      // Multi-badge celebration announces BOTH first_sale and trend_spotter!
      assert(elements['toast-bar'].innerHTML.includes('First Sale!'));
      assert(elements['toast-bar'].innerHTML.includes('Trend Spotter'));

      // Switch to Tycoon mode and verify 3-tier pricing renders on shop
      // counter.
      Game.handleAction('toggle-mode');
      assert.strictEqual(s.mode, 'tycoon');
      s.shelf.push({
        uid: 'toy_tycoon',
        toyId: s.customers[0].wantedToyId,
        partsCost: 4,
        primaryColor: '#ef4444',
        accentColor: '#facc15',
        stickerId: 'star',
      });
      Game.render();
      assert(elements['room-content'].innerHTML.includes('tier-row'));

      // Persist select-tier and decline-haggle changes to localStorage!
      s.customers[0].haggleOffer = {
        toyUid: 'toy_tycoon',
        askedPrice: 12,
        counterPrice: 11,
      };
      Game.handleAction('decline-haggle', {custUid: s.customers[0].uid});
      assert.strictEqual(Econ.loadState().customers[0].haggleOffer, null);
      Game.handleAction(
          'select-tier', {custUid: s.customers[0].uid, tier: 'bargain'});
      assert.strictEqual(Econ.loadState().customers[0].selectedTier, 'bargain');

      // Switch to Market tab and buy Wood.
      const cashBeforeBuy = s.cash;
      Game.handleAction('switch-tab', {tab: 'market'});
      Game.handleAction('buy-pack', {materialId: 'wood', packType: 'single'});
      assert.strictEqual(s.cash, cashBeforeBuy - 1);
    });

runTest(
    'onKeyDown ignores shortcuts behind open modals and respects focused buttons',
    () => {
      Game.init();
      Game.handleAction('start-craft', {toyId: 'train'});
      assert.strictEqual(Game.getState().activeBench.tapsInStep, 0);

      const fireKey = (key, target) => {
        let prevented = false;
        const ev = {
          key,
          target: target || null,
          metaKey: false,
          ctrlKey: false,
          altKey: false,
          preventDefault() {
            prevented = true;
          },
        };
        for (const fn of (docListeners.keydown || [])) fn(ev);
        return prevented;
      };

      // Focused button: Space/Enter must NOT hijack or call preventDefault!
      const focusedBtn = {
        closest: (sel) => (sel.includes('button') ? {} : null)
      };
      assert.strictEqual(fireKey('Enter', focusedBtn), false);
      assert.strictEqual(Game.getState().activeBench.tapsInStep, 0);

      // Non-interactive target: Space taps bench cleanly.
      assert.strictEqual(fireKey(' ', null), true);
      assert.strictEqual(Game.getState().activeBench.tapsInStep, 1);

      // Open Money Book modal -> '2', '3', and Space must be ignored!
      Game.handleAction('open-money-book');
      assert.strictEqual(elements['modal-money-book'].hidden, false);
      fireKey('2', null);
      assert(!elements['room-content'].innerHTML.includes('Shop Counter'));
      fireKey(' ', null);
      assert.strictEqual(Game.getState().activeBench.tapsInStep, 1);

      // Escape closes modal, then '2' switches to Shop Counter.
      fireKey('Escape', null);
      assert.strictEqual(elements['modal-money-book'].hidden, true);
      fireKey('2', null);
      assert(elements['room-content'].innerHTML.includes('Shop Counter'));
    });

runTest(
    'resetForTesting detaches listeners, cancels timers/RAF, and toast expiry works',
    () => {
      Game.init();
      assert.strictEqual((docListeners.keydown || []).length, 1);
      assert.strictEqual(
          (elements['app-root'].listeners.click || []).length, 1);

      // Two rapid toasts replace timer cleanly and expire on flush.
      Game.handleAction('toggle-mode');
      assert.strictEqual(activeTimeouts.size, 1);
      Game.handleAction('toggle-mode');
      assert.strictEqual(clearedTimeoutCount, 1);
      flushTimeouts();
      assert.strictEqual(elements['toast-bar'].innerHTML, '');

      // Trigger a pending toast + confetti RAF, then verify resetForTesting
      // cleans all.
      Game.handleAction('toggle-mode');
      assert.strictEqual(activeTimeouts.size, 1);
      Game.resetForTesting();
      assert.strictEqual(activeTimeouts.size, 0);
      assert.strictEqual(activeRafs.size, 0);
      assert.strictEqual((docListeners.keydown || []).length, 0);
      assert.strictEqual(
          (elements['app-root'].listeners.click || []).length, 0);
    });

console.log(`\n========================================`);
console.log(`Tests Passed: ${passed} | Failed: ${failed}`);
console.log(`========================================\n`);

if (failed > 0) {
  process.exit(1);
}
