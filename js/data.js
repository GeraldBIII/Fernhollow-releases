'use strict';
// ---------- Settings (saved separately from the game) ----------
const SETTINGS_KEY = 'fernhollow-settings-v1';
const SAVE_KEY = 'fernhollow-save-v5'; // v5: attributes learned by doing, perks (v4: the fjord valley, cell by cell)
const OLD_SAVE_KEYS = ['fernhollow-save-v4', 'fernhollow-save-v3']; // older saves are kept, but they don't load into this version
const Settings = Object.assign(
  { music: 50, sfx: 80, zoom: 0, touch: 'auto', rumble: true, clock24: false, highlight: true, xpText: true, god: false, onehit: false },
  Store.get(SETTINGS_KEY, {})
);
const saveSettings = () => Store.set(SETTINGS_KEY, Settings);
// Camera zoom: steps away from the automatic size (older saves stored far / normal / close)
if (typeof Settings.zoom !== 'number') Settings.zoom = { far: -1, close: 1 }[Settings.zoom] || 0;
const ZOOM_MIN = -2, ZOOM_MAX = 3;
const ZOOM_NAMES = { '-2': 'Farthest', '-1': 'Far', 0: 'Normal', 1: 'Close', 2: 'Closer', 3: 'Closest' };

// ---------- Calendar ----------
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const DAYS_PER_SEASON = 14;
const MIN_PER_SEC = 10 / 7; // in-game minutes per real second (a day lasts ~14 minutes)
// Dawn and dusk shift with the seasons (minutes after midnight): spring, summer, autumn, winter.
// Nights run on until dawn, when a new day begins wherever you are.
const DAWN = [6 * 60, 5 * 60, 6 * 60, 7 * 60];
const DUSK = [17.5 * 60, 18.5 * 60, 17.5 * 60, 16.5 * 60];
const DAY_START = DAWN[0];

// ---------- Crops ----------
const CROPS = {
  carrot: { name: 'Glimmer Carrot', seed: 20, sell: 40, days: 4, seasons: [0, 1], leaf: '#5fbf4a', fruit: '#ff9a3c', shape: 'root', food: 12, desc: 'A carrot that faintly sparkles. Crunchy and cheerful.' },
  bloom: { name: 'Moonbloom', seed: 40, sell: 95, days: 6, seasons: [0, 2], leaf: '#4e9e7a', fruit: '#d6e8ff', shape: 'flower', glow: true, desc: 'A pale flower that glows softly under the moon.' },
  ember: { name: 'Emberroot', seed: 30, sell: 75, days: 5, seasons: [1], leaf: '#7a9a3a', fruit: '#e0402a', shape: 'root', food: 14, desc: 'Warm to the touch, even in the shade.' },
  berry: { name: 'Dawnberry', seed: 80, sell: 38, days: 7, regrow: 3, seasons: [1, 2], leaf: '#3f8f4f', fruit: '#f05a9a', shape: 'bush', food: 10, desc: 'Sweet berries that taste like sunrise. Keeps producing after harvest.' },
  pumpkin: { name: 'Wisp Pumpkin', seed: 70, sell: 220, days: 9, seasons: [2], leaf: '#4f8a3a', fruit: '#9b7bff', shape: 'big', glow: true, food: 25, desc: 'Some say a wisp sleeps inside each one.' },
  melon: { name: 'Frostmelon', seed: 60, sell: 160, days: 7, seasons: [3], leaf: '#5aa6a0', fruit: '#9ee8ff', shape: 'big', food: 20, desc: 'Grows only in the cold. Crisp, icy and sweet.' },
};

