/**
 * @fileoverview ToyCraft Factory — Economics Engine & State Machine.
 *
 * Pure, deterministic state and economics logic teaching kids ages 5-10:
 * - Raw materials & inventory management
 * - Value added through step-by-step manufacturing
 * - Revenue, Cost of Goods Sold (exact FIFO unit costs), and Profit
 * - Bulk purchasing & economies of scale
 * - Supply & Demand (daily Hot Toy trends & material flash sales)
 * - Price elasticity & friendly customer negotiation
 * - Capital reinvestment via Factory Upgrades
 */

/** @param {!Object} root */
(function(root) {
'use strict';

const STORAGE_KEY = 'toy_factory_save_v1';
const STATE_VERSION = 1;
const MAX_SHELF_SLOTS = 6;
const SALES_PER_DAY = 3;

const MATERIALS = [
  {
    id: 'wood',
    name: 'Wood Blocks',
    shortName: 'Wood',
    emoji: '🪵',
    unitPrice: 1,
    bulkQty: 3,
    bulkPrice: 2,
    wholesaleQty: 5,
    wholesalePrice: 3,
    description: 'Smooth pine blocks for trains, cars, and rockets.',
  },
  {
    id: 'paint',
    name: 'Sparkle Paint',
    shortName: 'Paint',
    emoji: '🎨',
    unitPrice: 1,
    bulkQty: 3,
    bulkPrice: 2,
    wholesaleQty: 5,
    wholesalePrice: 3,
    description: 'Bright glossy colors that make toys shine.',
  },
  {
    id: 'plush',
    name: 'Soft Plush',
    shortName: 'Plush',
    emoji: '🧶',
    unitPrice: 2,
    bulkQty: 3,
    bulkPrice: 5,
    wholesaleQty: 5,
    wholesalePrice: 7,
    description: 'Fluffy, huggable fabric for cuddly bears.',
  },
  {
    id: 'gears',
    name: 'Brass Gears',
    shortName: 'Gears',
    emoji: '⚙️',
    unitPrice: 2,
    bulkQty: 3,
    bulkPrice: 5,
    wholesaleQty: 5,
    wholesalePrice: 7,
    description: 'Spinning wheels and clicking joints that really move.',
  },
  {
    id: 'battery',
    name: 'Magic Battery',
    shortName: 'Battery',
    emoji: '🔋',
    unitPrice: 3,
    bulkQty: 3,
    bulkPrice: 7,
    wholesaleQty: 5,
    wholesalePrice: 11,
    description: 'High-energy power core for rockets and robots!',
  },
];

const TOYS = [
  {
    id: 'train',
    name: 'Wooden Train',
    shortName: 'Train',
    emoji: '🚂',
    recipe: {wood: 2, gears: 1},
    basePrice: 8,
    defaultPrimary: '#ef4444',
    defaultAccent: '#facc15',
    defaultSticker: 'star',
    stepLabels: [
      'Carve Wood Engine',
      'Snap Brass Wheels',
      'Paint & Sticker',
      'Choo-Choo Test & Box',
    ],
    step1Verb: '🔨 Tap to Carve & Glue!',
    step2Verb: '⚙️ Tap to Snap Wheels & Bell!',
    step1Sound: 'wood',
    step2Sound: 'gear',
  },
  {
    id: 'bear',
    name: 'Cuddly Bear',
    shortName: 'Bear',
    emoji: '🧸',
    recipe: {plush: 2, paint: 1},
    basePrice: 10,
    defaultPrimary: '#c08457',
    defaultAccent: '#f43f5e',
    defaultSticker: 'heart',
    stepLabels: [
      'Fluff & Stitch Body',
      'Add Cute Face & Bowtie',
      'Pick Fur & Ribbon',
      'Squeeze Test & Box',
    ],
    step1Verb: '☁️ Tap to Puff & Stitch!',
    step2Verb: '🧵 Tap to Add Eyes & Bowtie!',
    step1Sound: 'plush',
    step2Sound: 'plush',
  },
  {
    id: 'car',
    name: 'Zoom Race Car',
    shortName: 'Race Car',
    emoji: '🏎️',
    recipe: {wood: 1, gears: 2, paint: 1},
    basePrice: 13,
    defaultPrimary: '#3b82f6',
    defaultAccent: '#facc15',
    defaultSticker: 'bolt',
    stepLabels: [
      'Shape Speed Body',
      'Bolt Turbo Wheels',
      'Paint Racing Stripes',
      'Rev Engine & Box',
    ],
    step1Verb: '🔨 Tap to Shape Aero Body!',
    step2Verb: '⚙️ Tap to Bolt Wheels & Spoiler!',
    step1Sound: 'wood',
    step2Sound: 'gear',
  },
  {
    id: 'rocket',
    name: 'Star Rocket',
    shortName: 'Rocket',
    emoji: '🚀',
    recipe: {wood: 2, paint: 1, battery: 1},
    basePrice: 14,
    defaultPrimary: '#f97316',
    defaultAccent: '#38bdf8',
    defaultSticker: 'star',
    stepLabels: [
      'Build Rocket Hull',
      'Attach Fins & Thruster',
      'Paint Galaxy Style',
      'Blast-Off Test & Box',
    ],
    step1Verb: '🔨 Tap to Build Rocket Hull!',
    step2Verb: '🔋 Tap to Wire Thruster & Fins!',
    step1Sound: 'wood',
    step2Sound: 'gear',
  },
  {
    id: 'robot',
    name: 'Robo Buddy',
    shortName: 'Robot',
    emoji: '🤖',
    recipe: {gears: 2, paint: 1, battery: 1},
    basePrice: 18,
    defaultPrimary: '#8b5cf6',
    defaultAccent: '#22d3ee',
    defaultSticker: 'crown',
    stepLabels: [
      'Bolt Metal Chassis',
      'Wire Gears & Power Core',
      'Paint Cyber Armor',
      'Beep-Boop Test & Box',
    ],
    step1Verb: '⚙️ Tap to Bolt Armor Frame!',
    step2Verb: '🔋 Tap to Snap Arms & Power Core!',
    step1Sound: 'gear',
    step2Sound: 'gear',
  },
];

const PAINT_COLORS = [
  {id: 'red', name: 'Cherry Red', hex: '#ef4444'},
  {id: 'orange', name: 'Tangerine', hex: '#f97316'},
  {id: 'yellow', name: 'Sunny Gold', hex: '#facc15'},
  {id: 'green', name: 'Leaf Green', hex: '#22c55e'},
  {id: 'teal', name: 'Mint Splash', hex: '#14b8a6'},
  {id: 'blue', name: 'Sky Blue', hex: '#3b82f6'},
  {id: 'purple', name: 'Grape Pop', hex: '#8b5cf6'},
  {id: 'pink', name: 'Bubblegum', hex: '#ec4899'},
  {id: 'cocoa', name: 'Teddy Cocoa', hex: '#c08457'},
  {id: 'cyan', name: 'Cyber Cyan', hex: '#22d3ee'},
];

const STICKERS = [
  {id: 'star', name: 'Gold Star', emoji: '⭐'},
  {id: 'heart', name: 'Sweet Heart', emoji: '❤️'},
  {id: 'bolt', name: 'Turbo Bolt', emoji: '⚡'},
  {id: 'crown', name: 'Royal Crown', emoji: '👑'},
  {id: 'rainbow', name: 'Rainbow', emoji: '🌈'},
  {id: 'sparkle', name: 'Magic Spark', emoji: '✨'},
];

const UPGRADES = [
  {
    id: 'paint_studio',
    name: 'Deluxe Paint Studio',
    emoji: '✨',
    cost: 16,
    benefitShort: '+$2 value on every toy you sell!',
    econLesson:
        'Quality upgrades let customers happily pay more for every toy.',
  },
  {
    id: 'shop_window',
    name: 'Shiny Shop Window',
    emoji: '🪟',
    cost: 24,
    benefitShort: '3 customers in line + extra +$2 on Hot Trend toys!',
    econLesson: 'Great shop displays attract more buyers and boost demand!',
  },
  {
    id: 'wholesale_card',
    name: 'Wholesale Club Card',
    emoji: '📦',
    cost: 28,
    benefitShort: 'Unlocks Bulk 5-Packs (save up to 40% on materials!)',
    econLesson:
        'Economies of scale: buying bigger crates lowers your cost per toy!',
  },
  {
    id: 'helper_bot',
    name: 'Helper Bot 3000',
    emoji: '🤖',
    cost: 40,
    benefitShort: 'Faster building (2 taps!) + +$3 quality bonus per toy!',
    econLesson:
        'Capital goods (better tools & machines) boost speed AND profit!',
  },
];

const MARKET_EVENTS = [
  {
    id: 'train_parade',
    headline: 'Town Train Parade! Wooden Trains are HOT!',
    emoji: '🚂',
    hotToyId: 'train',
    bonusJunior: 3,
    bonusTycoon: 4,
    saleMaterialId: 'plush',
  },
  {
    id: 'rainy_day',
    headline: 'Cozy Rainy Day! Everyone wants Cuddly Bears!',
    emoji: '☔',
    hotToyId: 'bear',
    bonusJunior: 3,
    bonusTycoon: 4,
    saleMaterialId: 'gears',
  },
  {
    id: 'grand_prix',
    headline: 'Toy Car Derby! Zoom Race Cars are flying off shelves!',
    emoji: '🏁',
    hotToyId: 'car',
    bonusJunior: 3,
    bonusTycoon: 5,
    saleMaterialId: 'wood',
  },
  {
    id: 'space_week',
    headline: 'Space Week at School! Star Rockets are super HOT!',
    emoji: '🌌',
    hotToyId: 'rocket',
    bonusJunior: 4,
    bonusTycoon: 5,
    saleMaterialId: 'battery',
  },
  {
    id: 'science_fair',
    headline: 'Robot Science Fair! Kids are lining up for Robo Buddies!',
    emoji: '⚡',
    hotToyId: 'robot',
    bonusJunior: 4,
    bonusTycoon: 6,
    saleMaterialId: 'paint',
  },
];

const CUSTOMERS = [
  {
    id: 'bear',
    name: 'Barnaby Bear',
    emoji: '🐻',
    greeting: 'Hi friend!',
  },
  {
    id: 'bunny',
    name: 'Pippa Bunny',
    emoji: '🐰',
    greeting: 'Hop hop!',
  },
  {
    id: 'lion',
    name: 'Leo Lion',
    emoji: '🦁',
    greeting: 'Roar! Awesome shop!',
  },
  {
    id: 'fox',
    name: 'Mia Fox',
    emoji: '🦊',
    greeting: 'Ooh, neat workshop!',
  },
  {
    id: 'owl',
    name: 'Otto Owl',
    emoji: '🦉',
    greeting: 'Hoo-hoo!',
  },
  {
    id: 'panda',
    name: 'Sunny Panda',
    emoji: '🐼',
    greeting: 'Yay! Toy time!',
  },
  {
    id: 'frog',
    name: 'Zippy Frog',
    emoji: '🐸',
    greeting: 'Ribbit!',
  },
  {
    id: 'cat',
    name: 'Bella Cat',
    emoji: '🐱',
    greeting: 'Purrfect!',
  },
];

const RANKS = [
  {minProfit: 0, title: 'Garage Tinkerer', emoji: '🔧'},
  {minProfit: 15, title: 'Neighborhood Toymaker', emoji: '🛠️'},
  {minProfit: 40, title: 'Star Workshop Boss', emoji: '⭐'},
  {minProfit: 80, title: 'Grand Toy Inventor', emoji: '🏆'},
  {minProfit: 150, title: 'Master Toy Tycoon', emoji: '👑'},
];

const ECON_BADGES = [
  {
    id: 'first_sale',
    name: 'First Sale!',
    emoji: '🎉',
    description: 'Craft and sell your very first handmade toy.',
    lesson: 'Value Added: Turning raw parts into a toy makes it worth more!',
    check: (s) => s.totalSales >= 1,
  },
  {
    id: 'trend_spotter',
    name: 'Trend Spotter',
    emoji: '🔥',
    description: 'Sell a Hot Trend toy during high demand.',
    lesson: 'Supply & Demand: When everyone wants a toy, buyers pay a bonus!',
    check: (s) => s.hotSales >= 1,
  },
  {
    id: 'bulk_buyer',
    name: 'Smart Bulk Buyer',
    emoji: '📦',
    description: 'Buy a Bulk 3-Pack or Wholesale 5-Pack at the Supply Market.',
    lesson:
        'Bulk Discount: Paying less per part means MORE profit on each toy!',
    check: (s) => s.bulkBuys >= 1,
  },
  {
    id: 'price_pro',
    name: 'Price Strategist',
    emoji: '💎',
    description: 'Close a Premium/haggle deal (Ages 8–10) or sell a $12+ toy.',
    lesson: 'Pricing: Customers pay top dollar when demand or quality is high!',
    check: (s) => s.premiumOrHaggleSales >= 1 || s.maxSingleSale >= 12,
  },
  {
    id: 'capital_investor',
    name: 'Capital Investor',
    emoji: '🏗️',
    description: 'Reinvest your profits into a Factory Upgrade.',
    lesson:
        'Reinvestment: Spending profit on better tools grows future earnings!',
    check: (s) => s.upgrades.length >= 1,
  },
  {
    id: 'toy_lineup',
    name: 'Full Toy Lineup',
    emoji: '🌈',
    description: 'Sell at least 3 different types of toys.',
    lesson:
        'Product Mix: Offering higher-tier toys can unlock bigger profit margins!',
    check: (s) => Object.keys(s.soldByToy || {}).length >= 3,
  },
  {
    id: 'profit_50',
    name: '$50 Profit Club',
    emoji: '💰',
    description: 'Earn $50 in total Profit (Revenue minus Parts Cost).',
    lesson: 'Profit Formula: Profit = Money Earned − Cost of Parts!',
    check: (s) => s.totalProfit >= 50,
  },
  {
    id: 'tycoon_100',
    name: 'Master Toy Tycoon',
    emoji: '👑',
    description: 'Earn $100 in total Profit!',
    lesson: 'Compounding: Smart buying + high demand + upgrades build wealth!',
    check: (s) => s.totalProfit >= 100,
  },
];

/**
 * Splits a whole-dollar pack price into exact integer per-unit FIFO costs.
 * @param {number} totalPrice Total cash paid.
 * @param {number} qty Number of units received.
 * @return {!Array<number>}
 */
function splitIntegerCosts(totalPrice, qty) {
  const base = Math.floor(totalPrice / qty);
  const rem = totalPrice - base * qty;
  const costs = [];
  for (let i = 0; i < qty; i++) {
    costs.push(base + (i < rem ? 1 : 0));
  }
  return costs;
}

/**
 * Looks up a raw material definition by ID.
 * @param {string} id
 * @return {?Object}
 */
function getMaterial(id) {
  return MATERIALS.find((m) => m.id === id) || null;
}

/**
 * Looks up a toy definition by ID.
 * @param {string} id
 * @return {?Object}
 */
function getToy(id) {
  return TOYS.find((t) => t.id === id) || null;
}

/**
 * Looks up a factory upgrade definition by ID.
 * @param {string} id
 * @return {?Object}
 */
function getUpgrade(id) {
  return UPGRADES.find((u) => u.id === id) || null;
}

/**
 * Looks up a daily market event by ID, defaulting to the first event.
 * @param {string} id
 * @return {!Object}
 */
function getMarketEvent(id) {
  return MARKET_EVENTS.find((e) => e.id === id) || MARKET_EVENTS[0];
}

/**
 * Returns the factory rank tier for the given cumulative profit.
 * @param {number} totalProfit
 * @return {!Object}
 */
function getFactoryRank(totalProfit) {
  let rank = RANKS[0];
  for (const r of RANKS) {
    if (totalProfit >= r.minProfit) rank = r;
  }
  return rank;
}

/**
 * Computes the standard non-discounted raw material cost of a toy.
 * @param {string} toyId
 * @return {number}
 */
function getStandardToyCost(toyId) {
  const toy = getToy(toyId);
  if (!toy) return 0;
  let sum = 0;
  for (const [matId, qty] of Object.entries(toy.recipe)) {
    const mat = getMaterial(matId);
    if (mat) sum += mat.unitPrice * qty;
  }
  return sum;
}

/**
 * Counts how many units of a material are currently in inventory.
 * @param {!Object} state
 * @param {string} materialId
 * @return {number}
 */
function getInventoryCount(state, materialId) {
  const list = state.inventory && state.inventory[materialId];
  return Array.isArray(list) ? list.length : 0;
}

/**
 * Returns a map of missing material quantities needed to craft a toy.
 * @param {!Object} state
 * @param {string} toyId
 * @return {!Object<string, number>}
 */
function getMissingMaterials(state, toyId) {
  const toy = getToy(toyId);
  const missing = {};
  if (!toy) return missing;
  for (const [matId, qty] of Object.entries(toy.recipe)) {
    const have = getInventoryCount(state, matId);
    if (have < qty) missing[matId] = qty - have;
  }
  return missing;
}

/**
 * Checks whether inventory holds enough materials to craft the given toy.
 * @param {!Object} state
 * @param {string} toyId
 * @return {boolean}
 */
function canCraftToy(state, toyId) {
  return Object.keys(getMissingMaterials(state, toyId)).length === 0;
}

/**
 * Checks whether at least one toy can be crafted from current inventory.
 * @param {!Object} state
 * @return {boolean}
 */
function canCraftAnyToy(state) {
  return TOYS.some((t) => canCraftToy(state, t.id));
}

/**
 * Checks whether the player owns the given factory upgrade.
 * @param {!Object} state
 * @param {string} upgradeId
 * @return {boolean}
 */
function hasUpgrade(state, upgradeId) {
  return Array.isArray(state.upgrades) && state.upgrades.includes(upgradeId);
}

/**
 * Returns taps required per assembly step (reduced by Helper Bot).
 * @param {!Object} state
 * @return {number}
 */
function getTapsPerStep(state) {
  return hasUpgrade(state, 'helper_bot') ? 2 : 3;
}

/**
 * Returns maximum concurrent customers at the shop counter.
 * @param {!Object} state
 * @return {number}
 */
function getMaxCustomers(state) {
  return hasUpgrade(state, 'shop_window') ? 3 : 2;
}

/**
 * Computes available purchase options for a material given today's flash sale
 * and upgrades.
 * @param {!Object} state
 * @param {string} materialId
 * @return {!Array<!Object>}
 */
function getMaterialBuyOptions(state, materialId) {
  const mat = getMaterial(materialId);
  if (!mat) return [];
  const ev = getMarketEvent(state.marketEventId);
  const isFlashSale = ev && ev.saleMaterialId === materialId;

  let singleQty = 1;
  let singlePrice = mat.unitPrice;
  let singleSavings = 0;
  let bulkQty = mat.bulkQty;
  let bulkPrice = mat.bulkPrice;
  let wholesaleQty = mat.wholesaleQty;
  let wholesalePrice = mat.wholesalePrice;

  if (isFlashSale) {
    if (mat.unitPrice > 1) {
      singlePrice = mat.unitPrice - 1;
      singleSavings = 1;
      bulkPrice = Math.max(2, singlePrice * bulkQty - 1);
      wholesalePrice = Math.max(3, singlePrice * wholesaleQty - 2);
    } else {
      singleQty = 2;
      singlePrice = 1;
      singleSavings = 1;
      bulkQty = 5;
      bulkPrice = 2;
      wholesaleQty = 8;
      wholesalePrice = 3;
    }
  }

  const bulkRegular = mat.unitPrice * bulkQty;
  const wholesaleRegular = mat.unitPrice * wholesaleQty;

  return [
    {
      packType: 'single',
      label: isFlashSale && singleQty > 1 ? `Sale ${singleQty}-Pack` : 'Buy 1',
      qty: singleQty,
      price: singlePrice,
      unitCosts: splitIntegerCosts(singlePrice, singleQty),
      savings: singleSavings,
      unlocked: true,
      isFlashSale,
    },
    {
      packType: 'bulk',
      label: `Bulk ${bulkQty}-Pack`,
      qty: bulkQty,
      price: bulkPrice,
      unitCosts: splitIntegerCosts(bulkPrice, bulkQty),
      savings: Math.max(0, bulkRegular - bulkPrice),
      unlocked: true,
      isFlashSale,
    },
    {
      packType: 'wholesale',
      label: `Wholesale ${wholesaleQty}-Pack`,
      qty: wholesaleQty,
      price: wholesalePrice,
      unitCosts: splitIntegerCosts(wholesalePrice, wholesaleQty),
      savings: Math.max(0, wholesaleRegular - wholesalePrice),
      unlocked: hasUpgrade(state, 'wholesale_card'),
      isFlashSale,
    },
  ];
}

/**
 * Estimates the minimum cash required to purchase missing parts for a toy.
 * @param {!Object} state
 * @param {string} toyId
 * @return {number}
 */
function getMinCashForMissingParts(state, toyId) {
  const missing = getMissingMaterials(state, toyId);
  let needed = 0;
  for (const [matId, missingQty] of Object.entries(missing)) {
    const opts = getMaterialBuyOptions(state, matId).filter((o) => o.unlocked);
    let best = Infinity;
    for (const o of opts) {
      const packs = Math.ceil(missingQty / o.qty);
      best = Math.min(best, packs * o.price);
    }
    needed += best;
  }
  return needed;
}

/**
 * Checks whether the player is genuinely out of options (cannot craft, cannot
 * sell, and cannot buy missing parts for any toy).
 * @param {!Object} state
 * @return {boolean}
 */
function needsRecycleGrant(state) {
  if (state.activeBench) return false;
  if (state.shelf && state.shelf.length > 0) return false;
  if (canCraftAnyToy(state)) return false;
  let minCost = Infinity;
  for (const toy of TOYS) {
    minCost = Math.min(minCost, getMinCashForMissingParts(state, toy.id));
  }
  return state.cash < minCost;
}

/**
 * Calculates pricing and customer acceptance for a toy at a chosen price tier.
 * @param {!Object} state
 * @param {string} toyId
 * @param {string=} priceTier 'bargain' | 'fair' | 'premium'
 * @return {!Object}
 */
function getEffectiveToyOffer(state, toyId, priceTier = 'fair') {
  const toy = getToy(toyId);
  if (!toy) {
    return {
      basePrice: 0,
      trendBonus: 0,
      upgradeBonus: 0,
      fairPrice: 0,
      price: 0,
      isHot: false,
      priceTier: 'fair',
      acceptanceChance: 0,
    };
  }
  const ev = getMarketEvent(state.marketEventId);
  const isHot = Boolean(ev && ev.hotToyId === toyId);
  const baseTrend =
      isHot ? (state.mode === 'tycoon' ? ev.bonusTycoon : ev.bonusJunior) : 0;
  const windowTrend = isHot && hasUpgrade(state, 'shop_window') ? 2 : 0;
  const trendBonus = baseTrend + windowTrend;

  const upgradeBonus = (hasUpgrade(state, 'paint_studio') ? 2 : 0) +
      (hasUpgrade(state, 'helper_bot') ? 3 : 0);

  const fairPrice = toy.basePrice + trendBonus + upgradeBonus;

  if (priceTier === 'bargain') {
    return {
      basePrice: toy.basePrice,
      trendBonus,
      upgradeBonus,
      fairPrice,
      price: Math.max(2, fairPrice - 2),
      isHot,
      priceTier: 'bargain',
      acceptanceChance: 1.0,
    };
  }

  if (priceTier === 'premium') {
    const premiumUp = isHot ? 3 : 2;
    let chance = 0.35;
    if (isHot || hasUpgrade(state, 'shop_window')) {
      chance = 1.0;
    } else if (state.mode === 'junior') {
      chance = 0.75;
    }
    return {
      basePrice: toy.basePrice,
      trendBonus,
      upgradeBonus,
      fairPrice,
      price: fairPrice + premiumUp,
      isHot,
      priceTier: 'premium',
      acceptanceChance: chance,
    };
  }

  return {
    basePrice: toy.basePrice,
    trendBonus,
    upgradeBonus,
    fairPrice,
    price: fairPrice,
    isHot,
    priceTier: 'fair',
    acceptanceChance: 1.0,
  };
}

/**
 * Generates a unique local id.
 * @param {!Object} state
 * @param {string} prefix
 * @return {string}
 */
function nextUid(state, prefix) {
  state.uidCounter = (state.uidCounter || 0) + 1;
  return `${prefix}_${state.uidCounter}`;
}

/**
 * Picks a customer object for the shop queue.
 * @param {!Object} state
 * @param {function(): number=} rng
 * @param {?string=} forcedToyId
 * @return {!Object}
 */
function spawnCustomer(state, rng = Math.random, forcedToyId = null) {
  const existingCharIds = new Set((state.customers || []).map((c) => c.charId));
  const pool = CUSTOMERS.filter((c) => !existingCharIds.has(c.id));
  const chars = pool.length > 0 ? pool : CUSTOMERS;
  const chosen = chars[Math.floor(rng() * chars.length) % chars.length];

  let wantedToyId = forcedToyId;
  if (!wantedToyId) {
    const ev = getMarketEvent(state.marketEventId);
    const existingWants =
        new Set((state.customers || []).map((c) => c.wantedToyId));
    // Bias toward today's Hot Trend toy if not already requested.
    if (ev && !existingWants.has(ev.hotToyId) && rng() < 0.55) {
      wantedToyId = ev.hotToyId;
    } else {
      // On Day 1 keep options super approachable (train, bear, car, or hot).
      const candidates = state.day === 1 && state.totalSales < 2 ?
          ['train', 'bear', 'car'] :
          TOYS.map((t) => t.id);
      const fresh = candidates.filter((id) => !existingWants.has(id));
      const pickPool = fresh.length > 0 ? fresh : candidates;
      wantedToyId =
          pickPool[Math.floor(rng() * pickPool.length) % pickPool.length];
    }
  }

  return {
    uid: nextUid(state, 'cust'),
    charId: chosen.id,
    name: chosen.name,
    emoji: chosen.emoji,
    greeting: chosen.greeting,
    wantedToyId,
    haggleOffer: null,
    selectedTier: 'fair',
  };
}

/**
 * Refreshes any newly earned badges onto state.unlockedBadges.
 * @param {!Object} state
 * @return {!Array<string>} Newly unlocked badge IDs.
 */
function evaluateBadges(state) {
  const newlyUnlocked = [];
  for (const badge of ECON_BADGES) {
    if (!state.unlockedBadges.includes(badge.id) && badge.check(state)) {
      state.unlockedBadges.push(badge.id);
      newlyUnlocked.push(badge.id);
    }
  }
  return newlyUnlocked;
}

/**
 * Creates a fresh ToyCraft Factory state.
 * @param {!Object=} options
 * @return {!Object}
 */
function createInitialState(options = {}) {
  const mode = options.mode === 'tycoon' ? 'tycoon' : 'junior';
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;

  // Day 1 starts with a starter-craftable Hot Trend (train_parade or
  // rainy_day).
  const starterEvents = ['train_parade', 'rainy_day'];
  const firstEventId =
      starterEvents[Math.floor(rng() * starterEvents.length) % 2];
  const firstHotToy = getMarketEvent(firstEventId).hotToyId;
  const otherStarterToy = firstHotToy === 'train' ? 'bear' : 'train';

  const state = {
    version: STATE_VERSION,
    mode,
    day: 1,
    cash: 6,
    inventory: {
      wood: [1, 1],
      paint: [1],
      plush: [2, 2],
      gears: [2],
      battery: [],
    },
    activeBench: null,
    shelf: [],
    customers: [],
    upgrades: [],
    marketEventId: firstEventId,
    salesToday: 0,
    dayRevenue: 0,
    dayCogs: 0,
    dayProfit: 0,
    pendingDaySummary: null,
    totalSales: 0,
    totalRevenue: 0,
    totalCogs: 0,
    totalProfit: 0,
    hotSales: 0,
    bulkBuys: 0,
    premiumOrHaggleSales: 0,
    maxSingleSale: 0,
    soldByToy: {},
    ledger: [],
    unlockedBadges: [],
    uidCounter: 0,
  };

  state.customers.push(spawnCustomer(state, rng, firstHotToy));
  state.customers.push(spawnCustomer(state, rng, otherStarterToy));

  return state;
}

/**
 * Sets the active difficulty mode ('junior' | 'tycoon').
 * @param {!Object} state
 * @param {string} mode
 */
function setMode(state, mode) {
  state.mode = mode === 'tycoon' ? 'tycoon' : 'junior';
  if (state.mode === 'junior' && Array.isArray(state.customers)) {
    for (const c of state.customers) {
      c.haggleOffer = null;
      c.selectedTier = 'fair';
    }
  }
}

/**
 * Buys a raw material pack ('single' | 'bulk' | 'wholesale').
 * @param {!Object} state
 * @param {string} materialId
 * @param {string} packType
 * @return {!Object}
 */
function buyMaterialPack(state, materialId, packType) {
  const opts = getMaterialBuyOptions(state, materialId);
  const opt = opts.find((o) => o.packType === packType);
  if (!opt) return {ok: false, error: 'Unknown material pack.'};
  if (!opt.unlocked) {
    return {ok: false, error: 'Buy the Wholesale Club Card upgrade first!'};
  }
  if (state.cash < opt.price) {
    return {ok: false, error: `Need $${opt.price - state.cash} more!`};
  }

  state.cash -= opt.price;
  if (!Array.isArray(state.inventory[materialId])) {
    state.inventory[materialId] = [];
  }
  for (const unitCost of opt.unitCosts) {
    state.inventory[materialId].push(unitCost);
  }
  if (packType === 'bulk' || packType === 'wholesale') {
    state.bulkBuys += 1;
  }
  const newBadges = evaluateBadges(state);

  return {
    ok: true,
    spent: opt.price,
    qty: opt.qty,
    savings: opt.savings,
    newBadges,
  };
}

/**
 * Starts assembling a toy on the workbench, reserving exact FIFO material
 * costs.
 * @param {!Object} state
 * @param {string} toyId
 * @return {!Object}
 */
function startAssembly(state, toyId) {
  const toy = getToy(toyId);
  if (!toy) return {ok: false, error: 'Unknown toy.'};
  if (state.activeBench) {
    return {ok: false, error: 'Finish or cancel your current toy first!'};
  }
  if (state.shelf.length >= MAX_SHELF_SLOTS) {
    return {
      ok: false,
      error: 'Your Shop Shelf is full! Sell a toy first to make room.',
    };
  }
  if (!canCraftToy(state, toyId)) {
    return {ok: false, error: 'Not enough raw materials! Visit Supply Market.'};
  }

  const consumedCosts = {};
  let partsCost = 0;
  for (const [matId, qty] of Object.entries(toy.recipe)) {
    consumedCosts[matId] = [];
    for (let i = 0; i < qty; i++) {
      const c = state.inventory[matId].shift();
      consumedCosts[matId].push(c);
      partsCost += c;
    }
  }

  state.activeBench = {
    toyId: toy.id,
    step: 1,
    tapsInStep: 0,
    tapsRequired: getTapsPerStep(state),
    partsCost,
    consumedCosts,
    primaryColor: toy.defaultPrimary,
    accentColor: toy.defaultAccent,
    stickerId: toy.defaultSticker,
  };

  return {ok: true, bench: state.activeBench};
}

/**
 * Cancels the active bench assembly and refunds exact FIFO costs to inventory.
 * @param {!Object} state
 * @return {!Object}
 */
function cancelAssembly(state) {
  if (!state.activeBench) return {ok: false, error: 'Nothing on workbench.'};
  const consumed = state.activeBench.consumedCosts || {};
  for (const [matId, costs] of Object.entries(consumed)) {
    if (!Array.isArray(state.inventory[matId])) state.inventory[matId] = [];
    // Put back at front of FIFO queue to preserve exact order.
    state.inventory[matId] = [...costs, ...state.inventory[matId]];
  }
  state.activeBench = null;
  return {ok: true};
}

/**
 * Performs one interactive assembly tap during Step 1 or Step 2.
 * @param {!Object} state
 * @return {!Object}
 */
function tapAssemblyStep(state) {
  const bench = state.activeBench;
  if (!bench) return {ok: false, error: 'No active toy on workbench.'};
  if (bench.step !== 1 && bench.step !== 2) {
    return {ok: false, error: 'Current step is not a tap step.'};
  }

  bench.tapsInStep += 1;
  let stepCompleted = false;
  if (bench.tapsInStep >= bench.tapsRequired) {
    stepCompleted = true;
    bench.step += 1;
    bench.tapsInStep = 0;
    bench.tapsRequired = getTapsPerStep(state);
  }

  return {
    ok: true,
    stepCompleted,
    step: bench.step,
    tapsInStep: bench.tapsInStep,
    tapsRequired: bench.tapsRequired,
  };
}

/**
 * Updates paint colors and sticker during Step 3.
 * @param {!Object} state
 * @param {!Object=} opts
 * @return {!Object}
 */
function customizeBenchToy(state, opts = {}) {
  const bench = state.activeBench;
  if (!bench) return {ok: false, error: 'No active toy on workbench.'};
  if (opts.primaryColor) bench.primaryColor = opts.primaryColor;
  if (opts.accentColor) bench.accentColor = opts.accentColor;
  if (opts.stickerId) bench.stickerId = opts.stickerId;
  return {ok: true, bench};
}

/**
 * Moves from Step 3 (Paint & Customize) to Step 4 (Test & Box).
 * @param {!Object} state
 * @return {!Object}
 */
function finishPaintStep(state) {
  const bench = state.activeBench;
  if (!bench || bench.step !== 3) {
    return {ok: false, error: 'Not on Paint & Customize step.'};
  }
  bench.step = 4;
  return {ok: true, bench};
}

/**
 * Completes Step 4, wraps the toy, and places it on the Shop Shelf.
 * @param {!Object} state
 * @return {!Object}
 */
function completeAssembly(state) {
  const bench = state.activeBench;
  if (!bench || bench.step !== 4) {
    return {ok: false, error: 'Toy is not ready to pack yet.'};
  }
  const finishedToy = {
    uid: nextUid(state, 'toy'),
    toyId: bench.toyId,
    partsCost: bench.partsCost,
    primaryColor: bench.primaryColor,
    accentColor: bench.accentColor,
    stickerId: bench.stickerId,
  };
  state.shelf.push(finishedToy);
  state.activeBench = null;
  return {ok: true, toy: finishedToy};
}

/**
 * Rotates to a fresh market event and advances to the next day.
 * @param {!Object} state
 * @param {function(): number=} rng
 * @return {!Object}
 */
function advanceDay(state, rng = Math.random) {
  const summary = {
    day: state.day,
    toysSold: state.salesToday,
    revenue: state.dayRevenue,
    cogs: state.dayCogs,
    profit: state.dayProfit,
    endingCash: state.cash,
  };

  state.day += 1;
  state.salesToday = 0;
  state.dayRevenue = 0;
  state.dayCogs = 0;
  state.dayProfit = 0;

  const others = MARKET_EVENTS.filter((e) => e.id !== state.marketEventId);
  const nextEv = others[Math.floor(rng() * others.length) % others.length];
  state.marketEventId = nextEv.id;
  summary.nextEvent = nextEv;
  state.pendingDaySummary = summary;

  // Refresh customers so at least one customer wants today's new Hot Toy!
  const targetCount = getMaxCustomers(state);
  state.customers = [];
  state.customers.push(spawnCustomer(state, rng, nextEv.hotToyId));
  while (state.customers.length < targetCount) {
    state.customers.push(spawnCustomer(state, rng));
  }

  return summary;
}

/** @param {!Object} state */
function dismissDaySummary(state) {
  state.pendingDaySummary = null;
}

/**
 * Clears any pending customer haggle offers referencing a removed shelf toy.
 * @param {!Object} state
 * @param {string} toyUid
 */
function clearHagglesForToy(state, toyUid) {
  if (!Array.isArray(state.customers)) return;
  for (const c of state.customers) {
    if (c.haggleOffer && c.haggleOffer.toyUid === toyUid) {
      c.haggleOffer = null;
    }
  }
}

/**
 * Finalizes a completed sale transaction and updates ledger/day/customers.
 * @param {!Object} state
 * @param {!Object} customer
 * @param {!Object} toyItem
 * @param {number} salePrice
 * @param {string} priceTier
 * @param {boolean} wasHot
 * @param {function(): number} rng
 * @return {!Object}
 */
function finalizeSale(
    state, customer, toyItem, salePrice, priceTier, wasHot, rng) {
  const profit = salePrice - toyItem.partsCost;
  state.cash += salePrice;
  state.salesToday += 1;
  state.dayRevenue += salePrice;
  state.dayCogs += toyItem.partsCost;
  state.dayProfit += profit;

  state.totalSales += 1;
  state.totalRevenue += salePrice;
  state.totalCogs += toyItem.partsCost;
  state.totalProfit += profit;
  state.maxSingleSale = Math.max(state.maxSingleSale || 0, salePrice);
  if (wasHot) state.hotSales += 1;
  if (priceTier === 'premium' || priceTier === 'haggle') {
    state.premiumOrHaggleSales += 1;
  }
  state.soldByToy[toyItem.toyId] = (state.soldByToy[toyItem.toyId] || 0) + 1;

  const entry = {
    day: state.day,
    toyId: toyItem.toyId,
    customerEmoji: customer.emoji,
    partsCost: toyItem.partsCost,
    salePrice,
    profit,
    wasHot,
  };
  state.ledger.unshift(entry);
  if (state.ledger.length > 40) state.ledger.length = 40;

  // Remove toy from shelf and clear any stale haggles referencing it.
  state.shelf = state.shelf.filter((t) => t.uid !== toyItem.uid);
  clearHagglesForToy(state, toyItem.uid);

  // Replace served customer with a new customer.
  const idx = state.customers.findIndex((c) => c.uid === customer.uid);
  if (idx >= 0) {
    state.customers.splice(idx, 1);
    state.customers.splice(idx, 0, spawnCustomer(state, rng));
  }

  const newBadges = evaluateBadges(state);

  let dayAdvanced = false;
  if (state.salesToday >= SALES_PER_DAY) {
    advanceDay(state, rng);
    dayAdvanced = true;
  }

  return {
    ok: true,
    outcome: 'sold',
    salePrice,
    partsCost: toyItem.partsCost,
    profit,
    wasHot,
    customerName: customer.name,
    newBadges,
    dayAdvanced,
    entry,
  };
}

/**
 * Attempts to sell a finished toy on the shelf to a waiting customer.
 * @param {!Object} state
 * @param {string} customerUid
 * @param {string} toyUid
 * @param {string=} priceTier
 * @param {function(): number=} rng
 * @return {!Object}
 */
function attemptSale(
    state, customerUid, toyUid, priceTier = 'fair', rng = Math.random) {
  const customer = state.customers.find((c) => c.uid === customerUid);
  if (!customer) return {ok: false, error: 'Customer not found.'};
  const toyItem = state.shelf.find((t) => t.uid === toyUid);
  if (!toyItem) return {ok: false, error: 'Toy not found on shelf.'};
  if (customer.wantedToyId !== toyItem.toyId) {
    return {ok: false, error: 'This customer wants a different toy!'};
  }

  const offer = getEffectiveToyOffer(state, toyItem.toyId, priceTier);
  const normalizedTier = offer.priceTier;
  customer.selectedTier = normalizedTier;

  if (normalizedTier === 'premium' && offer.acceptanceChance < 1.0) {
    const roll = rng();
    if (roll >= offer.acceptanceChance) {
      const counterPrice = offer.fairPrice + 1;
      customer.haggleOffer = {
        toyUid: toyItem.uid,
        askedPrice: offer.price,
        counterPrice,
      };
      return {
        ok: true,
        outcome: 'haggle',
        askedPrice: offer.price,
        counterPrice,
        message: `Hmm, $${offer.price} is a bit steep! Would you take $${
            counterPrice}?`,
      };
    }
  }

  customer.haggleOffer = null;
  return finalizeSale(
      state, customer, toyItem, offer.price, normalizedTier, offer.isHot, rng);
}

/**
 * Accepts a customer's friendly counter-offer from a Premium price haggle.
 * @param {!Object} state
 * @param {string} customerUid
 * @param {string} toyUid
 * @param {function(): number=} rng
 * @return {!Object}
 */
function acceptCounterOffer(state, customerUid, toyUid, rng = Math.random) {
  const customer = state.customers.find((c) => c.uid === customerUid);
  if (!customer || !customer.haggleOffer) {
    return {ok: false, error: 'No counter-offer to accept.'};
  }
  const toyItem = state.shelf.find((t) => t.uid === toyUid);
  if (!toyItem) return {ok: false, error: 'Toy not found on shelf.'};
  if (customer.wantedToyId !== toyItem.toyId) {
    return {ok: false, error: 'This customer wants a different toy!'};
  }
  if (customer.haggleOffer.toyUid &&
      customer.haggleOffer.toyUid !== toyItem.uid) {
    return {ok: false, error: 'Counter-offer is for a different toy!'};
  }

  const ev = getMarketEvent(state.marketEventId);
  const wasHot = Boolean(ev && ev.hotToyId === toyItem.toyId);
  const price = customer.haggleOffer.counterPrice;
  customer.haggleOffer = null;
  return finalizeSale(state, customer, toyItem, price, 'haggle', wasHot, rng);
}

/**
 * Lets a player clear an extra shelf toy to the Wholesale Bin at parts cost.
 * @param {!Object} state
 * @param {string} toyUid
 * @return {!Object}
 */
function quickClearToy(state, toyUid) {
  const toyItem = state.shelf.find((t) => t.uid === toyUid);
  if (!toyItem) return {ok: false, error: 'Toy not found on shelf.'};
  const refund = Math.max(1, toyItem.partsCost);
  state.cash += refund;
  state.shelf = state.shelf.filter((t) => t.uid !== toyUid);
  clearHagglesForToy(state, toyUid);
  return {ok: true, refund};
}

/**
 * Purchases a permanent Factory Upgrade (capital investment).
 * @param {!Object} state
 * @param {string} upgradeId
 * @param {function(): number=} rng
 * @return {!Object}
 */
function buyUpgrade(state, upgradeId, rng = Math.random) {
  const up = getUpgrade(upgradeId);
  if (!up) return {ok: false, error: 'Unknown upgrade.'};
  if (hasUpgrade(state, upgradeId)) {
    return {ok: false, error: 'Already owned!'};
  }
  if (state.cash < up.cost) {
    return {ok: false, error: `Need $${up.cost - state.cash} more!`};
  }

  state.cash -= up.cost;
  state.upgrades.push(upgradeId);

  if (upgradeId === 'shop_window') {
    while (state.customers.length < getMaxCustomers(state)) {
      state.customers.push(spawnCustomer(state, rng));
    }
  }
  if (upgradeId === 'helper_bot' && state.activeBench) {
    const bench = state.activeBench;
    bench.tapsRequired = getTapsPerStep(state);
    if ((bench.step === 1 || bench.step === 2) &&
        bench.tapsInStep >= bench.tapsRequired) {
      bench.step += 1;
      bench.tapsInStep = 0;
    }
  }

  const newBadges = evaluateBadges(state);
  return {ok: true, upgrade: up, newBadges};
}

/**
 * Claims a free Community Recycle Crate ONLY when the player is completely
 * stuck (no cash for parts, no craftable toys, empty shelf).
 * @param {!Object} state
 * @return {!Object}
 */
function claimRecycleGrant(state) {
  if (!needsRecycleGrant(state)) {
    return {ok: false, error: 'You still have supplies, toys, or coins!'};
  }
  state.inventory.wood.push(0, 0);
  state.inventory.gears.push(0);
  return {ok: true, granted: {wood: 2, gears: 1}};
}

/**
 * Saves state safely to localStorage.
 * @param {!Object} state
 */
function saveState(state) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    // Ignore quota or privacy-mode storage errors gracefully.
  }
}

