// All game content: houses, creatures, spells, relics, buildings, terrain, scenarios.
export const RES = ['coin', 'timber', 'stone', 'wax', 'salt', 'amber', 'glass'];
export const RES_NAME = { coin: 'Coin', timber: 'Timber', stone: 'Stone', wax: 'Wax', salt: 'Salt', amber: 'Amber', glass: 'Glass' };
export const RARE = ['wax', 'salt', 'amber', 'glass'];
export const MINE_NAME = { coin: 'Toll Mint', timber: 'Sawpit', stone: 'Quarry', wax: 'Great Hive', salt: 'Brine Pans', amber: 'Amber Dig', glass: 'Glass Kiln' };
export const MINE_YIELD = { coin: 1000, timber: 2, stone: 2, wax: 1, salt: 1, amber: 1, glass: 1 };

export const TERRAIN = [
  { id: 'water', name: 'Open Water', cost: 100 },
  { id: 'meadow', name: 'Lamp Meadow', cost: 100 },
  { id: 'heath', name: 'Rose Heath', cost: 125 },
  { id: 'dune', name: 'Salt Flat', cost: 150 },
  { id: 'fen', name: 'Sunken Fen', cost: 175 },
  { id: 'ash', name: 'Ashfall', cost: 150 },
  { id: 'crag', name: 'Crag', cost: 125 },
];
export const ROAD_COST = 70;

export const PLAYER_COLORS = [
  { name: 'Marigold', hex: 0xf2a922, css: '#f2a922' },
  { name: 'Verdigris', hex: 0x2fb8a0, css: '#2fb8a0' },
  { name: 'Foxglove', hex: 0xd9529b, css: '#d9529b' },
  { name: 'Chalk', hex: 0xe9e4f2, css: '#e9e4f2' },
];

export const FACTIONS = {
  hearth: {
    name: 'The Hearthguard', short: 'Hearthguard', terrain: 1, rare: 'wax', hero: 'Kindler', lead: { might: 1, guard: 2, craft: 1, lore: 1 },
    grow: { might: 35, guard: 35, craft: 15, lore: 15 }, knacks: ['bulwark', 'tallying', 'wayfaring'],
    trait: 'Hearth-song: armies led by a Kindler have +1 Heart.',
    lore: 'Bakers, bell-founders and chimney keepers who banked the last ovens when the sun went out, and have not let one go cold since.',
    towns: ['Emberwick', 'Ninechimneys', 'Kettlebridge', 'Loafstead', 'Bellhearth'],
    heroes: ['Odda Tallow', 'Bram Ashpocket', 'Hesper Crumb', 'Joss Bellwright', 'Marrow Pike', 'Tansy Grate'],
  },
  tide: {
    name: 'The Tidewrack', short: 'Tidewrack', terrain: 4, rare: 'salt', hero: 'Wrecker', lead: { might: 3, guard: 1, craft: 1, lore: 0 },
    grow: { might: 50, guard: 28, craft: 12, lore: 10 }, knacks: ['brawling', 'siegecraft', 'wayfaring'],
    trait: 'Salvage: a Wrecker strips coin from every beaten army.',
    lore: 'The sea came inland looking for the light. These are the people, and other things, who came in with it.',
    towns: ['Low Marrow', 'Gulletwharf', 'Eelmarket', 'Drownbell', 'Saltgallows'],
    heroes: ['Corrin Bilge', 'Mother Sprat', 'Udo Keelhand', 'Wen of the Weir', 'Dredge Halloran', 'Pell Barnacle'],
  },
  bramble: {
    name: 'The Bramblekin', short: 'Bramblekin', terrain: 2, rare: 'amber', hero: 'Hedgewife', lead: { might: 1, guard: 1, craft: 2, lore: 1 },
    grow: { might: 25, guard: 20, craft: 30, lore: 25 }, knacks: ['trailcraft', 'kindling', 'bowcraft'],
    trait: 'Rootwise: a Hedgewife pays no extra movement for rough ground.',
    lore: 'Without a sun the hedges learned to walk. They are looking for somewhere warm to put down roots, and are not particular about who lives there.',
    towns: ['Tanglemere', 'Hipshaw', 'Old Orchard', 'Quickset', 'Mothholt'],
    heroes: ['Iva Sloe', 'Grandmother Teasel', 'Fen Dogrose', 'Hob Medlar', 'Linnet Haw', 'Bryony Vetch'],
  },
  orrery: {
    name: 'The Orrery', short: 'Orrery', terrain: 3, rare: 'glass', hero: 'Reckoner', lead: { might: 0, guard: 1, craft: 2, lore: 2 },
    grow: { might: 12, guard: 18, craft: 35, lore: 35 }, knacks: ['oilkeeping', 'farsight', 'kindling'],
    trait: 'Fine tolerances: a Reckoner’s lamp shows 2 tiles further, and holds a quarter more oil.',
    lore: 'Astronomers with nothing left to observe. They have decided to build a new sun, and need everybody else’s materials.',
    towns: ['Meridian Low', 'Tickhallow', 'Glasspoint', 'Azimuth', 'Eleventh Hour'],
    heroes: ['Doctor Quill', 'Ansel Verge', 'Lady Parallax', 'Tobiah Gnomon', 'Sister Zenith', 'Mirrin Fusee'],
  },
};
export const FKEYS = Object.keys(FACTIONS);

