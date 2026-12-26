// Original (copyrighted) names and flavor text for The Farming Game.
// Same keys/shape as names.ts so it can be swapped in. Edit names.ts for the
// copyright-free version used by the live app.
//
// - Keep the keys (the part before each colon); change only the text.
// - Amounts mentioned in the text are descriptions. The real amounts are set in engine/data.ts.
// - Text inside backticks can reuse the place names below, as in `Go to ${PLANTING_DAY}`.

export const TITLE = 'The Farming Game'
export const TAGLINE = 'A game invented on the seat of a tractor.'
/** Where the game is hosted. Link previews need the full address of their picture, public/share.jpg. */
export const ADDRESS = 'https://www.nowinnersonlylosers.com'

// The four landmark spaces. Changing one here updates it everywhere.
export const YEARS_END = 'Christmas Vacation'
export const PLANTING_DAY = 'Spring Planting'
export const PICNIC = 'Independence Day Bash'
export const SUPPER = 'Harvest Moon'

export const HOUSE_RULES = {
  title: 'House rules',
  yearInterest: 'Pay interest on your debt every new year',
  propertyFee: 'Property loans cost the same as cash loans',
}

export const TERMS = {
  /** Used for players who leave their name blank: "Farmer 1", "Farmer 2"... */
  defaultPlayer: 'Farmer',
  bank: 'the bank',
  taxOffice: 'the IRS',
  landOffice: 'the bank',
  luck: "Farmer's Fate",
  option: 'Option to Buy',
  options: 'Option to Buy',
}


/** What each harvest is called in the log, notes and harvest chart. */
export const CROPS = {
  hay: 'hay',
  cherries: 'cherries',
  wheat: 'wheat',
  livestock: 'livestock',
  apples: 'apples',
  corn: 'corn',
}

/** Things you can own, buy, trade and auction. */
export const PROPERTY = {
  hay: { name: 'Hay', detail: '10 acres at $2,000 an acre' },
  grain: { name: 'Grain', detail: '10 acres at $2,000 an acre' },
  fruit: { name: 'Fruit', detail: '5 acres at $5,000 an acre' },
  cows: { name: 'Livestock', detail: '10 cows at $500 each' },
  tractor: { name: 'Tractor', detail: '' },
  harvester: { name: 'Harvester', detail: '' },
  juniper: { name: 'Ahtanum Ridge', detail: '$10,000 lease plus 20 cows' },
  coyote: { name: 'Rattlesnake Ridge', detail: '$15,000 lease plus 30 cows' },
  highmeadow: { name: 'Cascade Ridge', detail: '$20,000 lease plus 40 cows' },
  longbutte: { name: 'Toppenish Ridge', detail: '$25,000 lease plus 50 cows' },
}

/** The colored harvest strips, in board order. */
export const SEASONS = {
  hay1: '1st hay cutting',
  cherries: 'Cherry harvest',
  hay2: '2nd hay cutting',
  wheat: 'Wheat harvest',
  hay3: '3rd hay cutting',
  livestock: 'Livestock sales',
  hay4: '4th hay cutting',
  apples: 'Apple harvest',
  corn: 'Corn harvest',
}

/**
 * The 49 weeks. `name` is the full title, `short` and `tag` are printed on the board,
 * and `text` is the story shown when you land.
 */