/**
 * Checks whether a value is a non-null plain object (not an Array).
 * @param {*} value
 * @return {boolean}
 */
function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

/**
 * Checks whether a value is a finite non-negative number.
 * @param {*} value
 * @return {boolean}
 */
function isNonNegNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Loads and strictly validates saved state from localStorage.
 * Returns null if missing, unparseable, or violating core invariants.
 * @return {?Object}
 */
function loadState() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    if (parsed.version !== undefined && parsed.version !== STATE_VERSION) {
      return null;
    }
    if (!isNonNegNumber(parsed.cash)) return null;
    if (!isPlainObject(parsed.inventory)) return null;
    if (!Array.isArray(parsed.customers) || parsed.customers.length === 0) {
      return null;
    }
    if (!Array.isArray(parsed.shelf)) return null;

    // Validate every material FIFO array contains only finite non-neg numbers.
    const cleanInventory = {};
    for (const m of MATERIALS) {
      const list = parsed.inventory[m.id];
      if (list === undefined) {
        cleanInventory[m.id] = [];
      } else if (Array.isArray(list) && list.every(isNonNegNumber)) {
        cleanInventory[m.id] = list.map((n) => Number(n));
      } else {
        return null;
      }
    }

    // Validate shelf items against known toy catalog.
    const shelfIds = new Set();
    const cleanShelf = [];
    for (const item of parsed.shelf) {
      if (!isPlainObject(item) || typeof item.uid !== 'string' || !item.uid ||
          !getToy(item.toyId) || !isNonNegNumber(item.partsCost)) {
        return null;
      }
      const toyDef = getToy(item.toyId);
      shelfIds.add(item.uid);
      cleanShelf.push({
        uid: item.uid,
        toyId: item.toyId,
        partsCost: Number(item.partsCost),
        primaryColor: typeof item.primaryColor === 'string' ?
            item.primaryColor :
            toyDef.defaultPrimary,
        accentColor: typeof item.accentColor === 'string' ?
            item.accentColor :
            toyDef.defaultAccent,
        stickerId: typeof item.stickerId === 'string' ? item.stickerId :
                                                        toyDef.defaultSticker,
      });
    }

    // Validate customers against catalog and shelf haggle targets.
    const cleanCustomers = [];
    for (const cust of parsed.customers) {
      if (!isPlainObject(cust) || typeof cust.uid !== 'string' || !cust.uid ||
          !getToy(cust.wantedToyId)) {
        return null;
      }
      const charDef = CUSTOMERS.find((c) => c.id === cust.charId);
      if (!charDef) return null;
      const tier = ['bargain', 'fair', 'premium'].includes(cust.selectedTier) ?
          cust.selectedTier :
          'fair';
      let haggleOffer = null;
      if (isPlainObject(cust.haggleOffer) &&
          typeof cust.haggleOffer.toyUid === 'string' &&
          shelfIds.has(cust.haggleOffer.toyUid) &&
          isNonNegNumber(cust.haggleOffer.askedPrice) &&
          isNonNegNumber(cust.haggleOffer.counterPrice)) {
        haggleOffer = {
          toyUid: cust.haggleOffer.toyUid,
          askedPrice: Number(cust.haggleOffer.askedPrice),
          counterPrice: Number(cust.haggleOffer.counterPrice),
        };
      }
      cleanCustomers.push({
        uid: cust.uid,
        charId: charDef.id,
        name: charDef.name,
        emoji: charDef.emoji,
        greeting: charDef.greeting,
        wantedToyId: cust.wantedToyId,
        haggleOffer,
        selectedTier: tier,
      });
    }

    // Validate optional activeBench.
    let cleanBench = null;
    if (parsed.activeBench !== null && parsed.activeBench !== undefined) {
      const b = parsed.activeBench;
      const benchToy = isPlainObject(b) ? getToy(b.toyId) : null;
      if (!benchToy || !Number.isInteger(b.step) || b.step < 1 || b.step > 4 ||
          !isNonNegNumber(b.tapsInStep) || !isNonNegNumber(b.tapsRequired) ||
          b.tapsRequired < 1 || !isNonNegNumber(b.partsCost) ||
          !isPlainObject(b.consumedCosts)) {
        return null;
      }
      const cleanConsumed = {};
      for (const [matId, costs] of Object.entries(b.consumedCosts)) {
        if (!getMaterial(matId) || !Array.isArray(costs) ||
            !costs.every(isNonNegNumber)) {
          return null;
        }
        cleanConsumed[matId] = costs.map((n) => Number(n));
      }
      cleanBench = {
        toyId: b.toyId,
        step: b.step,
        tapsInStep: Math.floor(b.tapsInStep),
        tapsRequired: Math.max(1, Math.floor(b.tapsRequired)),
        partsCost: Number(b.partsCost),
        consumedCosts: cleanConsumed,
        primaryColor: typeof b.primaryColor === 'string' ?
            b.primaryColor :
            benchToy.defaultPrimary,
        accentColor: typeof b.accentColor === 'string' ? b.accentColor :
                                                         benchToy.defaultAccent,
        stickerId: typeof b.stickerId === 'string' ? b.stickerId :
                                                     benchToy.defaultSticker,
      };
    }

    // Validate upgrades, badges, soldByToy, ledger, and pendingDaySummary.
    const validUpgradeIds = new Set(UPGRADES.map((u) => u.id));
    const cleanUpgrades = Array.isArray(parsed.upgrades) ?
        Array.from(
            new Set(parsed.upgrades.filter((id) => validUpgradeIds.has(id)))) :
        [];

    const validBadgeIds = new Set(ECON_BADGES.map((b) => b.id));
    const cleanBadges = Array.isArray(parsed.unlockedBadges) ?
        Array.from(new Set(
            parsed.unlockedBadges.filter((id) => validBadgeIds.has(id)))) :
        [];

    const cleanSoldByToy = {};
    if (isPlainObject(parsed.soldByToy)) {
      for (const [toyId, count] of Object.entries(parsed.soldByToy)) {
        if (getToy(toyId) && isNonNegNumber(count)) {
          cleanSoldByToy[toyId] = Math.floor(count);
        }
      }
    }

    const cleanLedger = [];
    if (Array.isArray(parsed.ledger)) {
      for (const r of parsed.ledger.slice(0, 40)) {
        if (isPlainObject(r) && getToy(r.toyId) && isNonNegNumber(r.day) &&
            isNonNegNumber(r.partsCost) && isNonNegNumber(r.salePrice) &&
            typeof r.profit === 'number' && Number.isFinite(r.profit)) {
          cleanLedger.push({
            day: Math.max(1, Math.floor(r.day)),
            toyId: r.toyId,
            customerEmoji:
                typeof r.customerEmoji === 'string' ? r.customerEmoji : '🐻',
            partsCost: Number(r.partsCost),
            salePrice: Number(r.salePrice),
            profit: Number(r.profit),
            wasHot: Boolean(r.wasHot),
          });
        }
      }
    }

    const evDef = MARKET_EVENTS.find((e) => e.id === parsed.marketEventId) ||
        MARKET_EVENTS[0];

    let cleanSummary = null;
    if (isPlainObject(parsed.pendingDaySummary)) {
      const ps = parsed.pendingDaySummary;
      if (isNonNegNumber(ps.day) && isNonNegNumber(ps.toysSold) &&
          isNonNegNumber(ps.revenue) && isNonNegNumber(ps.endingCash) &&
          typeof ps.profit === 'number' && Number.isFinite(ps.profit)) {
        const nextEvId = isPlainObject(ps.nextEvent) ? ps.nextEvent.id : null;
        cleanSummary = {
          day: Math.max(1, Math.floor(ps.day)),
          toysSold: Math.floor(ps.toysSold),
          revenue: Number(ps.revenue),
          cogs: isNonNegNumber(ps.cogs) ? Number(ps.cogs) : 0,
          profit: Number(ps.profit),
          endingCash: Number(ps.endingCash),
          nextEvent: getMarketEvent(nextEvId || evDef.id),
        };
      }
    }

    const mode = parsed.mode === 'tycoon' ? 'tycoon' : 'junior';
    if (mode === 'junior') {
      for (const c of cleanCustomers) {
        c.haggleOffer = null;
        c.selectedTier = 'fair';
      }
    }

    const finiteOrZero = (v) =>
        typeof v === 'number' && Number.isFinite(v) ? v : 0;
    const nonNegOrZero = (v) => (isNonNegNumber(v) ? v : 0);

    return {
      version: STATE_VERSION,
      mode,
      day: isNonNegNumber(parsed.day) && parsed.day >= 1 ?
          Math.floor(parsed.day) :
          1,
      cash: Number(parsed.cash),
      inventory: cleanInventory,
      activeBench: cleanBench,
      shelf: cleanShelf,
      customers: cleanCustomers,
      upgrades: cleanUpgrades,
      marketEventId: evDef.id,
      salesToday: Math.floor(nonNegOrZero(parsed.salesToday)),
      dayRevenue: nonNegOrZero(parsed.dayRevenue),
      dayCogs: nonNegOrZero(parsed.dayCogs),
      dayProfit: finiteOrZero(parsed.dayProfit),
      pendingDaySummary: cleanSummary,
      totalSales: Math.floor(nonNegOrZero(parsed.totalSales)),
      totalRevenue: nonNegOrZero(parsed.totalRevenue),
      totalCogs: nonNegOrZero(parsed.totalCogs),
      totalProfit: finiteOrZero(parsed.totalProfit),
      hotSales: Math.floor(nonNegOrZero(parsed.hotSales)),
      bulkBuys: Math.floor(nonNegOrZero(parsed.bulkBuys)),
      premiumOrHaggleSales:
          Math.floor(nonNegOrZero(parsed.premiumOrHaggleSales)),
      maxSingleSale: nonNegOrZero(parsed.maxSingleSale),
      soldByToy: cleanSoldByToy,
      ledger: cleanLedger,
      unlockedBadges: cleanBadges,
      uidCounter: Math.floor(nonNegOrZero(parsed.uidCounter)),
    };
  } catch (e) {
    return null;
  }
}