// ---------- Items ----------
const ITEMS = {
  hoe: { name: 'Hoe', cat: 'tool', desc: 'Till soil on your farm so you can plant seeds.' },
  can: { name: 'Watering Can', cat: 'tool', desc: 'Water tilled soil. Refill it at any pond or river.' },
  axe: { name: 'Axe', cat: 'tool', desc: 'Chop branches, stumps, bushes and trees for wood.' },
  pick: { name: 'Pickaxe', cat: 'tool', desc: 'Breaks rocks, crystals and ore. Also picks up placed items and un-tills empty soil.' },
  wood: { name: 'Wood', cat: 'mat', sell: 2, desc: 'Sturdy timber for crafting.' },
  stone: { name: 'Stone', cat: 'mat', sell: 2, desc: 'A common stone. Useful for crafting.' },
  fiber: { name: 'Fiber', cat: 'mat', sell: 1, desc: 'Tough plant fiber from weeds.' },
  shard: { name: 'Aether Shard', cat: 'mat', sell: 60, desc: 'A crystal humming with old magic. Mine crystal rocks, like the ones by the old mine on your farm.' },
  ore: { name: 'Star-Iron Ore', cat: 'mat', sell: 15, desc: 'Ore flecked with tiny stars.' },
  gel: { name: 'Moss Gel', cat: 'mat', sell: 6, desc: 'Squishy. Left behind by slimes.' },
  pelt: { name: 'Wolf Pelt', cat: 'mat', sell: 45, desc: 'Thick, silver-grey fur from a Wolfwood wolf.' },
  gloom: { name: 'Gloom Essence', cat: 'mat', sell: 14, desc: 'The dim remains of a night wisp.' },
  cap: { name: 'Fairy Cap', cat: 'forage', sell: 30, food: 15, heal: 20, desc: 'A spotted mushroom from the woods. Restores 15 energy and 20 health.' },
  dew: { name: 'Dewblossom', cat: 'forage', sell: 25, desc: 'A wildflower that is always wet with morning dew.' },
  heather: { name: 'Heather', cat: 'forage', sell: 20, desc: 'A clump of pink and violet heather from the meadows. It smells of honey.' },
  glowcap: { name: 'Glowcap', cat: 'forage', sell: 45, desc: 'A softly shining mushroom. Mirabel uses these.' },
  fence: { name: 'Fence', cat: 'place', place: 'fence', sell: 1, desc: 'Keeps things in. Or out.' },
  sprinkler: { name: 'Rune Sprinkler', cat: 'place', place: 'sprinkler', sell: 150, desc: 'Waters the 8 tiles around it every morning.' },
  lantern: { name: 'Fae Lantern', cat: 'place', place: 'lantern', sell: 50, desc: 'A little light for long nights.' },
  ale: { name: 'Fjord Ale', cat: 'food', food: 35, heal: 5, sell: 12, desc: 'Dark, foamy and a little salty. From the Salt Herring. Restores 35 energy.' },
  soup: { name: "Fisherman's Soup", cat: 'food', food: 70, heal: 45, sell: 60, desc: 'Fish, leeks and cream: the Salt Herring\'s best. Restores 70 energy and 45 health.' },
  stew: { name: 'Forest Stew', cat: 'food', food: 60, heal: 30, sell: 90, desc: 'Hearty and warm. Restores 60 energy.' },
  tonic: { name: 'Vigor Tonic', cat: 'food', food: 100, heal: 60, sell: 60, desc: 'Fizzy and bright. Restores 100 energy.' },
  dust: { name: 'Growth Dust', cat: 'special', sell: 20, desc: 'Sprinkle on a growing crop to speed it up by one day.' },
  rope: { name: 'Escape Rope', cat: 'special', sell: 50, desc: 'Use it in Moonfall Depths to climb straight back to the surface.' },
  bomb: { name: 'Bomb', cat: 'special', sell: 15, desc: 'Press B (or click the right stick) in Moonfall Depths to light one. Blasts monsters and rocks, and opens cracked walls to secret rooms.' },
  dkey: { name: 'Moonfall Key', cat: 'special', sell: 20, desc: 'Opens a locked door in Moonfall Depths. Perk rooms are locked from floor 2 down.' },
  salve: { name: 'Slime Salve', cat: 'food', food: 20, heal: 50, sell: 70, desc: 'Gooey, but it closes wounds fast. Restores 50 health.' },
  // Dungeon loot
  bone: { name: 'Bone', cat: 'loot', sell: 8, desc: 'Dropped by skeletons. Bram buys these for crafting.' },
  batwing: { name: 'Bat Wing', cat: 'loot', sell: 12, desc: 'Thin and leathery. Mirabel uses them in potions.' },
  gobtooth: { name: 'Goblin Tooth', cat: 'loot', sell: 14, desc: 'Sharp and slightly gross. Bram can work these into blades.' },
  darkiron: { name: 'Darksteel Ore', cat: 'mat', sell: 45, desc: 'Heavy black ore from floor 10 of Moonfall Depths and deeper.' },
  ruby: { name: 'Ember Ruby', cat: 'loot', sell: 160, desc: 'A gem that feels warm. Found in gem rocks and treasure chests.' },
  sapphire: { name: 'Tide Sapphire', cat: 'loot', sell: 220, desc: 'A deep blue gem that hums like the sea.' },
  relic: { name: 'Ancient Relic', cat: 'loot', sell: 600, desc: 'A carved idol from deep in the Depths. Mirabel pays well for these.' },
  // Deep materials: each band of ten floors has its own (see DEPTH_BANDS)
  sporecap: { name: 'Glimmer Spore', cat: 'mat', sell: 60, desc: 'A glowing spore from the Fungal Hollows (floors 11–20).' },
  tidepearl: { name: 'Tide Pearl', cat: 'mat', sell: 90, desc: 'A cold pearl from the Drowned Halls (floors 21–30).' },
  emberite: { name: 'Emberite', cat: 'mat', sell: 130, desc: 'Ore that never cools, from the Ember Deeps (floors 31–40).' },
  gravebone: { name: 'Grave Marrow', cat: 'mat', sell: 170, desc: 'Ancient bone, hard as iron, from the Bone Catacombs (floors 41–50).' },
  prism: { name: 'Prism Crystal', cat: 'mat', sell: 220, desc: 'Splits light into rainbows. From the Crystal Vaults (floors 51–60).' },
  frostcore: { name: 'Frost Core', cat: 'mat', sell: 280, desc: 'A heart of never-melting ice from the Frostbound Reach (floors 61–70).' },
  voidsilk: { name: 'Voidsilk', cat: 'mat', sell: 350, desc: 'Thread spun from shadow in the Shadow Warrens (floors 71–80).' },
  starmetal: { name: 'Star Metal', cat: 'mat', sell: 450, desc: 'Fallen-star iron from the Starfall Ruins (floors 81–90).' },
  mooncore: { name: 'Moon Core', cat: 'mat', sell: 600, desc: 'Pure moonlight made solid, from the Heart of Moonfall (floors 91–100).' },
  // Story: one Moonshard from each guardian on floors 10, 20 … 100
  ms1: { name: 'Verdant Moonshard', cat: 'key', sell: 0, desc: 'Taken from Mossback on floor 10. One of the ten Moonshards. Elder Oswin may know what they are for.' },
  ms2: { name: 'Spore Moonshard', cat: 'key', sell: 0, desc: 'Taken from the Spore Mother on floor 20. One of the ten Moonshards.' },
  ms3: { name: 'Tide Moonshard', cat: 'key', sell: 0, desc: 'Taken from Tidewing on floor 30. One of the ten Moonshards.' },
  ms4: { name: 'Ember Moonshard', cat: 'key', sell: 0, desc: 'Taken from Cinderjaw on floor 40. One of the ten Moonshards.' },
  ms5: { name: 'Bone Moonshard', cat: 'key', sell: 0, desc: 'Taken from the Bone Colossus on floor 50. One of the ten Moonshards.' },
  ms6: { name: 'Prism Moonshard', cat: 'key', sell: 0, desc: 'Taken from Prismara on floor 60. One of the ten Moonshards.' },
  ms7: { name: 'Frost Moonshard', cat: 'key', sell: 0, desc: 'Taken from Rimefang on floor 70. One of the ten Moonshards.' },
  ms8: { name: 'Shadow Moonshard', cat: 'key', sell: 0, desc: 'Taken from the Hollow King on floor 80. One of the ten Moonshards.' },
  ms9: { name: 'Star Moonshard', cat: 'key', sell: 0, desc: 'Taken from Astrael on floor 90. One of the ten Moonshards.' },
  ms10: { name: 'Heart of Moonfall', cat: 'key', sell: 0, desc: 'The last Moonshard, from the very bottom of Moonfall Depths. It beats like a heart.' },
  // Crafting stations (place them, then craft nearby)
  workbench: { name: 'Workbench', cat: 'place', place: 'workbench', sell: 30, desc: 'Crafting station, tier 1. Place it, then craft nearby: tools of the trade, basic gear, bombs and ropes.' },
  forge: { name: 'Forge', cat: 'place', place: 'forge', sell: 200, desc: 'Crafting station, tier 2. Metal gear, Moonfall Keys, and gear from floors 11–30.' },
  anvil: { name: 'Rune Anvil', cat: 'place', place: 'anvil', sell: 600, desc: 'Crafting station, tier 3. Gear from floors 31–50 and Greater Salves.' },
  altar: { name: 'Arcane Altar', cat: 'place', place: 'altar', sell: 1500, desc: 'Crafting station, tier 4. Gear from floors 51–70 and Moon Elixirs.' },
  starforge: { name: 'Starforge', cat: 'place', place: 'starforge', sell: 3000, desc: 'Crafting station, tier 5. The finest gear, from floors 71–100.' },
  // Ranch and coop
  plank: { name: 'Plank', cat: 'mat', sell: 12, desc: 'Wood sawn smooth at a Workbench. For building.' },
  thatch: { name: 'Thatch', cat: 'mat', sell: 10, desc: 'Bundled, dried fiber, woven at a Workbench. Roofs and nests.' },
  nails: { name: 'Iron Nails', cat: 'mat', sell: 6, desc: 'Hammered from ore at a Workbench.' },
  coop: { name: 'Chicken Coop', cat: 'place', place: 'coop', sell: 400, desc: 'A home for hens, 3 tiles wide. Place it on your farm, add nests, then buy chickens from Marigold.' },
  nest: { name: 'Nest', cat: 'place', place: 'nest', sell: 40, desc: 'A straw nest. Each of your chickens needs its own; they roost in them at night and lay eggs.' },
  lute: { name: "Lirien's Lute", cat: 'key', sell: 0, desc: 'A bard\'s lute, a little damp from the rain. Lirien in the Gilded Griffin will want it back.' },
  spellbook: { name: 'Spellbook', cat: 'key', sell: 0, desc: 'A book of blank pages from the Moonwell. Runes you find are written in it; open Bag → Spells to build spells. Select it on your hotbar and left-click to cast where you aim.' },
  runeink: { name: 'Rune Ink', cat: 'mat', sell: 30, desc: 'Ink that holds a rune. Made at a Rune Table from Gloom Essence and Dewblossoms.' },
  aetherink: { name: 'Aether Ink', cat: 'mat', sell: 120, desc: 'Shimmering ink for stronger runes. Made at a Rune Table.' },
  starink: { name: 'Starlit Ink', cat: 'mat', sell: 400, desc: 'Ink with a glimmer of starlight in it, for the rarest runes. Made at a Rune Table.' },
  runetable: { name: 'Rune Table', cat: 'place', place: 'runetable', sell: 80, desc: 'A writing table for magic. Stand by it to write runes into your spellbook, make inks and rebind your book.' },
  climbgear: { name: 'Climbing Gear', cat: 'key', sell: 0, desc: "Brokk's rope, pitons and harness. Lets you climb the rope ladders up the cliffs to the Highlands of the Aether Vale." },
  moonpetal: { name: 'Moonpetal', cat: 'forage', sell: 70, desc: 'A flower from the Aether Vale that glows softly all night.' },
  egg: { name: 'Egg', cat: 'food', food: 20, heal: 5, sell: 40, desc: 'Fresh from your own hens. Restores 20 energy.' },
  gsalve: { name: 'Greater Salve', cat: 'food', food: 30, heal: 150, sell: 200, desc: 'Restores 150 health.' },
  elixir: { name: 'Moon Elixir', cat: 'food', food: 150, heal: 9999, sell: 500, desc: 'Restores all your health and 150 energy.' },
};
for (const [k, c] of Object.entries(CROPS)) {
  const when = c.seasons.map(s => SEASONS[s]).join(' & ');
  ITEMS[k] = { name: c.name, cat: 'crop', sell: c.sell, food: c.food, desc: c.desc + (c.food ? ` Restores ${c.food} energy.` : '') };
  ITEMS['seed_' + k] = {
    name: c.name + ' Seeds', cat: 'seed', crop: k, price: c.seed, sell: Math.floor(c.seed / 2),
    desc: `Plant in tilled soil and water daily. Ready in ${c.days} days${c.regrow ? `, then every ${c.regrow} days` : ''}. Grows in ${when}.`,
  };
}
// ---------- Gear (equipment) ----------
// stats: atk (weapon damage), def, hp, sta (stamina), speed (+%), crit (+%), block (% of damage stopped)
// vis: how the piece looks on the hero
// Weapons are hotbar items (select one and press Use, or Attack); the rest are worn.
const EQUIP_SLOTS = ['shield', 'head', 'body', 'feet', 'trinket'];
const SLOT_NAMES = { weapon: 'Weapon', shield: 'Shield', head: 'Head', body: 'Body', feet: 'Feet', trinket: 'Trinket' };
const GEAR = {
  sword: { name: 'Thornblade', slot: 'weapon', sell: 20, swing: 0.24, reach: 17, stats: { atk: 10 }, desc: 'An old fae-forged blade. Reliable and quick.' },
  dagger: { name: 'Wolfbite Dagger', slot: 'weapon', sell: 200, swing: 0.15, reach: 14, stats: { atk: 8, crit: 0.1 }, desc: 'Short and wickedly fast. Lands critical hits often.' },
  ironsword: { name: 'Star-Iron Sword', slot: 'weapon', sell: 600, swing: 0.24, reach: 18, stats: { atk: 18 }, desc: 'A well-balanced blade forged by Bram.' },
  hammer: { name: 'Stoneheart Hammer', slot: 'weapon', sell: 900, swing: 0.4, reach: 20, knock: 1.9, stats: { atk: 27, stab: 6 }, desc: 'Slow, heavy, and sends monsters flying.' },
  moonblade: { name: 'Moonsteel Blade', slot: 'weapon', sell: 1500, swing: 0.22, reach: 20, stats: { atk: 32, crit: 0.06 }, desc: 'Forged from Aether Shards. It hums in moonlight.' },
  buckler: { name: 'Wooden Buckler', slot: 'shield', sell: 40, stats: { def: 1, block: 0.5 }, vis: { c: '#a8743e', rim: '#6b4429' }, desc: 'A round plank shield. Better than nothing.' },
  kite: { name: 'Iron Kite Shield', slot: 'shield', sell: 600, stats: { def: 3, block: 0.7, stab: 3 }, vis: { c: '#c0404a', rim: '#9aa2b4' }, desc: 'Tall iron shield with a crimson face.' },
  aegis: { name: 'Moon Aegis', slot: 'shield', sell: 1400, stats: { def: 5, block: 0.85, stab: 4 }, vis: { c: '#cfe0ff', rim: '#6a4aa8' }, desc: 'Shimmering shield that drinks blows like moonlight.' },
  leathercap: { name: 'Leather Cap', slot: 'head', sell: 100, stats: { def: 1 }, vis: { kind: 'cap', c: '#8a5a34' }, desc: 'Keeps the rain and the sticks off.' },
  wolfhood: { name: 'Wolf Hood', slot: 'head', sell: 300, stats: { def: 2, crit: 0.04 }, vis: { kind: 'hood', c: '#8a8f9e' }, desc: 'Made from wolf pelts, ears and all. Sharpens your senses.' },
  ironhelm: { name: 'Iron Helm', slot: 'head', sell: 450, stats: { def: 3, stab: 2 }, vis: { kind: 'helm', c: '#9aa2b4' }, desc: 'A sturdy helmet with a nose guard.' },
  tunic: { name: 'Padded Tunic', slot: 'body', sell: 100, stats: { def: 2 }, vis: { kind: 'tunic', c: '#7a5a8a' }, desc: 'Quilted cloth that softens blows.' },
  wolfcoat: { name: 'Wolfhide Coat', slot: 'body', sell: 400, stats: { def: 3, hp: 15 }, vis: { kind: 'coat', c: '#6e7383' }, desc: 'Warm, tough and smells faintly of forest.' },
  mail: { name: 'Star-Iron Mail', slot: 'body', sell: 1000, stats: { def: 6, stab: 4 }, vis: { kind: 'mail', c: '#a8b0c0' }, desc: 'Interlocking rings of starry iron.' },
  boots: { name: 'Leather Boots', slot: 'feet', sell: 80, stats: { def: 1, speed: 0.05 }, vis: { c: '#6b4429' }, desc: 'Comfortable boots for long walks.' },
  swiftboots: { name: 'Swiftstep Boots', slot: 'feet', sell: 500, stats: { def: 1, speed: 0.12 }, vis: { c: '#3fae9a' }, desc: 'Enchanted by Mirabel. Your feet feel light.' },
  greaves: { name: 'Iron Greaves', slot: 'feet', sell: 380, stats: { def: 3, stab: 3 }, vis: { c: '#9aa2b4' }, desc: 'Heavy iron boots.' },
  charm: { name: 'Clover Charm', slot: 'trinket', sell: 250, stats: { crit: 0.06 }, vis: { c: '#5fbf4a' }, desc: 'A four-leaf clover sealed in amber.' },
  amulet: { name: 'Vigor Amulet', slot: 'trinket', sell: 380, stats: { sta: 30 }, vis: { c: '#e7b85a' }, desc: 'You could run all day.' },
  pendant: { name: 'Heart Pendant', slot: 'trinket', sell: 420, stats: { hp: 25 }, vis: { c: '#e0406a' }, desc: 'Warm against your chest.' },
  gobshiv: { name: 'Goblin Shiv', slot: 'weapon', sell: 300, swing: 0.16, reach: 14, stats: { atk: 14, crit: 0.12 }, desc: 'Crude, jagged, and very quick.' },
  dgreatsword: { name: 'Darksteel Greatsword', slot: 'weapon', sell: 2500, swing: 0.32, reach: 22, knock: 1.5, stats: { atk: 44, stab: 5 }, desc: 'A huge black blade that cleaves through the deep.' },
  bonehelm: { name: 'Bone Helm', slot: 'head', sell: 350, stats: { def: 3, hp: 10, stab: 2 }, vis: { kind: 'helm', c: '#e8e4d8' }, desc: 'Built from skeleton bones. Grim, but sturdy.' },
  batcloak: { name: 'Batwing Cloak', slot: 'body', sell: 500, stats: { def: 3, speed: 0.08 }, vis: { kind: 'tunic', c: '#4a3a5a' }, desc: 'Light as a shadow.' },
  dplate: { name: 'Darksteel Plate', slot: 'body', sell: 2200, stats: { def: 10, stab: 8 }, vis: { kind: 'mail', c: '#4a4a5a' }, desc: 'Heavy black armor forged from the deep.' },
  sward: { name: 'Sapphire Ward', slot: 'shield', sell: 2000, stats: { def: 7, block: 0.9, stab: 5 }, vis: { c: '#3a7ad8', rim: '#3a3a4a' }, desc: 'A darksteel shield set with a humming sapphire.' },
  rubyring: { name: 'Ruby Ring', slot: 'trinket', sell: 900, stats: { atk: 4, crit: 0.1 }, vis: { c: '#e0302a' }, desc: 'It burns faintly when you swing.' },
  // Deep gear (crafted at higher stations, or dropped in Moonfall Depths). ic = icon style and colors.
  sporeblade: { name: 'Sporecap Sabre', slot: 'weapon', sell: 1800, swing: 0.2, reach: 19, stats: { atk: 52, crit: 0.08 }, ic: ['sword', '#c86ad8', '#5a3a22'], desc: 'A curved blade grown, not forged.' },
  pearlhelm: { name: 'Pearl Helm', slot: 'head', sell: 1500, stats: { def: 7, hp: 15 }, vis: { kind: 'helm', c: '#d8e8f0' }, desc: 'Lined with tide pearls. Cool and calm.' },
  pearlmail: { name: 'Pearlscale Mail', slot: 'body', sell: 2400, stats: { def: 14, hp: 20, stab: 5 }, vis: { kind: 'mail', c: '#a8d0e0' }, desc: 'Scales of nacre that turn aside blades.' },
  emberaxe: { name: 'Emberite Waraxe', slot: 'weapon', sell: 3200, swing: 0.3, reach: 20, knock: 1.6, stats: { atk: 72, stab: 5 }, ic: ['axe', '#ff7a2a', '#3a2a2a'], desc: 'Still glowing from the forge, and always will be.' },
  emberguard: { name: 'Emberite Shield', slot: 'shield', sell: 3000, stats: { def: 10, block: 0.9, stab: 6 }, vis: { c: '#ff7a2a', rim: '#3a2a2a' }, desc: 'Warm to hold. Hot to hit.' },
  marrowplate: { name: 'Marrow Plate', slot: 'body', sell: 4200, stats: { def: 20, hp: 40, stab: 8 }, vis: { kind: 'mail', c: '#e8dcc0' }, desc: 'Armor of ancient bone, harder than iron.' },
  marrowboots: { name: 'Marrow Greaves', slot: 'feet', sell: 3000, stats: { def: 8, speed: 0.05, stab: 3 }, vis: { c: '#e8dcc0' }, desc: 'Light, pale and very tough.' },
  prismblade: { name: 'Prism Edge', slot: 'weapon', sell: 6000, swing: 0.2, reach: 21, stats: { atk: 95, crit: 0.12 }, ic: ['sword', '#c8f0ff', '#ff6ad8'], desc: 'Each swing scatters little rainbows.' },
  prismcrown: { name: 'Prism Circlet', slot: 'head', sell: 5200, stats: { def: 12, crit: 0.08 }, vis: { kind: 'cap', c: '#c8f0ff' }, desc: 'A crystal circlet that sharpens your eye.' },
  frostbrand: { name: 'Frostbrand', slot: 'weapon', sell: 8000, swing: 0.26, reach: 22, stats: { atk: 125, crit: 0.06 }, ic: ['sword', '#8ad8ff', '#3a4a6a'], desc: 'Frost creeps along the blade.' },
  frostplate: { name: 'Rimeplate', slot: 'body', sell: 7600, stats: { def: 30, hp: 60, stab: 10 }, vis: { kind: 'mail', c: '#8ad8ff' }, desc: 'Armor of ice that never melts.' },
  frostboots: { name: 'Frostwalkers', slot: 'feet', sell: 6000, stats: { def: 12, speed: 0.1, stab: 4 }, vis: { c: '#8ad8ff' }, desc: 'You glide as if on ice.' },
  voidfang: { name: 'Voidfang', slot: 'weapon', sell: 11000, swing: 0.13, reach: 15, stats: { atk: 145, crit: 0.2 }, ic: ['dagger', '#6a4aa8', '#1a1020'], desc: 'A dagger of shadow. It strikes before you think.' },
  voidcloak: { name: 'Voidsilk Cloak', slot: 'body', sell: 10000, stats: { def: 34, hp: 40, speed: 0.12 }, vis: { kind: 'tunic', c: '#3a2a5a' }, desc: 'Woven from shadow. You move like smoke.' },
  starhammer: { name: 'Starfall Maul', slot: 'weapon', sell: 15000, swing: 0.4, reach: 23, knock: 2.2, stats: { atk: 215, stab: 10 }, ic: ['hammer', '#ffe58a', '#5a4a7a'], desc: 'A hammer with a fallen star for a head.' },
  starhelm: { name: 'Starmetal Helm', slot: 'head', sell: 12000, stats: { def: 20, hp: 40, stab: 4 }, vis: { kind: 'helm', c: '#ffe58a' }, desc: 'It glitters like the night sky.' },
  staraegis: { name: 'Star Aegis', slot: 'shield', sell: 14000, stats: { def: 22, block: 0.95, stab: 8 }, vis: { c: '#ffe58a', rim: '#5a4a7a' }, desc: 'A shield of starmetal. Almost nothing gets through.' },
  moonband: { name: 'Moonband', slot: 'trinket', sell: 16000, stats: { atk: 20, crit: 0.12, hp: 60 }, vis: { c: '#c8a8ff' }, desc: 'A ring of solid moonlight.' },
  // Unique gear: only found deep in Moonfall Depths (min = shallowest floor it can drop on)
  u_thorn: { name: "The Thorn King's Blade", slot: 'weapon', unique: true, min: 15, sell: 5000, swing: 0.2, reach: 20, stats: { atk: 64, crit: 0.15 }, ic: ['sword', '#5fbf4a', '#e7b85a'], desc: 'Thorns curl along the blade.' },
  u_tide: { name: "Tidecaller's Locket", slot: 'trinket', unique: true, min: 25, sell: 6000, stats: { hp: 80, sta: 60 }, vis: { c: '#3a7ad8' }, desc: 'You can hear the sea inside it.' },
  u_cinder: { name: 'Cinderheart Plate', slot: 'body', unique: true, min: 35, sell: 8000, stats: { def: 26, hp: 50, atk: 10, stab: 7 }, vis: { kind: 'mail', c: '#c0402a' }, desc: 'A furnace burns behind the breastplate.' },
  u_grave: { name: 'Gravewalker Boots', slot: 'feet', unique: true, min: 45, sell: 8000, stats: { def: 10, speed: 0.18 }, vis: { c: '#5a5a6a' }, desc: 'The dead never hear you coming.' },
  u_bulwark: { name: 'Prismatic Bulwark', slot: 'shield', unique: true, min: 55, sell: 10000, stats: { def: 18, block: 0.95, hp: 40, stab: 8 }, vis: { c: '#ff9ad8', rim: '#c8f0ff' }, desc: 'Blows shatter into light against it.' },
  u_winter: { name: "Winter's Edge", slot: 'weapon', unique: true, min: 65, sell: 14000, swing: 0.2, reach: 22, stats: { atk: 155, crit: 0.15 }, ic: ['sword', '#ffffff', '#3a7ad8'], desc: 'The air freezes in its wake.' },
  u_cowl: { name: 'Shadow Cowl', slot: 'head', unique: true, min: 75, sell: 14000, stats: { def: 18, crit: 0.15, speed: 0.08 }, vis: { kind: 'hood', c: '#2a2040' }, desc: 'Your face is only darkness.' },
  u_seeker: { name: 'Starseeker Ring', slot: 'trinket', unique: true, min: 85, sell: 18000, stats: { atk: 40, crit: 0.2 }, vis: { c: '#ffe58a' }, desc: 'It points toward the deepest dark.' },
  u_lastlight: { name: 'Moonfall, the Last Light', slot: 'weapon', unique: true, min: 95, sell: 30000, swing: 0.2, reach: 25, stats: { atk: 270, crit: 0.2 }, ic: ['sword', '#c8a8ff', '#ffe58a'], desc: 'A sword of pure moonlight from the heart of the Depths.' },
};
const STAT_LABELS = { atk: ['Attack', v => v], def: ['Defense', v => v], hp: ['Max HP', v => '+' + v], sta: ['Stamina', v => '+' + v], speed: ['Speed', v => '+' + Math.round(v * 100) + '%'], crit: ['Crit', v => '+' + Math.round(v * 100) + '%'], block: ['Block', v => Math.round(v * 100) + '%'], stab: ['Stability', v => '+' + v] };
const gearStatsText = id => Object.entries(GEAR[id].stats).map(([k, v]) => `${STAT_LABELS[k][0]} ${STAT_LABELS[k][1](v)}`).join(' · ');
for (const [k, g] of Object.entries(GEAR)) ITEMS[k] = { name: g.name, cat: 'gear', slot: g.slot, sell: g.sell, unique: !!g.unique, desc: `${g.desc} (${SLOT_NAMES[g.slot]}: ${gearStatsText(k)})` };

