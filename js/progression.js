// ---------- Progression: attributes, XP, perks and Luck ----------
// The design is docs/leveling-design.md. Every number in this file is a starting value, meant to
// be tuned (the Test Range can set attribute levels and Luck directly).
//
// Learn by doing: each action gives XP to the attribute it belongs to (XP_SOURCES). The XP is
// scaled by how hard the target is compared with the attribute's level (PROG.diff), so easy
// targets give very little once you're good at something. Every PROG.levelsPerPoint attribute
// levels gained, across all five, is one player level and one perk point.

const PROG = {
  cap: 100,              // the highest attribute level
  levelsPerPoint: 10,    // attribute levels (all five together) per player level and perk point
  maxLevel: 50,          // the highest player level
  curve: { a: 20, b: 6, c: 0.35 },          // XP from attribute level L to L+1: a + b·L + c·L²
  diff: { slope: 20, min: 0.05, max: 3 },   // XP × clamp(1 + (difficulty − level) / slope, min, max)
  perkSlots: [{ at: 10, cost: 3 }, { at: 30, cost: 4 }, { at: 60, cost: 5 }, { at: 100, cost: 6 }],
  // The hero before any attribute levels
  base: { hp: 100, sta: 100, energy: 120, mana: 30, atk: 2, unarmed: 2, crit: 0.05, critMul: 1.75, spell: 10 },
  // Endgame perk points (at most `max` of them, all sources together)
  endgame: {
    max: 20,
    overflow: { max: 12, first: 20000, grow: 1.35 }, // XP past level 100: the nth point costs first × grow^n
    tomes: 4, challenges: 4,                        // (tomes and challenges come in a later step)
  },
  // Luck: hidden. It rises a little with every bit of attribute XP, and a bit more on rare events.
  luck: {
    cap: 100, perXP: 0.00012,
    bump: { crit: 0.01, chest: 0.15, unique: 0.6, gem: 0.04, shrine: 2 },
    // What full Luck gives; everything scales with Luck / cap and adds to other bonuses
    crit: 0.10,          // + crit chance
    yield: 0.10,         // chance of +1 when chopping, mining, foraging and harvesting
    chestRoll: 0.05,     // chance of a bonus roll of loot from a chest
    loot: 0.10,          // + rare drop odds, relative (×1.1 at full Luck)
    save: 0.02,          // chance to survive a killing blow on 1 HP...
    saveCD: 600,         // ...at most once every this many seconds
  },
};

// The five attributes. `per` is what each attribute level adds (see PASSIVES for what each means).
const ATTR_LIST = ['str', 'dex', 'int', 'con', 'cha'];
const ATTRS = {
  str: { name: 'Strength', c: '#ff8a6a', does: 'Melee attacks, hoeing, chopping and mining',
    per: { atk: 0.6, toolSpeed: 0.004, toolPow: 1 / 12, stab: 0.15, knock: 0.005 } },
  dex: { name: 'Dexterity', c: '#8ae07a', does: 'Ranged attacks, dive rolls, jumping and watering',
    per: { speed: 0.002, critMul: 0.005, rollSta: 0.003, ranged: 0.01, draw: 0.004, fall: 0.005 } },
  int: { name: 'Intelligence', c: '#a8a0ff', does: 'Magic, crafting, harvesting and foraging',
    per: { mana: 1.5, manaRegen: 0.01, spell: 1.25, castSpeed: 0.003, craftCost: 0.003 } },
  con: { name: 'Constitution', c: '#ff8aa8', does: 'Eating, sleeping and healing',
    per: { hp: 4, sta: 1.5, energy: 1, hpRegen: 0.02, food: 0.01, hunger: 0.003, resist: 0.004 } },
  cha: { name: 'Charisma', c: '#ffd86a', does: 'Talking, trading, animal care and planting',
    per: { buy: 0.0025, sell: 0.0025, quest: 0.005, friend: 0.01 } },
};
// How each passive is shown. `later`: it waits for a system that isn't in the game yet.
const pct = v => `${Math.round(v * 100)}%`;
const PASSIVES = {
  atk: v => `Attack +${Math.floor(v)}`, toolSpeed: v => `Tools ${pct(v)} faster`, toolPow: v => `Tools hit +${Math.floor(v)} harder`,
  stab: v => `Stability +${Math.floor(v)}`, knock: v => `Knockback +${pct(v)}`,
  speed: v => `Speed +${pct(v)}`, critMul: v => `Crit damage +${pct(v)}`, rollSta: v => `Rolls cost ${pct(v)} less stamina`,
  ranged: v => `Ranged damage +${pct(v)} (with bows)`, draw: v => `Bows draw ${pct(v)} faster (with bows)`, fall: v => `Fall damage −${pct(v)} (with jumping)`,
  mana: v => `Max mana +${Math.floor(v)}`, manaRegen: v => `Mana regen +${pct(v)}`, spell: v => `Spell power +${Math.floor(v)}`,
  castSpeed: v => `Casting ${pct(v)} faster`, craftCost: v => `Crafting uses ${pct(v)} fewer materials`,
  hp: v => `Max HP +${Math.floor(v)}`, sta: v => `Max stamina +${Math.floor(v)}`, energy: v => `Max energy +${Math.floor(v)}`,
  hpRegen: v => `Heal ${v.toFixed(1)} HP a second`, food: v => `Food heals +${pct(v)}`, hunger: v => `Tools use ${pct(v)} less energy`,
  resist: v => `Hexes wear off ${pct(v)} sooner`,
  buy: v => `Shop prices −${pct(v)}`, sell: v => `Shops pay +${pct(v)}`, quest: v => `Quest rewards +${pct(v)}`, friend: v => `Friendship grows ${pct(v)} faster`,
};
// Whole-number passives (shown once they reach 1); the rest are percentages
const WHOLE_PASSIVES = ['atk', 'toolPow', 'stab', 'mana', 'spell', 'hp', 'sta', 'energy'];
const passiveShown = (k, v) => (WHOLE_PASSIVES.includes(k) ? Math.floor(v) >= 1 : k === 'hpRegen' ? v >= 0.05 : Math.round(v * 100) >= 1);