export const WEEKS = {
  yearsEnd: { name: YEARS_END, short: YEARS_END, text: "COLLECT $1000 Christmas bonus. COLLECT year's wage of $5000 as you pass." },
  jan1: { name: 'January, week 1', short: 'January', text: 'PAY 10% interest on Bank Notes on hand.' },
  jan2: { name: 'January, week 2', short: 'January', text: 'Hibernate. Draw Option to Buy.' },
  jan3: { name: 'January, week 3', short: 'January', text: 'Bitter cold spell. PAY $500 if you own cows.' },
  jan4: { name: 'January, week 4', short: 'January', text: 'Beautiful Days!! Double all your hay harvests this year.' },
  feb1: { name: 'February, week 1', short: 'February', text: "Warm snap. You're in the field 2 weeks early. COLLECT $1000." },
  feb2: { name: 'February, week 2', short: 'February', text: "Stuck in a muddy corral. Draw Farmer's Fate." },
  feb3: { name: 'February, week 3', short: 'February', text: `Ground thaws. Start plowing early. Go directly to ${PLANTING_DAY}.` },
  feb4: { name: 'February, week 4', short: 'February', text: 'Rainy day. Draw Option to Buy.' },
  mar1: { name: 'March, week 1', short: 'March', text: 'Becomes obvious your wheat has winter killed. PAY $2000 to replant.' },
  mar2: { name: 'March, week 2', short: 'March', text: 'Start plowing late. PAY $500.' },
  mar3: { name: 'March, week 3', short: 'March', text: 'Hurt your back. Go back to the second week of January.' },
  mar4: { name: 'March, week 4', short: 'March', text: 'Frost forces you to heat fruit. PAY $2000 if you own fruit.' },
  apr1: { name: 'April, week 1', short: 'April', text: 'Done plowing. Take a day off. Draw Option to Buy.' },
  plantingDay: { name: PLANTING_DAY, short: PLANTING_DAY, text: 'Plant corn on time. Double corn yield this year.' },
  apr2: { name: 'April, week 2', short: 'April', text: 'More rain. Field work shut down. PAY $500.' },
  apr3: { name: 'April, week 3', short: 'April', text: 'Equipment breakdown. PAY $1000.' },
  may1: { name: 'May, week 1', short: 'May', text: 'The whole valley is green. COLLECT $500.' },
  may2: { name: 'May, week 2', short: 'May', text: 'Wind storm makes you replant corn. PAY $500.' },
  may3: { name: 'May, week 3', short: 'May', text: 'Cut your hay just right. COLLECT $1000 bonus.' },
  may4: { name: 'May, week 4', short: 'May', text: 'Memorial Day weekend. Draw Option to Buy.' },
  jun1: { name: 'June, week 1', short: 'June', text: 'Rain storm ruins unbaled hay. Cut your harvest check in half.' },
  jun2: { name: 'June, week 2', short: 'June', text: 'Good growing weather. COLLECT $500 bonus.' },
  jun3: { name: 'June, week 3', short: 'June', text: 'Rain splits your cherries. Cut your harvest check in half.' },
  jun4: { name: 'June, week 4', short: 'June', text: "Dust storm. Draw Farmer's Fate." },
  midsummer: { name: PICNIC, short: 'Independence Day', text: 'Independence Day Bash.' },
  jul1: { name: 'July, week 1', short: 'July', text: 'Good weather for your second cutting of hay. Double hay harvest check.' },
  jul2: { name: 'July, week 2', short: 'July', text: 'Hot!! Wish you were in the mountains. Draw Option to Buy.' },
  jul3: { name: 'July, week 3', short: 'July', text: `It's a cooker!! 114 degrees in the shade. Wipe your brow and go to ${SUPPER} after getting hay check.` },
  jul4: { name: 'July, week 4', short: 'July', text: '85 degrees. Wheat heads filling out beautifully. Add $50 per acre to your harvest check.' },
  aug1: { name: 'August, week 1', short: 'August', text: "You're right on time and farming like a pro. Go to the fourth week of February. COLLECT your year's wage of $5000." },
  aug2: { name: 'August, week 2', short: 'August', text: 'Storm clouds brewing. COLLECT $1000, if you have a Harvester.' },
  aug3: { name: 'August, week 3', short: 'August', text: 'Finish wheat harvest with no breakdowns. COLLECT $500.' },
  aug4: { name: 'August, week 4', short: 'August', text: 'Rain sprouts unharvested wheat. Cut price $50 per acre on harvest check.' },
  sep1: { name: 'September, week 1', short: 'September', text: 'Tractor owners: bale hay, then go to third week of November. COLLECT your $1000 there, then harvest your fruit.' },
  sep2: { name: 'September, week 2', short: 'September', text: 'Sunny skies at the County Fair. Draw Option to Buy.' },
  sep3: { name: 'September, week 3', short: 'September', text: 'Market collapses. Cut livestock check in half.' },
  lanternSupper: { name: SUPPER, short: SUPPER, text: 'Harvest Moon smiles on you. COLLECT $500.' },
  sep4: { name: 'September, week 4', short: 'September', text: 'Codling Moth damage to apples lowers fruit grade. PAY $2000 if you own fruit.' },
  oct1: { name: 'October, week 1', short: 'October', text: 'Indian Summer. COLLECT $500.' },
  oct2: { name: 'October, week 2', short: 'October', text: "Good Pheasant Hunting. Draw Farmer's Fate." },
  oct3: { name: 'October, week 3', short: 'October', text: 'Park your baler for the winter. Draw Option to Buy.' },
  oct4: { name: 'October, week 4', short: 'October', text: "Annual Deer Hunt. Draw Farmer's Fate." },
  nov1: { name: 'November, week 1', short: 'November', text: 'Irrigation season over. Draw Option to Buy.' },
  nov2: { name: 'November, week 2', short: 'November', text: 'Good weather, harvest winding up. COLLECT $500.' },
  nov3: { name: 'November, week 3', short: 'November', text: 'Good weather holding. COLLECT $1000.' },
  nov4: { name: 'November, week 4', short: 'November', text: 'Early freeze kills fruit buds. PAY $1000 if you have fruit.' },
  dec1: { name: 'December, week 1', short: 'December', text: 'Cold and dry, perfect Field Corn harvesting. COLLECT $500.' },
  dec2: { name: 'December, week 2', short: 'December', text: "First snow. Draw Farmer's Fate." },
}