const isTool = id => ITEMS[id] && ITEMS[id].cat === 'tool';
const isGear = id => ITEMS[id] && ITEMS[id].cat === 'gear';
const maxStack = id => (isTool(id) || isGear(id) ? 1 : 999);
const isKeyItem = id => ITEMS[id] && ITEMS[id].cat === 'key';

// (Levels, attributes, XP and perks are in js/progression.js.)
// ---------- Damage types ----------
// Every hit deals one or more types of damage. Monsters shrug off some types and are weak to others
// (see RESIST in js/game.js). A weapon's mix is shown on its card in the Bag.
const DTYPES = {
  slash: { name: 'Slashing', c: '#e8e8f0' }, pierce: { name: 'Piercing', c: '#d8d0b8' }, blunt: { name: 'Blunt', c: '#c8a878' },
  // Elemental damage also leaves an effect behind, as strong as the element's share of the hit (see applyElements)
  fire: { name: 'Fire', c: '#ff8a2a', fx: 'burns' }, frost: { name: 'Frost', c: '#8ad8ff', fx: 'chills, then freezes' },
  arcane: { name: 'Arcane', c: '#c8a8ff', fx: 'exposes: more damage taken' }, poison: { name: 'Poison', c: '#7ae87a', fx: 'poisons, stacking' },
};
const WEAPON_DMG = {
  sword: { slash: 1 }, dagger: { pierce: 1 }, ironsword: { slash: 1 }, hammer: { blunt: 1 }, moonblade: { slash: 0.6, arcane: 0.4 },
  gobshiv: { pierce: 1 }, dgreatsword: { slash: 0.7, blunt: 0.3 }, sporeblade: { slash: 0.6, poison: 0.4 }, emberaxe: { slash: 0.6, fire: 0.4 },
  prismblade: { slash: 0.5, arcane: 0.5 }, frostbrand: { slash: 0.6, frost: 0.4 }, voidfang: { pierce: 0.6, arcane: 0.4 }, starhammer: { blunt: 0.7, arcane: 0.3 },
  u_thorn: { slash: 0.6, poison: 0.4 }, u_winter: { slash: 0.5, frost: 0.5 }, u_lastlight: { slash: 0.5, arcane: 0.5 },
};
const weaponTypes = id => WEAPON_DMG[id] || (id && GEAR[id] && GEAR[id].ic && { dagger: { pierce: 1 }, hammer: { blunt: 1 } }[GEAR[id].ic[0]]) || (id ? { slash: 1 } : { blunt: 1 }); // bare hands punch
const typesText = t => Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k, v]) => (Object.keys(t).length > 1 ? `${DTYPES[k].name} ${Math.round(v * 100)}%` : DTYPES[k].name)).join(' + ');