const U = (id, f, tier, name, atk, def, lo, hi, hp, spd, grow, cost, x = {}) => ({ id, f, tier, name, atk, def, lo, hi, hp, spd, grow, cost, shots: x.shots || 0, rare: x.rare || 0, ab: x.ab || [], text: x.text || '', plural: x.pl || name + 's' });
export const UNITS = Object.fromEntries([
  U('wicklad', 'hearth', 1, 'Wicklad', 3, 4, 1, 3, 7, 4, 14, 42, { text: 'A child with a pole-lamp and no sense of proportion.' }),
  U('coalslinger', 'hearth', 2, 'Coalslinger', 6, 4, 2, 3, 10, 4, 9, 140, { shots: 12, ab: ['shoot'], text: 'Slings live coals from the grate.' }),
  U('bellram', 'hearth', 3, 'Bellram', 7, 7, 3, 5, 23, 6, 6, 235, { ab: ['charge'], text: 'You hear it coming. That is rarely enough.' }),
  U('kettle', 'hearth', 4, 'Kettle Knight', 9, 11, 4, 7, 38, 5, 4, 390, { ab: ['endless'], text: 'Riveted shut at the start of the campaign.' }),
  U('stork', 'hearth', 5, 'Chimney Stork', 11, 10, 7, 11, 49, 8, 3, 690, { ab: ['fly'], text: 'Nests on hot brick; delivers trouble.' }),
  U('colossus', 'hearth', 6, 'Hearth Colossus', 13, 13, 16, 26, 132, 5, 1, 1700, { rare: 1, ab: ['breath', 'burn'], pl: 'Hearth Colossi', text: 'A village oven that got up.' }),

  U('mudlark', 'tide', 1, 'Mudlark', 4, 3, 1, 3, 9, 4, 13, 45, { text: 'Half scavenger, half crab, entirely light-fingered.' }),
  U('reedspitter', 'tide', 2, 'Reedspitter', 5, 3, 2, 3, 12, 4, 8, 145, { shots: 10, ab: ['shoot', 'poison'], text: 'A heron-necked thing with a reed and bad intentions.' }),
  U('eel', 'tide', 3, 'Eel Dancer', 8, 5, 3, 5, 19, 7, 6, 230, { ab: ['noret'], text: 'Gone before you finish flinching.' }),
  U('shellback', 'tide', 4, 'Shellback', 9, 13, 4, 7, 45, 4, 4, 380, { ab: ['shell'], text: 'Carries its own harbour wall.' }),
  U('bogwing', 'tide', 5, 'Bogwing', 11, 9, 6, 9, 47, 8, 3, 650, { ab: ['fly', 'drain'], text: 'A ray that has given up on the sea.' }),
  U('undertow', 'tide', 6, 'Undertow', 16, 11, 15, 25, 146, 6, 1, 1700, { rare: 1, ab: ['sweep'], text: 'A wave with a grudge and barnacles.' }),

  U('burrling', 'bramble', 1, 'Burrling', 3, 2, 1, 2, 5, 5, 16, 32, { ab: ['prickle'], text: 'It is only trying to hug you.' }),
  U('thornthrower', 'bramble', 2, 'Thornthrower', 5, 3, 2, 3, 10, 5, 8, 165, { shots: 14, ab: ['shoot'], text: 'A rosebush of strong opinions.' }),
  U('hare', 'bramble', 3, 'Antler Hare', 7, 4, 2, 4, 16, 7, 6, 230, { ab: ['twice'], text: 'Strikes twice, and is very smug about it.' }),
  U('moth', 'bramble', 4, 'Moth Matron', 8, 7, 4, 6, 29, 7, 4, 380, { ab: ['fly', 'dazzle'], text: 'Drawn to lamps. Puts them out.' }),
  U('rootbear', 'bramble', 5, 'Rootbear', 12, 10, 6, 10, 62, 5, 3, 650, { ab: ['regen'], text: 'Hibernates in the ground, as the ground.' }),
  U('orchard', 'bramble', 6, 'Walking Orchard', 14, 15, 14, 21, 180, 4, 1, 1750, { rare: 1, ab: ['snare'], text: 'Six trees sharing one bad mood.' }),

  U('cogmouse', 'orrery', 1, 'Cogmouse', 3, 3, 1, 3, 7, 6, 12, 48, { pl: 'Cogmice', text: 'Wind it, point it, do not lose it.' }),
  U('glassblower', 'orrery', 2, 'Glassblower', 5, 3, 2, 3, 11, 4, 8, 160, { shots: 12, ab: ['shoot', 'pierce'], text: 'Its shards carry on through to whoever is behind.' }),
  U('pendulum', 'orrery', 3, 'Pendulum', 7, 7, 3, 5, 26, 5, 5, 255, { ab: ['sweep'], text: 'Keeps excellent time through a crowd.' }),
  U('mirror', 'orrery', 4, 'Mirror Duelist', 10, 7, 4, 7, 30, 6, 4, 400, { ab: ['noret', 'ward'], text: 'You see yourself lose.' }),
  U('heron', 'orrery', 5, 'Brass Heron', 12, 9, 6, 10, 50, 8, 3, 680, { ab: ['fly'], text: 'Patient, precise, polished daily.' }),
  U('astrolabe', 'orrery', 6, 'Grand Astrolabe', 16, 14, 18, 28, 174, 7, 1, 2100, { rare: 1, ab: ['fly', 'ward'], text: 'A working model of a sky that left.' }),

  U('gloamling', null, 1, 'Gloamling', 3, 1, 1, 3, 7, 6, 14, 45, { ab: ['fly'], text: 'What gathers where lamps are not.' }),
  U('fox', null, 3, 'Highway Fox', 7, 5, 2, 5, 16, 6, 7, 190, { ab: [], pl: 'Highway Foxes', text: 'Your purse, or your purse and your hat.' }),
  U('cairn', null, 5, 'Cairnback', 10, 14, 6, 9, 60, 3, 3, 560, { ab: ['shell'], text: 'Travellers add a stone. It remembers each one.' }),
  U('hush', null, 6, 'Hush', 15, 13, 16, 27, 165, 6, 1, 1900, { ab: ['fly', 'dread'], pl: 'Hushes', text: 'No one has described it. They go quiet.' }),
].map((u) => [u.id, u]));
export const ABILITY = {
  shoot: 'Shoots from range; fights at half strength up close', fly: 'Flies over obstacles and walls', charge: 'Charge: +7% damage per hex run before striking',
  endless: 'Strikes back at every attacker', breath: 'Fire also strikes the hex behind the target', burn: 'Sets targets alight for 2 rounds', poison: 'Poisoned shots sap attack for 2 rounds',
  noret: 'Enemies cannot strike back', shell: 'Takes half damage from shots', drain: 'Heals from the damage it deals', sweep: 'Strikes every adjacent enemy', prickle: 'Attackers take a fifth of the damage back',
  twice: 'Strikes twice', dazzle: '1 in 4 chance to dazzle its target', regen: 'Heals its wounded front creature each round', snare: 'Roots its target in place for a round', pierce: 'Shots pass through to the hex behind',
  ward: 'Half damage from spells', dread: 'Enemies have −1 Heart',
};
export const unitPower = (u) => {
  const off = ((u.lo + u.hi) / 2) * (1 + u.atk * 0.07), dur = u.hp * (1 + u.def * 0.06);
  let k = 1 + u.spd * 0.035;
  if (u.shots) k *= 1.3; if (u.ab.includes('fly')) k *= 1.12;
  for (const a of ['noret', 'sweep', 'twice', 'breath', 'drain', 'endless']) if (u.ab.includes(a)) k *= 1.12;
  return Math.sqrt(off * dur) * k * 2.2;
};
for (const u of Object.values(UNITS)) u.pow = unitPower(u);
export const FUNITS = Object.fromEntries(FKEYS.map((f) => [f, Object.values(UNITS).filter((u) => u.f === f)]));