/** Clears saved state from localStorage. */
function clearSavedState() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch (e) {
    // Ignore storage errors.
  }
}

const api = {
  STORAGE_KEY,
  STATE_VERSION,
  MAX_SHELF_SLOTS,
  SALES_PER_DAY,
  MATERIALS,
  TOYS,
  PAINT_COLORS,
  STICKERS,
  UPGRADES,
  MARKET_EVENTS,
  CUSTOMERS,
  RANKS,
  ECON_BADGES,
  splitIntegerCosts,
  getMaterial,
  getToy,
  getUpgrade,
  getMarketEvent,
  getFactoryRank,
  getStandardToyCost,
  getInventoryCount,
  getMissingMaterials,
  canCraftToy,
  canCraftAnyToy,
  hasUpgrade,
  getTapsPerStep,
  getMaxCustomers,
  getMaterialBuyOptions,
  getMinCashForMissingParts,
  needsRecycleGrant,
  getEffectiveToyOffer,
  createInitialState,
  setMode,
  buyMaterialPack,
  startAssembly,
  cancelAssembly,
  tapAssemblyStep,
  customizeBenchToy,
  finishPaintStep,
  completeAssembly,
  advanceDay,
  dismissDaySummary,
  attemptSale,
  acceptCounterOffer,
  quickClearToy,
  buyUpgrade,
  claimRecycleGrant,
  saveState,
  loadState,
  clearSavedState,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
root.ToyFactoryEcon = api;
})(typeof window !== 'undefined' ? window : globalThis);