// Crafting stations: a recipe needs a station of its tier (or better) within a few steps.
const STATIONS = ['By hand', 'Workbench', 'Forge', 'Rune Anvil', 'Arcane Altar', 'Starforge'];
const STATION_ITEM = [null, 'workbench', 'forge', 'anvil', 'altar', 'starforge'];
const BLUEPRINTS = { coop: { name: 'Coop Blueprint', from: 'Marigold at her ranch (on the livestock farms, once they open)' } };
const RECIPES = [
  // By hand
  { id: 'workbench', qty: 1, st: 0, need: { wood: 20, stone: 10 } },
  { id: 'runetable', qty: 1, st: 1, need: { plank: 10, stone: 15, shard: 3 } },
  { id: 'fence', qty: 4, st: 0, need: { wood: 2 } },
  { id: 'salve', qty: 1, st: 0, need: { gel: 4, dew: 1 } },
  { id: 'stew', qty: 1, st: 0, need: { cap: 2, carrot: 1 } },
  { id: 'tonic', qty: 1, st: 0, need: { glowcap: 1, berry: 2 } },
  // Workbench
  { id: 'buckler', qty: 1, st: 1, need: { wood: 10 } },
  { id: 'wolfhood', qty: 1, st: 1, need: { pelt: 3, fiber: 4 } },
  { id: 'wolfcoat', qty: 1, st: 1, need: { pelt: 5, fiber: 6 } },
  { id: 'bonehelm', qty: 1, st: 1, need: { bone: 10 } },
  { id: 'batcloak', qty: 1, st: 1, need: { batwing: 8, fiber: 6 } },
  { id: 'gobshiv', qty: 1, st: 1, need: { gobtooth: 6, ore: 2 } },
  { id: 'lantern', qty: 1, st: 1, need: { wood: 5, shard: 1 } },
  { id: 'sprinkler', qty: 1, st: 1, need: { ore: 4, stone: 6, shard: 1 } },
  { id: 'bomb', qty: 2, st: 1, need: { stone: 4, gel: 2, ore: 1 } },
  { id: 'rope', qty: 1, st: 1, need: { fiber: 10 } },
  { id: 'forge', qty: 1, st: 1, need: { stone: 30, ore: 15, wood: 20 } },
  { id: 'plank', qty: 1, st: 1, need: { wood: 3 } },
  { id: 'thatch', qty: 1, st: 1, need: { fiber: 4 } },
  { id: 'nails', qty: 3, st: 1, need: { ore: 1, stone: 1 } },
  { id: 'coop', qty: 1, st: 1, bp: 'coop', need: { plank: 20, thatch: 12, nails: 15, stone: 20 } },
  { id: 'nest', qty: 1, st: 1, bp: 'coop', need: { plank: 1, thatch: 3 } },
  // Forge
  { id: 'moonblade', qty: 1, st: 2, need: { shard: 4, ore: 8, glowcap: 2 } },
  { id: 'aegis', qty: 1, st: 2, need: { shard: 5, ore: 10, stone: 10 } },
  { id: 'rubyring', qty: 1, st: 2, need: { ruby: 2, ore: 3 } },
  { id: 'dgreatsword', qty: 1, st: 2, need: { darkiron: 10, ruby: 1 } },
  { id: 'dplate', qty: 1, st: 2, need: { darkiron: 14, bone: 6 } },
  { id: 'sward', qty: 1, st: 2, need: { darkiron: 8, sapphire: 1 } },
  { id: 'dkey', qty: 1, st: 2, need: { ore: 3, shard: 1 } },
  { id: 'sporeblade', qty: 1, st: 2, need: { sporecap: 10, darkiron: 4 } },
  { id: 'pearlhelm', qty: 1, st: 2, need: { tidepearl: 6, ore: 6 } },
  { id: 'pearlmail', qty: 1, st: 2, need: { tidepearl: 10, darkiron: 6 } },
  { id: 'anvil', qty: 1, st: 2, need: { darkiron: 12, stone: 20, ruby: 1 } },
  // Rune Anvil
  { id: 'emberaxe', qty: 1, st: 3, need: { emberite: 12, darkiron: 6 } },
  { id: 'emberguard', qty: 1, st: 3, need: { emberite: 10, darkiron: 8 } },
  { id: 'marrowplate', qty: 1, st: 3, need: { gravebone: 14, emberite: 4 } },
  { id: 'marrowboots', qty: 1, st: 3, need: { gravebone: 8, batwing: 6 } },
  { id: 'gsalve', qty: 2, st: 3, need: { tidepearl: 1, gel: 6, glowcap: 1 } },
  { id: 'altar', qty: 1, st: 3, need: { prism: 6, gravebone: 6, sapphire: 2 } },
  // Arcane Altar
  { id: 'prismblade', qty: 1, st: 4, need: { prism: 12, emberite: 4 } },
  { id: 'prismcrown', qty: 1, st: 4, need: { prism: 8, sapphire: 1 } },
  { id: 'frostbrand', qty: 1, st: 4, need: { frostcore: 12, prism: 4 } },
  { id: 'frostplate', qty: 1, st: 4, need: { frostcore: 14, gravebone: 6 } },
  { id: 'frostboots', qty: 1, st: 4, need: { frostcore: 8, pelt: 4 } },
  { id: 'elixir', qty: 1, st: 4, need: { frostcore: 1, glowcap: 2, tidepearl: 1 } },
  { id: 'starforge', qty: 1, st: 4, need: { voidsilk: 8, starmetal: 6, frostcore: 6, relic: 1 } },
  // Starforge
  { id: 'voidfang', qty: 1, st: 5, need: { voidsilk: 12, starmetal: 4 } },
  { id: 'voidcloak', qty: 1, st: 5, need: { voidsilk: 16, frostcore: 4 } },
  { id: 'starhammer', qty: 1, st: 5, need: { starmetal: 16, mooncore: 2 } },
  { id: 'starhelm', qty: 1, st: 5, need: { starmetal: 10, voidsilk: 4 } },
  { id: 'staraegis', qty: 1, st: 5, need: { starmetal: 14, mooncore: 1 } },
  { id: 'moonband', qty: 1, st: 5, need: { mooncore: 3, sapphire: 2, ruby: 2 } },
];