// kind: dmg | area | buff | foe | heal | raise | all | world
export const SPELLS = Object.fromEntries([
  ['sparkdart', 'Spark Dart', 1, 3, 'dmg', { base: 12, per: 9 }, 'A dart of lamp-fire strikes one enemy troop.'],
  ['quicken', 'Quicken', 1, 3, 'buff', { st: 'quick' }, 'One friendly troop moves 3 hexes further and acts sooner.'],
  ['mire', 'Mire', 1, 3, 'foe', { st: 'mire' }, 'One enemy troop is slowed to half speed.'],
  ['trueflame', 'True Flame', 1, 3, 'buff', { st: 'true' }, 'One friendly troop always deals its best damage.'],
  ['shellskin', 'Shellskin', 1, 3, 'buff', { st: 'shellskin' }, 'One friendly troop gains 5 defence.'],
  ['dim', 'Dim', 1, 3, 'foe', { st: 'dim' }, 'One enemy troop always deals its worst damage.'],
  ['farlantern', 'Far Lantern', 1, 4, 'world', {}, 'Light a great circle of the map around the hero.'],
  ['mend', 'Mend', 2, 5, 'heal', { base: 15, per: 12 }, 'Heal a friendly troop and lift every curse from it.'],
  ['scatterglass', 'Scatterglass', 2, 7, 'area', { base: 12, per: 8, r: 1 }, 'Bursting glass strikes a hex and the six around it, friend or foe.'],
  ['blindfold', 'Dusk Blindfold', 2, 7, 'foe', { st: 'blind' }, 'An enemy troop cannot act until it is struck or 2 rounds pass.'],
  ['roots', 'Grasping Roots', 2, 6, 'foe', { st: 'root', base: 8, per: 6 }, 'Hurts an enemy troop and holds it fast for 2 rounds.'],
  ['secondwind', 'Second Wind', 2, 8, 'world', {}, 'The hero regains 500 movement. Once each day.'],
  ['ferry', 'Whistle for a Ferry', 2, 6, 'world', {}, 'An empty boat slides ashore beside the hero.'],
  ['forklight', 'Forked Light', 3, 10, 'chain', { base: 25, per: 16 }, 'Lightning leaps between up to four enemies, halving each time.'],
  ['stillness', 'Stillness', 3, 7, 'buff', { st: 'still' }, 'One friendly troop takes a quarter damage from shots.'],
  ['rekindle', 'Rekindle', 3, 12, 'raise', { base: 40, per: 28 }, 'Fallen creatures of a friendly troop stand up again.'],
  ['fury', 'Kitchen Fury', 3, 8, 'buff', { st: 'fury' }, 'One friendly troop gains 6 attack.'],
  ['homeward', 'Homeward', 3, 12, 'world', {}, 'The hero returns to the nearest friendly town that is empty.'],
  ['fallingstar', 'Falling Star', 4, 18, 'area', { base: 50, per: 26, r: 1 }, 'One of the old stars lands on a hex and the six around it.'],
  ['longnight', 'Long Night', 4, 16, 'all', { base: 25, per: 13 }, 'Cold dark washes over every troop of the enemy.'],
  ['wickway', 'Wickway', 4, 16, 'world', {}, 'Step through the dark to any explored open ground within 9 tiles.'],
].map(([id, name, lv, oil, kind, p, text]) => [id, { id, name, lv, oil, kind, ...p, text }]));
export const STATUS = { quick: 'Quickened', mire: 'Mired', true: 'True Flame', shellskin: 'Shellskin', dim: 'Dimmed', blind: 'Blindfolded', root: 'Rooted', still: 'Stillness', fury: 'Furious', burn: 'Burning', poison: 'Poisoned' };