/** Operating bills, one drawn with every harvest. */
export const BILLS = {
  belt: { title: 'Equipment breakdown', text: 'PAY $500.' },
  mechanic: { title: 'Equipment in the shop', text: 'The delay costs. PAY $1,000.' },
  hardware: { title: 'Parts bill due', text: 'PAY $500.' },
  diesel: { title: 'Fuel bill due', text: 'PAY $1,000.' },
  soil: { title: 'Fertilizer bill due', text: 'PAY $100 per acre.' },
  seed: { title: 'Seed bill due', text: 'PAY $3,000.' },
  interest: { title: 'Semi-annual interest due', text: 'PAY 10% on Bank Notes on hand.' },
  rentTractor: { title: 'Custom hire bill due', text: 'PAY $2,000 if you do not own a Tractor.' },
  rentHarvester: { title: 'Custom hire bill due', text: 'PAY $2,000 if you do not own a Harvester.' },
  propertyTax: { title: 'Farm real estate taxes due', text: 'PAY $1,500.' },
  insurance: { title: "Farmer's insurance due", text: 'PAY $1,500.' },
  water: { title: 'Monthly electric bill due', text: 'For irrigation pumping, PAY $500.' },
  pests: { title: 'Wire worms infect Grain acreage', text: 'PAY $100 per grain acre to fumigate.' },
  vet: { title: 'Veterinary bill due', text: 'PAY $500 if you own cows.' },
  feed: { title: 'Feed bill due', text: 'PAY $500 per cow.' },
}

/** Farmer's Fate cards. */
export const LUCK_CARDS = {
  rates: { title: 'Banks raise interest rates', text: 'PAY 10% of outstanding loan balance as additional interest.' },
  irs: { title: 'IRS garnishes your income', text: 'After finding errors on your tax return. For the rest of the year, draw OPERATING EXPENSE cards during Harvests but do not receive Harvest check.' },
  ash: { title: 'Natural Disaster - Mt. St. Helens blows', text: 'You are luckily out of the Ash Path. Your ash-free hay jumps in price. COLLECT $500 per Hay acre. Other players may have been hit and must pay $100 per acre to clean up mess.' },
  cutworms: { title: 'Cutworms eat sprouting Fruit buds', text: 'EPA bans control spray. PAY $300 per Fruit acre.' },
  estate: { title: 'Uncle Bert dies', text: 'And leaves you 10 acres of Hay, if you can raise the $10,000 cash to pay Inheritance Tax and small remaining mortgage.' },
  horses: { title: 'Fancy show horses', text: 'Rich folks from the city bought the neighboring farm and pay you a premium for your best hay to feed their fancy show horses. COLLECT $100 per Hay acre.' },
  hireTractor: { title: 'Custom hire bill due', text: 'If you have no Tractor PAY $3,000.' },
  embargo: { title: 'The President slaps on a Grain Embargo', text: "While you're waiting for the custom harvester to show up. Instant market collapse. PAY $2,500 if you don't own your own Harvester." },
  pcb: { title: 'PCB contamination', text: 'A leaking electrical motor at Feed Mill contaminates your load of feed with PCB. State Ag Inspector requires you to slaughter cows on your farm (not on leased land) with no reimbursement.' },
  calves: { title: 'Held some of your calves', text: 'And the market jumped. COLLECT $2,000 if you have cows.' },
  maggot: { title: 'The Apple Maggot Fly', text: 'Cousin of the dreaded Medfly, is found in an insect trap in your orchard. Your orchard is quarantined and you lose a lucrative export contract. PAY $500 per Fruit acre.' },
  drought: { title: 'Drought year!!', text: "Go back to the second week of January. Do not collect your $5,000 year's wages." },
  oil: { title: 'Oil and Gas lease', text: 'Oil company pays you $100 per acre for Oil and Gas lease on your farm.' },
  export: { title: 'Russian sale', text: 'Russian sale boosts wheat prices. COLLECT $2,000.' },
  weeds: { title: "Didn't get your wheat sprayed", text: "Windy spring, didn't get your wheat sprayed. Weeds cut your wheat crop in half throughout this year." },
  strike: { title: 'Truckers strike', text: 'Truckers strike delays Fruit in transport, lots of spoilage. PAY $1,000 per Fruit acre.' },
  cherryPanic: { title: 'National cherry market collapse', text: `Some TV talk show host's worries about the "dangers" of the primary bug control spray you use on your cherries causes a National cherry market collapse. Cut your cherry crop in half if you haven't already harvested this year.` },
  disaster: { title: 'Federal Crop Disaster payment', text: 'Saves your bacon. COLLECT $100 per grain acre.' },
  taxes: { title: 'Income taxes due', text: 'PAY $7,000.' },
  coop: { title: 'Marketing Co-op holds out', text: 'For higher price. Processor gives in. COLLECT $1,000.' },
  hireOut: { title: 'Custom hire out with your Harvester', text: 'COLLECT $2,000 from each player who has none.' },
  weights: { title: 'Calf weaning weights soar', text: 'Sharp management, production testing and your computer record system cause your calf weaning weights to soar. RECEIVE a 50% bonus in your Livestock Harvest check each of the next two years.' },
}