// ---------- Where XP comes from ----------
// [attribute, base XP]. The difficulty of each action is worked out where it happens (null: the
// same XP at every level). Monster XP is shared out by how much of its health each blow takes.
const XP_SOURCES = {
  hoe: ['str', 1], water: ['dex', 1], plant: ['cha', 1], harvest: ['int', 2], forage: ['int', 2],
  dodge: ['dex', 3],          // × 2 for a power move
  craft: ['int', 3],          // × (station tier + 1)
  bind: ['int', 40],          // binding the spellbook to a new tier
  heal: ['int', 0.3],         // per HP a healing spell restores
  eat: ['con', 0.4],          // per HP restored (none at full health)
  sleep: ['con', 20],         // once a day
  talk: ['cha', 4],           // once per villager a day
  gift: ['cha', 4],           // loved ×2, hated ×0
  trade: ['cha', 1 / 40],     // per gold spent or earned in a shop
  pet: ['cha', 3],            // once per animal a day
  egg: ['cha', 1.5],
  quest: ['cha', 25],         // a task or favor done
};
// Monster XP (for the whole monster) and difficulty. Underground, difficulty is the floor.
const MON_XP = { slime: 8, rockslime: 12, wisp: 10, wolf: 18, dslime: 6, bat: 7, skeleton: 12, goblin: 12, mimic: 20 };
const MON_DIFF = { slime: 2, wisp: 6, rockslime: 8, wolf: 10, dslime: 2, bat: 3, skeleton: 5, goblin: 5, mimic: 8 };
// Chopping and mining: XP and difficulty of each thing broken (underground, at least the floor)
const OBJ_XP = { tree: [5, 4], stump: [2, 2], rock: [1, 2], ore: [3, 8], crystal: [6, 15], boulder: [4, 10], bush: [2, 1], twig: [1, 1], weed: [1, 1], gem: [10, 25], darkore: [6, 35] };
const cropDiff = id => clamp(Math.round(CROPS[id].sell / 8), 1, 60);

// ---------- Perks ----------
// Each attribute has PROG.perkSlots.length slots. A slot unlocks at its attribute level, costs its
// perk points, and offers several perks; you pick one. A perk is an entry here:
//   id: { attr: 'str', tier: 0, name: 'Cleave', desc: '...',
//         stats: { atk: 4, crit: 0.02 },        // added in recalcStats (any ST/S stat it knows)
//         hooks: { onMeleeHit(e, hit) {} } }    // optional behaviour, run at named points (perkHook)
// The perks themselves are still to be designed (see the design doc).
const PERKS = {};
