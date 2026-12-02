// ============================================================================
//  YOUR CUSTOM SPRITES
//  1. Put a PNG in this folder (assets/). Copy one from templates/
//     to get the right size, or draw your own at the same size.
//  2. Add a line below:  'sprite name': 'your-file.png',
//  3. Reload the game. Anything you don't list keeps its built-in art.
//  The full list of sprite names and sizes is in assets/README.md.
// ============================================================================
const SPRITE_FILES = {
  // 'item.hoe': 'hoe.png',              // 16x16 hotbar / inventory icon
  // 'obj.rock': 'rock.png',             // 16x16 world object
  // 'tile.grass': 'grass.png',          // 16x16, or a strip of up to 8 variants (up to 128x16)
  // 'tile.grass.winter': 'snow.png',    // ...or one strip per season (.spring .summer .autumn .winter)
  // 'tile.pathEdges': 'path-edges.png', // 128x32: soft edges for paths (also forestEdges, sandEdges, tilledEdges)
  // 'tile.pathEdges.winter': 'snowy-path-edges.png', // ...or one sheet per season (.spring .summer .autumn .winter)
  // 'tree.oak': 'oak.png',              // any size; the bottom-middle sits on the tree's tile
  // 'building.farmhouse': 'house.png',  // 144x192 (two stories on a 9x6-tile footprint)
  // 'char.player': 'player.png',        // 64x112 sheet: 4 walk frames x 4 rows (down, up, left, right)
  // 'crop.carrot': 'carrot.png',        // 80x20 sheet: 5 growth stages
  // 'enemy.slime': 'slime.png',         // 32x16 sheet: 2 animation frames
  'obj.crystal': 'obj.rainbowcrystal.png',   // crystal rocks in the forests and the Depths
  'obj.glow': 'obj.glowcap.png',             // glowcaps growing in the woods
  'obj.cap': 'obj.fairycap.png',             // fairy caps growing in the woods
  'obj.bush.spring': 'obj.bush.png',         // bushes in spring and summer
  'obj.bush.summer': 'obj.bush.png',
  'obj.bush.autumn': 'obj.bush.autumn.png',  // bushes in autumn (winter keeps the built-in snowy one)
  'obj.rock': 'obj.rock.png',                // rocks: three shapes, mixed across the map
  'obj.rock2': 'obj.rock2.png',
  'obj.rock3': 'obj.rock3.png',
  'obj.boulder': 'obj.boulder.png',          // boulders
  'obj.twig': 'obj.twig.png',                // fallen twigs: three shapes, mixed across the map
  'obj.twig2': 'obj.twig2.png',
  'obj.twig3': 'obj.twig3.png',
  'critter.bird1': 'critter.bird.png',       // the brown birds
  'critter.bird2': 'critter.bird2.png',      // the blue birds
  'critter.bird3': 'critter.bird3.png',      // the red birds
  'critter.bird4': 'critter.bird4.png',      // the black birds
  'critter.frog': 'critter.frog.png',        // frogs (and you, if Nettle turns you into one)
  'tile.grass.spring': 'tile.grass.spring.png', // spring grass: three smooth tiles, then four flower tiles
  'tile.pathEdges.spring': 'tile.pathEdges.spring.png', // spring paths: soft dirt edges with a rim of the spring grass
  'obj.weed.spring': 'obj.weed.spring.png',  // spring grass tufts, in the spring grass colours
  'tree.oak.spring': 'tree.oak.spring.png',  // spring oaks (one shape for now; tree.oak2.spring / tree.oak3.spring add more)
};

// ============================================================================
//  HOW OFTEN EACH TILE VARIANT APPEARS (optional)
//  A tile strip can hold up to 8 variants (16px each, so up to 128x16).
//  Without a line here, variants are used evenly, except that with 4 or more
//  the LAST one is a rare accent (about 6% of tiles).
//  To choose yourself, list one number per variant: bigger = more common.
//  Example: three plain grasses, one with clover, and a rare flower patch:
//    'tile.grass': [10, 10, 10, 3, 1],
//  Works for tile.grass, tile.forest, tile.path, tile.sand, tile.rocky, tile.plateau,
//  and for a season's own strip (tile.grass.spring).
// ============================================================================
const TILE_WEIGHTS = {
  // 'tile.grass': [10, 10, 10, 3, 1],
  'tile.grass.spring': [10, 10, 10, 0.5, 0.5, 0.5, 0.5], // flowers on about 6% of the grass, facing every way
};