// ---------- Characters ----------
const LOOKS = {
  player: { skin: '#f2c49b', hair: '#8a4e2a', shirt: '#4f9a5a', pants: '#5a4a7a', boots: '#4a2e1c', acc: ['strawhat'] },
  thistle: { skin: '#eab38a', hair: '#e0a040', shirt: '#c86a3a', pants: '#5a6a3a', acc: ['apron', 'ears'] },
  mirabel: { skin: '#e8c8b0', hair: '#cfd0e6', shirt: '#5a3a8a', pants: '#3a2a5a', acc: ['witch', 'robe'] },
  bram: { skin: '#e0a07a', hair: '#c0603a', shirt: '#7a5a3a', pants: '#4a4a5a', acc: ['beard', 'bandana'] },
  lumi: { skin: '#f6dcc8', hair: '#6fe3c8', shirt: '#b48cff', pants: '#7a5ac8', acc: ['ears', 'wings'] },
  oswin: { skin: '#e8bfa0', hair: '#ececec', shirt: '#3f5f9a', pants: '#2f3f6a', acc: ['beard', 'robe'] },
  nettle: { skin: '#a8c890', hair: '#3a2a4a', shirt: '#2a1a3a', pants: '#3a2a4a', acc: ['witch', 'robe'] },
  marigold: { skin: '#d8a07a', hair: '#e0a040', shirt: '#c0503a', pants: '#3f5f8a', acc: ['apron', 'bandana'] },
  ottar: { skin: '#e8b890', hair: '#e0c878', shirt: '#3a5a7a', pants: '#4a3a2a', acc: ['beard', 'apron'] },
  ingrid: { skin: '#f0d0b8', hair: '#f0e0a8', shirt: '#c8506a', pants: '#5a4a7a', acc: ['apron'] },
  halvard: { skin: '#e0b088', hair: '#8a6a4a', shirt: '#5a7a4a', pants: '#3a3a4a', acc: ['beard', 'bandana'] },
  grimble: { skin: '#7ac85a', hair: '#3a2a1a', shirt: '#8a5a34', pants: '#4a3a2a', acc: ['ears', 'bandana'] },
};