export const KNACKS = {
  wayfaring: ['Wayfaring', ['+12% movement', '+25% movement']],
  trailcraft: ['Trailcraft', ['Rough ground costs half as much extra', 'Rough ground costs nothing extra']],
  bowcraft: ['Bowcraft', ['+15% damage from shots', '+30% damage from shots']],
  brawling: ['Brawling', ['+10% damage hand to hand', '+20% damage hand to hand']],
  bulwark: ['Bulwark', ['−8% damage taken', '−15% damage taken']],
  oilkeeping: ['Oilkeeping', ['+30% oil, 3 more oil each day', '+60% oil, 6 more oil each day']],
  tallying: ['Tallying', ['+150 coin each day', '+350 coin each day']],
  farsight: ['Farsight', ['Lamp shows 1 tile further', 'Lamp shows 3 tiles further']],
  storying: ['Storying', ['+15% experience', '+30% experience']],
  siegecraft: ['Siegecraft', ['The siege engine hits harder', 'The siege engine fires twice']],
  sweettalk: ['Sweet-talk', ['Wanderers join more often', 'Wanderers join often, and for half price']],
  kindling: ['Kindling', ['Spells act as if Craft were 2 higher', 'Spells act as if Craft were 4 higher']],
};

export const RELICS = Object.fromEntries([
  ['thimble', 'Dented Thimble', 1, { guard: 1 }, 'Stopped a needle once, and a spear twice.'],
  ['poker', 'Fireside Poker', 1, { might: 1 }, 'Still warm at the business end.'],
  ['snuffer', 'Silver Snuffer', 1, { craft: 1 }, 'It knows how each flame wants to end.'],
  ['almanac', 'Last Year’s Almanac', 1, { lore: 1 }, 'Every sunrise in it is wrong.'],
  ['boots', 'Postman’s Boots', 1, { move: 200 }, 'They have a round to finish.'],
  ['whistle', 'Tin Whistle', 1, { heart: 1 }, 'Three notes work. They are the right three.'],
  ['hareleg', 'Hare’s Own Foot', 1, { luck: 1 }, 'Lent, not given. The hare wants it back.'],
  ['spectacles', 'Smoked Spectacles', 1, { sight: 2 }, 'Made for looking at a sun.'],
  ['purse', 'Purse with a Hole', 1, { coin: 250 }, 'Somehow it leaks inward.'],
  ['ladle', 'Quartermaster’s Ladle', 2, { heart: 1, guard: 1 }, 'Second helpings, by force.'],
  ['shears', 'Hedge Shears', 2, { might: 2 }, 'The Bramblekin will not say its name.'],
  ['dustbin', 'Dustbin-Lid Shield', 2, { guard: 2 }, 'The arms are a cat, rampant.'],
  ['tuningfork', 'Tuning Fork of Hours', 2, { craft: 2 }, 'Rings a little before it is struck.'],
  ['inkwell', 'Bottomless Inkwell', 2, { lore: 2 }, 'Do not put a finger in.'],
  ['compass', 'Homesick Compass', 2, { move: 300, sight: 1 }, 'Points to wherever you were happiest.'],
  ['oilcan', 'Gooseneck Oilcan', 2, { oil: 5 }, 'Five more oil each day, and never a drip.'],
  ['toll', 'Tollkeeper’s Bell', 2, { coin: 500 }, 'Strangers pay when they hear it.'],
  ['loadeddice', 'Honest Dice', 2, { luck: 2 }, 'Nobody believes they are not loaded.'],
  ['ferryman', 'Ferryman’s Oar', 2, { sail: 500 }, 'Half as much again over water.'],
  ['wickcrown', 'Crown of Wicks', 3, { craft: 3, lore: 2 }, 'Burns down very slowly toward the brow.'],
  ['ovendoor', 'The Oven Door', 3, { guard: 4 }, 'The first oven’s. Nothing has ever got past it.'],
  ['longspoon', 'The Long Spoon', 3, { might: 4 }, 'For supping with whoever is out there.'],
  ['noonstone', 'Noonstone', 3, { might: 2, guard: 2, craft: 2, lore: 2 }, 'It was midday when it was sealed in.'],
  ['sunshard', 'The Sun’s Own Splinter', 4, { might: 4, guard: 4, craft: 4, lore: 4, sight: 3 }, 'It is still very, very hot.'],
].map(([id, name, rank, fx, text]) => [id, { id, name, rank, fx, text }]));

export const DWELL = {
  hearth: ['Lamp School', 'Coal Cellar', 'Bell Paddock', 'Tinsmithy', 'Chimney Row', 'The Mother Oven'],
  tide: ['Mudflat Market', 'Reed Stilts', 'Eel Baths', 'Dry Dock', 'Net Lofts', 'The Sluice'],
  bramble: ['Burr Heap', 'Rose Range', 'Hare Warren', 'Lantern Willow', 'Bear Barrow', 'The Oldest Tree'],
  orrery: ['Winding Room', 'Glasshouse', 'Swing Hall', 'Hall of Mirrors', 'Brass Aviary', 'The Great Dome'],
};
const DC = [[400, 0, 0], [900, 4, 2], [1500, 4, 6], [2500, 8, 8], [5000, 10, 10], [10000, 15, 15]];
export function buildingsFor(f) {
  const rare = FACTIONS[f].rare, b = {};
  const add = (id, name, cost, need, text) => (b[id] = { id, name, cost, need, text });
  add('hall', 'Hall', {}, [], 'Brings in 500 coin each day.');
  add('hall2', 'Great Hall', { coin: 3000, timber: 6, stone: 6 }, ['hall', 'exchange'], 'Raises the town’s income to 1,000 coin each day.');
  add('walls', 'Town Walls', { coin: 4000, timber: 8, stone: 16 }, ['hall'], 'Walls, a gate and a watch-lamp that shoots. Raises weekly growth by a quarter.');
  add('taproom', 'Taproom', { coin: 500, timber: 5 }, ['hall'], 'Hire heroes here. Defenders gain +1 Heart.');
  add('exchange', 'Exchange', { coin: 600, timber: 4 }, ['hall'], 'Trade one good for another. Each Exchange you own improves the rate.');
  add('cistern', 'Oil Cistern', { coin: 1500, stone: 5 }, ['hall'], 'Two more of every creature appear here each week for the first three dwellings, and heroes refill their oil in full.');
  add('spyglass', 'Spyglass Tower', { coin: 800, stone: 5 }, ['hall'], 'Lights a wide circle of the map and shows how your rivals fare.');
  add('dock', 'Slipway', { coin: 1500, timber: 12 }, ['hall'], 'Launch boats for 800 coin and 8 timber.');
  add('lamp1', 'Lampworks', { coin: 1500, timber: 4, stone: 4 }, ['hall'], 'Teaches first-circle spells to visiting heroes.');
  add('lamp2', 'Lampworks, second circle', { coin: 1200, timber: 4, stone: 4, [rare]: 3 }, ['lamp1'], 'Teaches second-circle spells.');
  add('lamp3', 'Lampworks, third circle', { coin: 1500, timber: 5, stone: 5, wax: 2, salt: 2, amber: 2, glass: 2 }, ['lamp2'], 'Teaches third-circle spells.');
  add('lamp4', 'Lampworks, fourth circle', { coin: 2500, timber: 6, stone: 6, wax: 4, salt: 4, amber: 4, glass: 4 }, ['lamp3'], 'Teaches fourth-circle spells.');
  const needs = [['hall'], ['d1'], ['d1'], ['d2', 'd3'], ['d4', 'walls'], ['d5', 'lamp1']];
  DC.forEach(([c, t, s], i) => {
    const cost = { coin: c }; if (t) cost.timber = t; if (s) cost.stone = s;
    if (i === 3) cost[rare] = 4; if (i === 4) cost[rare] = 8; if (i === 5) cost[rare] = 16;
    const u = FUNITS[f][i];
    add('d' + (i + 1), DWELL[f][i], cost, needs[i], `Home of the ${u.plural}: ${u.grow} each week.`);
  });
  return b;
}
export const BUILDINGS = Object.fromEntries(FKEYS.map((f) => [f, buildingsFor(f)]));