const NPCS = {
  thistle: {
    name: 'Thistle', cell: 'town', home: [52, 17], hours: [8, 20],
    loves: ['bloom', 'dew'], likes: ['carrot', 'berry', 'cap', 'heather'], hates: ['gloom', 'gel'],
    intro: "Oh! You must be the new farmer! I'm Thistle: seeds, sprouts and gossip, all sold right here at my stall. Open from 8 in the morning till 8 at night!",
    lines: [
      "Plant 'em, water 'em, talk to 'em. Plants love a good chat.",
      'Glimmer Carrots are the easiest crop in the hollow. Perfect for beginners!',
      "If the soil dries out, your crops won't grow that day. Water every morning!",
      'I once grew a Wisp Pumpkin so big it floated away. True story. Mostly.',
      'Rune Sprinklers water crops for you. Bram makes them, or you can craft one.',
      'Growth Dust is my secret recipe. Ground-up sunshine. Probably.',
    ],
    rain: ["Rain's the best kind of day. The crops water themselves and I get to nap!"],
    season: [
      "Spring's here! Moonblooms and Glimmer Carrots love this weather.",
      'Summer means Emberroots and Dawnberries. Hot and sweet!',
      "Autumn's for Wisp Pumpkins. Nine days to grow, but worth every coin.",
      'Most things sleep in winter, but Frostmelons wake right up.',
    ],
    hearts: ["You know, you're my favorite customer. Don't tell the others!"],
  },
  mirabel: {
    name: 'Mirabel', cell: 'town', home: [62, 26], hours: [9, 21],
    loves: ['shard', 'glowcap'], likes: ['cap', 'gloom', 'bloom'], hates: ['fiber'],
    intro: "Ah. The new keeper of the old farm. Your grandmother was a dear friend of mine. I'm Mirabel: tonics, lanterns, and the occasional curse removal.",
    lines: [
      'Glowcaps grow deep in the Whispering Woods. Bring me some and I may be... grateful.',
      'The Moonwell, out on the festival grounds, restores body and spirit. Once a day. It is not a fountain for greedy fools.',
      'Wisps drift out after dark. Carry your blade if you wander.',
      "I brew Vigor Tonics from Glowcaps and Dawnberries. You could too, if you're clever.",
      "Aether Shards sing if you listen closely. Most people don't.",
    ],
    rain: ['Rain carries the old magic down from the hills. Can you smell it?'],
    season: [
      'Spring air makes every potion fizz twice as hard.',
      'Summer nights are short. The wisps are grumpier for it.',
      'Autumn is when the veil is thinnest. Keep a lantern lit.',
      'Winter is for reading, brewing, and avoiding Bram\'s singing.',
    ],
    hearts: ["You've a kind heart. Rare, in my experience. Don't lose it."],
  },
  bram: {
    name: 'Bram', cell: 'town', home: [35, 60], hours: [8, 19],
    loves: ['ore', 'stew'], likes: ['stone', 'pumpkin', 'ember', 'pelt'], hates: ['dew'],
    intro: "Hrm. New farmer, eh? Bram. I make tools, fences, sprinklers. If it's metal, it's mine.",
    lines: [
      'Star-Iron Ore pokes out of the rocks by that old mine on your farm. Deeper down there is better ore, and worse company.',
      'A Rune Sprinkler waters the eight tiles around it every morning. Saves your back.',
      'Crystal nodes take a few good swings. Put your shoulders into it.',
      'My copper watering can holds more than twice as much. Worth every coin.',
      'Back in my adventuring days, I fought a slime the size of a barn. Lost my boots.',
    ],
    rain: ['Rain cools the forge too fast. Bad for steel, good for napping.'],
    season: [
      'Spring. Everyone wants new hoes. Hah.',
      'Summer heat plus forge heat. I sweat like a waterfall.',
      'Autumn is the best season for hammering. Crisp air, steady hands.',
      'Winter. Good time to stock up on ore before the snow piles high.',
    ],
    hearts: ["You're alright, farmer. Better than alright. Don't make it weird."],
  },
  lumi: {
    name: 'Lumi', away: 'the woods', home: [0, 0], hours: [10, 23],
    loves: ['dew', 'berry', 'heather'], likes: ['bloom', 'glowcap', 'carrot'], hates: ['ore', 'stone'],
    intro: "Hi hi! You can see me? Most big-folk can't! I'm Lumi. I live in the mushroom house in the woods!",
    lines: [
      'The mushrooms whisper where the Fairy Caps grow. They grow back every few days!',
      "Moonblooms shine at night like little moons. They're my favorite!",
      'If you get lost in the woods, just follow the path. The trees always lead home.',
      'Have you seen Moonfall? The waterfall where the river begins, way up north. It sparkles at night!',
      'The Moonwell glows brightest on the darkest nights.',
      "I'm not allowed in the Wolfwood. The wolves there are SO grumpy!",
    ],
    rain: ['Puddles are tiny lakes for tiny people. Like me!'],
    season: [
      'Spring flowers taste like honey. Not that I eat them. Much.',
      'In summer the fireflies come out to play tag with me!',
      'Autumn leaves make the best blankets.',
      'Snow is cold fairy dust. Brrr!',
    ],
    hearts: ["You're my best big-folk friend. I made you a secret handshake. It's mostly wiggling."],
  },
  oswin: {
    name: 'Elder Oswin', cell: 'town', home: [52, 30], hours: [7, 19],
    loves: ['pumpkin', 'stew'], likes: ['carrot', 'melon', 'cap'], hates: ['gel'],
    intro: 'So you made it. Welcome to Fernhollow, child. Your grandmother tended that farm for fifty years. The land has been waiting for you.',
    lines: [
      'The hollow remembers those who care for it.',
      'Ship your goods in the Market Crate beside your house. The merchants collect it each night.',
      'Cross the bridge east of town to the festival grounds. The Obelisk there is older than all of us.',
      'In my youth, the fae danced in the square every full moon. Perhaps they will again.',
      'Rest when you are tired. A farmer who passes out in a field wakes up poorer.',
    ],
    rain: ['A rainy day is a gift. Let the sky do the watering.'],
    season: [
      'Spring is for beginnings. Plant generously.',
      'Summer rewards those who water every day.',
      'Autumn harvests are the richest. Do not miss the Wisp Pumpkins.',
      'Winter is quiet, but not idle. Mine the forest rocks, mend your tools.',
    ],
    hearts: ['Your grandmother would be proud of you. I certainly am.'],
  },
  ottar: {
    name: 'Ottar', cell: 'town', home: [36, 22], hours: [11, 23],
    loves: ['egg', 'melon'], likes: ['carrot', 'ember', 'cap', 'heather'], hates: ['gloom', 'bone'],
    intro: "Ha! A new face! Ottar, keeper of the Salt Herring. Ale's cold, soup's hot, and the stories get taller after dark.",
    lines: [
      "The boats bring herring in the morning and gossip in the afternoon. I sell both.",
      'Fjord Ale: brewed with water straight off the big falls. Or so I tell the tourists.',
      'Bring me eggs and I will make you the best omelette north of anywhere.',
      "Mind the dock at high tide. Halvard fell in twice last spring. He'll deny it.",
      'They say the Obelisk hums on festival nights. I say that is the ale.',
    ],
    rain: ['Rain means a full bar and wet boots. Wipe your feet!'],
    season: ['Spring! The ice is off the fjord and the boats are back.', 'Summer nights here barely get dark. Good for business.', 'Autumn means stew season. My favourite season.', 'Winter. Everyone comes in to warm up. Nobody leaves.'],
    hearts: ["You're a regular now. Regulars get the good mugs."],
  },
  ingrid: {
    name: 'Ingrid', cell: 'town', home: [64, 46], hours: [9, 18],
    loves: ['heather', 'dew'], likes: ['bloom', 'pelt', 'fiber'], hates: ['gel', 'gloom'],
    intro: "Oh, hello! Ingrid, the tailor. Cloaks, coats, boots, caps: if it keeps the fjord wind out, I can stitch it.",
    lines: [
      'Wolf pelts make the warmest coats. Not that I go anywhere near wolves.',
      'A good stitch is like a good friend: you notice it most when it lets go.',
      'Heather makes a lovely purple dye. Bring me some sometime?',
      'Ottar asked me to patch his apron again. It is more patch than apron now.',
    ],
    rain: ['Rain is good for wool and bad for tempers.'],
    season: ['Spring colours this year: moss green and fjord blue.', 'Summer is linen weather. Light and breezy.', 'Autumn means thick knits. My fingers are already busy.', 'Winter cloaks are back in stock. Stay warm out there!'],
    hearts: ['I made something with you in mind. Just a little embroidery. Do you like it?'],
  },
  halvard: {
    name: 'Halvard', cell: 'town', home: [14, 32], hours: [8, 19],
    loves: ['plank', 'ore'], likes: ['wood', 'stone', 'egg'], hates: ['dew', 'heather'],
    intro: "Halvard. General store. If the boat brought it, I've got it; if it didn't, you don't need it.",
    lines: [
      "Planks, nails, thatch: everything a new farmer needs. Also rope. You'll need rope.",
      'Bigger backpack? Two thousand gold. Worth every coin, if you carry as much junk as I do.',
      "I did NOT fall off the dock. I was inspecting the pilings. From underneath.",
      'The old mine on your farm used to feed this whole town. Now it just eats adventurers.',
    ],
    rain: ['Rain. Good. Nobody haggles in the rain.'],
    season: ['Spring stock is in: seeds at Thistle\'s, everything else here.', 'Summer. The boats run every day. So do I.', 'Autumn. Stock up before the fjord gets moody.', 'Winter. Half the shelves, double the prices. Kidding. Mostly.'],
    hearts: ['You are good for business. And, I suppose, good company.'],
  },
  nettle: {
    name: 'Nettle', away: 'her hut on the plateau', home: [0, 0], hours: [8, 20],
    loves: ['gloom', 'batwing'], likes: ['cap', 'glowcap', 'gel'], hates: ['bloom', 'dew'],
    intro: "Hee hee! A new face! I'm Nettle, the witch of the Whispering Woods. Don't mind me, dearie. I only turn people into frogs on Tuesdays. And Wednesdays. And...",
    lines: [
      "A little lightning never hurt anyone. Well, it hurt a tree once. Badly.",
      'Have you seen Bram hop? Hee hee! Like a lovely little toad.',
      "My cauldron? Toadstool soup. Want a sip? No? Your loss, dearie.",
      'Mirabel calls me a menace. I call her a stick in the mud. A very nice stick.',
      "It's only a teeny hex. It wears off in a minute. Probably.",
    ],
    rain: ['Rain! Wonderful! Frogs love rain. So do I. Hee hee!'],
    season: ['Spring: frog season! Every season is frog season.', 'Summer storms are the best storms. I make my own.', 'Autumn leaves make lovely potion stirrers.', 'Brr. Even my warts are cold.'],
    hearts: ["You're the only one in town who doesn't run when they see me. I like you, dearie."],
  },
  marigold: {
    name: 'Marigold', away: 'the livestock farms', home: [0, 0], hours: [6, 18],
    loves: ['egg', 'berry'], likes: ['carrot', 'melon', 'stew', 'bloom'], hates: ['gloom', 'bone'],
    intro: "Well, howdy! I'm Marigold. This is my ranch: hens, eggs, and the best sunrise west of town. You're the one who took over the old farm? Then we're neighbors!",
    lines: [
      'A happy hen lays an egg every morning. Give her a nest and a good night\'s roost.',
      'Chickens roost in their nests at night. Don\'t go waking them!',
      'Planks, thatch and iron nails. That\'s all a good coop needs. Well, and a bit of stone.',
      'There are a couple of strays around town, two cats and two dogs. Pet them every day and they might follow you home.',
      'I collect the eggs at dawn, before the hens wake up. Best time of day.',
    ],
    rain: ['Rainy days, the hens stay in. Smart birds.'],
    season: ['Spring chicks are the cutest thing in the hollow.', 'Summer heat makes the hens lazy. Me too.', 'Autumn is egg-pie season!', 'Winter, I keep the coop extra snug with thatch.'],
    hearts: ["You've got a farmer's heart. Your grandmother would be tickled."],
  },
};