export const WEEKS = [
  { id: 'plain', w: 30, name: 'the Trimmed Wick', text: 'An ordinary week, by lamplight.' },
  { id: 'unit', w: 34, name: '', text: '' },
  { id: 'dark', w: 9, name: 'the Low Flame', text: 'Every hero’s lamp shows 2 tiles less this week.' },
  { id: 'bright', w: 9, name: 'the Clear Night', text: 'Every hero’s lamp shows 2 tiles further this week.' },
  { id: 'market', w: 9, name: 'the Long Market', text: 'Towns bring in half as much coin again this week.' },
  { id: 'road', w: 9, name: 'the Dry Road', text: 'Heroes have 15% more movement this week.' },
];

export const DIFFICULTY = [
  { name: 'Lamplit', text: 'A generous start and cautious rivals.', start: { coin: 10000, timber: 25, stone: 25, rare: 12 }, ai: { coin: 5000, timber: 10, stone: 10, rare: 4 }, guard: 0.75, bonus: 0.8 },
  { name: 'Dusk', text: 'An even contest.', start: { coin: 7500, timber: 20, stone: 20, rare: 7 }, ai: { coin: 7500, timber: 20, stone: 20, rare: 7 }, guard: 1, bonus: 1 },
  { name: 'Dark', text: 'You start lean. They do not.', start: { coin: 5000, timber: 10, stone: 10, rare: 3 }, ai: { coin: 10000, timber: 25, stone: 25, rare: 12 }, guard: 1.2, bonus: 1.25 },
  { name: 'Pitch', text: 'You start with nothing but a lamp.', start: { coin: 2500, timber: 4, stone: 4, rare: 0 }, ai: { coin: 12500, timber: 35, stone: 35, rare: 20 }, guard: 1.35, bonus: 1.6 },
];
export const SIZES = { small: 40, medium: 56, large: 76 };
export const GOALS = {
  conquest: 'Defeat every rival house.',
  beacons: 'Hold every beacon at once, or defeat every rival house.',
  hoard: 'Gather 100,000 coin, or defeat every rival house.',
  splinter: 'Find the Sun’s Own Splinter, or defeat every rival house.',
};
export const SCENARIOS = [
  { id: 'twolamps', name: 'Two Lamps', size: 'small', seed: 4117, players: 2, neutral: 1, goal: 'conquest', sea: 0.2, text: 'Two towns, one road, and not enough light for both. A good first map.' },
  { id: 'fordingplace', name: 'The Fording Place', size: 'small', seed: 902, players: 3, neutral: 1, goal: 'conquest', sea: 0.5, text: 'Three houses meet where the water is shallow and the tempers are not.' },
  { id: 'threebeacons', name: 'The Watch-Fires', size: 'medium', seed: 77231, players: 3, neutral: 2, goal: 'beacons', sea: 0.35, text: 'The old signal line still stands. Whoever lights all of it is seen by everyone at once.' },
  { id: 'misers', name: 'A Miser’s Winter', size: 'medium', seed: 5150, players: 4, neutral: 1, goal: 'hoard', sea: 0.3, text: 'Coin buys oil, and oil buys morning. First to the hundred thousand wins.' },
  { id: 'splinterfall', name: 'Splinterfall', size: 'medium', seed: 31338, players: 4, neutral: 2, goal: 'splinter', sea: 0.45, text: 'A piece of the sun came down somewhere in the middle. It is not unguarded.' },
  { id: 'longdark', name: 'The Long Dark', size: 'large', seed: 616, players: 4, neutral: 4, goal: 'conquest', sea: 0.45, text: 'The whole of the Gloamreach, four houses, and as many weeks as it takes.' },
];
export const CAMPAIGN = [
  { name: 'A Light in the Window', size: 'small', seed: 1201, players: 2, neutral: 1, goal: 'conquest', sea: 0.15, diff: 0, text: 'It is the four-hundredth night. Your scouts have seen another lit window across the valley, and whoever is behind it has seen yours. Neither of you has oil enough to be neighbours.' },
  { name: 'The Oil Road', size: 'small', seed: 8842, players: 2, neutral: 2, goal: 'hoard', sea: 0.3, diff: 1, text: 'The valley is yours, and it is cold. South along the old toll road the merchants still trade, for those who can pay. Fill the vaults before your rival does.' },
  { name: 'The Signal Line', size: 'medium', seed: 24601, players: 3, neutral: 2, goal: 'beacons', sea: 0.35, diff: 1, text: 'The beacons were built to pass word of sunrise from coast to coast. Light every one and the whole reach will know that somebody is still awake.' },
  { name: 'What Fell', size: 'medium', seed: 7070, players: 4, neutral: 2, goal: 'splinter', sea: 0.4, diff: 2, text: 'Something answered the beacons. It came down burning, a splinter no longer than your arm, and every house saw where. Three armies are already walking.' },
  { name: 'The Last Kindling', size: 'large', seed: 40000, players: 4, neutral: 3, goal: 'conquest', sea: 0.4, diff: 2, text: 'You have the splinter. It will light one fire large enough to be called morning, and it must be lit where all four roads meet. The other houses would each prefer that it were theirs.' },
];
export const EPILOGUE = 'They stacked the kindling as high as a mill, and you put the splinter to it with your own hand. It caught slowly, then all at once. In the towns people came out and stood in the road, and did not at first know what to do with their shadows.';