const GIFT_LINES = {
  love: ['Oh! This is wonderful. Thank you so much!', 'How did you know? I love this!'],
  like: ['How thoughtful. Thank you.', "Oh, I like this. Thanks!"],
  neutral: ['Oh, for me? Thanks.', "That's kind of you."],
  hate: ['...Hm. I\'ll, uh, find a use for it.', "Oh. That's... not really my thing."],
};

const FORTUNES = [
  'You hear a faint giggle from the water.',
  'A fish-shaped ripple winks at you.',
  'You feel lucky today.',
  'The coin sinks... and glows, just for a moment.',
  'Somewhere, a fairy just got a little richer.',
];

// ---------- Shops ----------
const SHOPS = {
  seeds: {
    buys: id => ['crop', 'seed', 'forage'].includes(ITEMS[id].cat) || id === 'fiber', buysText: 'crops, seeds, forage and fiber',
    name: "Thistle's Seed Stall", owner: 'thistle', greet: "Fresh seeds for the season! Only what'll grow right now.",
    stock: () => [
      ...Object.keys(CROPS).filter(k => CROPS[k].seasons.includes(S.season)).map(k => ({ id: 'seed_' + k, price: CROPS[k].seed })),
      { id: 'dust', price: 60 },
    ],
  },
  apothecary: {
    buys: id => ['gel', 'gloom', 'batwing', 'glowcap', 'cap', 'dew', 'shard', 'ruby', 'sapphire', 'relic', 'salve', 'tonic'].includes(id) || (ITEMS[id].slot === 'trinket'), buysText: 'magical things: gels, wings, gems, shards, relics and trinkets',
    name: "Mirabel's Clinic", owner: 'mirabel', greet: 'Potions, lanterns, and things you should not touch.',
    stock: () => [{ id: 'tonic', price: 150 }, { id: 'lantern', price: 250 }, { id: 'seed_bloom', price: 60 }, { id: 'charm', price: 600 }, { id: 'amulet', price: 900 }, { id: 'pendant', price: 1000 }, { id: 'swiftboots', price: 1200 }],
  },
  forge: {
    buys: id => ['ore', 'darkiron', 'stone', 'wood', 'bone', 'gobtooth', 'pelt', 'shard', 'ruby', 'sapphire'].includes(id) || (isGear(id) && ITEMS[id].slot !== 'trinket'), buysText: 'ore, stone, wood, bones, teeth, pelts, gems and gear',
    name: "Bram's Workshop", owner: 'bram', greet: 'Hrm. Buying or browsing?',
    stock: () => [
      { id: 'fence', price: 12 },
      { id: 'sprinkler', price: 700 },
      { id: 'dagger', price: 450 }, { id: 'ironsword', price: 1400 }, { id: 'hammer', price: 2200 },
      { id: 'buckler', price: 120 }, { id: 'kite', price: 1500 },
      { id: 'ironhelm', price: 1100 }, { id: 'mail', price: 2400 }, { id: 'greaves', price: 900 },
      { special: 'can', name: 'Copper Watering Can', desc: 'Holds 100 water instead of 40.', price: 1200, icon: 'can', avail: () => S.canMax < 100 },
    ],
  },
};

SHOPS.bar = {
  name: 'The Salt Herring', owner: 'ottar', greet: 'Sit, sit! Ale, soup, or both? Both is the right answer.',
  buys: id => ['crop', 'food'].includes(ITEMS[id].cat) || ['cap', 'heather', 'dew'].includes(id), buysText: 'crops, eggs, food and flowers for the tables',
  stock: () => [{ id: 'ale', price: 30 }, { id: 'soup', price: 140 }, { id: 'stew', price: 170 }, { id: 'tonic', price: 190 }],
};
SHOPS.store = {
  name: "Halvard's General Store", owner: 'halvard', greet: 'Rope, nails, planks, packs. If a boat brought it, I sell it.',
  buys: id => ['mat', 'forage'].includes(ITEMS[id].cat) && !['ms1', 'ms2', 'ms3', 'ms4', 'ms5', 'ms6', 'ms7', 'ms8', 'ms9', 'ms10'].includes(id), buysText: 'materials and forage',
  stock: () => [
    { id: 'wood', price: 8 }, { id: 'stone', price: 8 }, { id: 'fiber', price: 5 }, { id: 'plank', price: 40 }, { id: 'thatch', price: 35 }, { id: 'nails', price: 25 },
    { id: 'fence', price: 12 }, { id: 'lantern', price: 260 }, { id: 'rope', price: 220 }, { id: 'bomb', price: 70 },
    { special: 'backpack', name: 'Big Backpack', desc: 'Adds 12 more inventory slots.', price: 2000, icon: 'bag', avail: () => S.invSize < 36 },
  ],
};
SHOPS.tailor = {
  name: "Ingrid's Tailor", owner: 'ingrid', greet: 'Wool, leather and a good eye. Let me measure you. Arms up!',
  buys: id => ['pelt', 'fiber', 'batwing', 'voidsilk'].includes(id) || (isGear(id) && ['head', 'body', 'feet'].includes(ITEMS[id].slot)), buysText: 'pelts, fiber, wings, silk and clothes',
  stock: () => [
    { id: 'leathercap', price: 250 }, { id: 'tunic', price: 250 }, { id: 'boots', price: 200 },
    { id: 'wolfhood', price: 800 }, { id: 'wolfcoat', price: 1300 }, { id: 'batcloak', price: 1800 },
  ],
};

SHOPS.ranch = {
  name: "Marigold's Ranch", owner: 'marigold',
  greet: () => !(S.bp && S.bp.coop) ? "Looking for chickens? You'll need a coop first. I'll sell you my blueprint!" : !S.coop ? 'Got the blueprint? Build the coop on your farm, then come back for hens.' : 'Hens, nests, and a fair price. What do you need?',
  buys: id => ['egg', 'berry', 'carrot', 'melon', 'bloom', 'root', 'pumpkin', 'fiber'].includes(id) || ITEMS[id].cat === 'crop', buysText: 'eggs and crops',
  stock: () => [
    { special: 'bp_coop', name: 'Coop Blueprint', desc: 'Teaches you to build a Chicken Coop and Nests at a Workbench, from Planks, Thatch, Iron Nails and Stone.', price: 500, icon: 'scroll', avail: () => !(S.bp && S.bp.coop) },
    { special: 'chicken', name: 'Chicken', desc: 'A young hen for your farm. Needs a coop on your farm and a free nest. Lays an egg each morning.', price: 600, icon: 'chickenico', avail: () => true },
    { id: 'nest', price: 180 },
  ],
};

SHOPS.delve = {
  name: "Grimble's Delve Stall", owner: 'grimble', greet: 'Heh! A customer, this deep? Grimble buys anything. Not at good prices, mind.',
  buys: () => true, buysText: 'anything, at 60% of the usual price', sellMul: 0.6, always: true,
  stock: () => [
    { id: 'rope', price: 300 }, { id: 'bomb', price: 60 }, { id: 'dkey', price: 90 }, { id: 'salve', price: 140 }, { id: 'tonic', price: 180 }, { id: 'stew', price: 220 },
    ...(DUN.floor >= 10 ? [{ id: 'ironsword', price: 1600 }, { id: 'kite', price: 1700 }] : [{ id: 'dagger', price: 500 }, { id: 'leathercap', price: 300 }]),
    ...(DUN.floor >= 20 ? [{ id: 'darkiron', price: 140 }, { id: 'mail', price: 2600 }] : []),
  ],
};

// ---------- Tasks (given by Elder Oswin) ----------
const QUESTS = [
  { title: 'Clear the Way', desc: 'Gather 15 Wood by chopping branches, stumps or trees.', goal: 15, prog: s => s.stats.wood, reward: { gold: 150 } },
  { title: 'First Sprouts', desc: 'Harvest 5 crops from your farm.', goal: 5, prog: s => s.stats.harvest, reward: { gold: 200, items: [['seed_carrot', 10]] } },
  { title: 'Village Welcome', desc: 'Introduce yourself to Thistle, Mirabel, Bram and Halvard in town.', goal: 4, prog: s => ['thistle', 'mirabel', 'bram', 'halvard'].filter(n => s.stats.talked.includes(n)).length, reward: { gold: 150 } },
  { title: 'Shimmer Seeker', desc: 'Mine 3 Aether Shards from crystal rocks. There are some in the rocky corner of your farm, by the old mine.', goal: 3, prog: s => s.stats.shards, reward: { gold: 300 } },
  { title: 'Market Day', desc: 'Earn 2,000g from the Market Crate.', goal: 2000, prog: s => s.stats.shipped, reward: { items: [['sprinkler', 2]] } },
  { title: 'Friend of Fernhollow', desc: 'Reach 3 hearts with any villager. Talk daily and give gifts they like.', goal: 3, prog: s => Math.max(0, ...Object.values(s.friends).map(f => heartsOf(f.pts))), reward: { gold: 800 } },
  { title: 'Moonlit Harvest', desc: 'Grow and harvest a Wisp Pumpkin (plant in Autumn).', goal: 1, prog: s => s.stats.pumpkin, reward: { gold: 2500 } },
  { title: 'Into the Depths', desc: 'Reach floor 10 of Moonfall Depths, down the old mine in the north-west corner of your farm.', goal: 10, prog: s => s.dungeonMax || 0, reward: { gold: 3000, items: [['rope', 3]] } },
];
const heartsOf = pts => Math.min(5, Math.floor(pts / 50));
