// Every name and piece of flavor text in the game. Edit freely, then save.
//
// - Keep the keys (the part before each colon); change only the text.
// - Amounts mentioned in the text are descriptions. The real amounts are set in engine/data.ts.
// - Text inside backticks can reuse the place names below, as in `Go to ${PLANTING_DAY}`.

export const TITLE = 'No Winners, Only Losers'
export const TAGLINE = 'Finally, a digital version of a game that desperately tries to convince you not to become a farmer.'
/** Where the game is hosted. Link previews need the full address of their picture, public/share.jpg. */
export const ADDRESS = 'https://www.nowinnersonlylosers.com'

// The four landmark spaces. Changing one here updates it everywhere.
export const YEARS_END = 'Year’s End'
export const PLANTING_DAY = 'Planting Day'
export const PICNIC = 'Midsummer Picnic'
export const SUPPER = 'Lantern Supper'

export const HOUSE_RULES = {
  title: 'House rules',
  yearInterest: 'Pay interest on your debt every new year',
  propertyFee: 'Property loans cost the same as cash loans',
}

export const TERMS = {
  /** Used for players who leave their name blank: "Farmer 1", "Farmer 2"... */
  defaultPlayer: 'Farmer',
  bank: 'the bank',
  taxOffice: 'the tax office',
  landOffice: 'the land office',
  luck: 'Luck',
  option: 'Purchase option',
  options: 'Purchase options',
}

/** What each harvest is called in the log, notes and harvest chart. */
export const CROPS = {
  hay: 'hay',
  cherries: 'cherries',
  wheat: 'wheat',
  livestock: 'cattle',
  apples: 'apples',
  corn: 'corn',
}

/** Things you can own, buy, trade and auction. */
export const PROPERTY = {
  hay: { name: 'Hay', detail: '10 acres at $2,000 an acre' },
  grain: { name: 'Grain', detail: '10 acres at $2,000 an acre' },
  fruit: { name: 'Fruit', detail: '5 acres at $5,000 an acre' },
  cows: { name: 'Livestock', detail: '10 cows at $500 each' },
  tractor: { name: 'Tractor', detail: 'Used, but it runs' },
  harvester: { name: 'Harvester', detail: 'Used, but it runs' },
  juniper: { name: 'Juniper Ridge', detail: '$10,000 lease plus 20 cows' },
  coyote: { name: 'Coyote Ridge', detail: '$15,000 lease plus 30 cows' },
  highmeadow: { name: 'High Meadow', detail: '$20,000 lease plus 40 cows' },
  longbutte: { name: 'Long Butte', detail: '$25,000 lease plus 50 cows' },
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
  yearsEnd: { name: YEARS_END, short: YEARS_END, text: 'The shop in town shuts for the holidays. Land here for a $1,000 bonus.' },
  jan1: { name: 'January, week 1', short: 'January', text: 'A window envelope from the bank. Pay 10% interest on your debt.' },
  jan2: { name: 'January, week 2', short: 'January', text: 'Snowed in with the classifieds. Draw a purchase option.' },
  jan3: { name: 'January, week 3', short: 'January', text: 'The stock tanks freeze solid. Cattle owners pay $500.' },
  jan4: { name: 'January, week 4', short: 'January', text: 'Deep snowpack, wet spring. Every hay check doubles this year.' },
  feb1: { name: 'February, week 1', short: 'February', text: 'You plow driveways for half the county. Collect $1,000.' },
  feb2: { name: 'February, week 2', short: 'February', text: 'The phone rings before sunrise. Draw a Luck card.' },
  feb3: { name: 'February, week 3', short: 'February', text: `The fields dry out weeks early. Go to ${PLANTING_DAY}.` },
  feb4: { name: 'February, week 4', short: 'February', text: 'Coffee with a retiring neighbor. Draw a purchase option.' },
  mar1: { name: 'March, week 1', short: 'March', text: 'Geese strip a whole field of seedlings. Pay $2,000 to reseed.' },
  mar2: { name: 'March, week 2', short: 'March', text: 'The well pump quits. Pay $500.' },
  mar3: { name: 'March, week 3', short: 'March', text: 'You slip off the barn ladder. Rest up back in January, week 2.' },
  mar4: { name: 'March, week 4', short: 'March', text: 'Three nights of running orchard fans. Fruit growers pay $2,000.' },
  apr1: { name: 'April, week 1', short: 'April', text: 'A For Sale sign goes up down the road. Draw a purchase option.' },
  plantingDay: { name: PLANTING_DAY, short: PLANTING_DAY, text: 'Warm soil, straight rows. Your corn check doubles this year.' },
  apr2: { name: 'April, week 2', short: 'April', text: 'The truck sinks to its axles. Pay $500 for the tow.' },
  apr3: { name: 'April, week 3', short: 'April', text: 'A gearbox gives out. Pay $1,000.' },
  may1: { name: 'May, week 1', short: 'May', text: 'Your seedlings sell out at the farmers’ market. Collect $500.' },
  may2: { name: 'May, week 2', short: 'May', text: 'Hail flattens the young corn. Pay $500.' },
  may3: { name: 'May, week 3', short: 'May', text: 'A dairy pays extra for early bales. Collect $1,000.' },
  may4: { name: 'May, week 4', short: 'May', text: 'Gossip at the feed store pays off. Draw a purchase option.' },
  jun1: { name: 'June, week 1', short: 'June', text: 'A downpour lands on cut hay. Hay checks taken here are halved.' },
  jun2: { name: 'June, week 2', short: 'June', text: 'You win the tractor pull. Collect $500.' },
  jun3: { name: 'June, week 3', short: 'June', text: 'Starlings find the cherries. Checks taken here are halved.' },
  jun4: { name: 'June, week 4', short: 'June', text: 'A strange cloud sits on the horizon. Draw a Luck card.' },
  midsummer: { name: PICNIC, short: 'Picnic', text: 'Pie, a brass band and a nap. Cherries can be harvested here too.' },
  jul1: { name: 'July, week 1', short: 'July', text: 'Ten dry days in a row. Hay checks taken here double.' },
  jul2: { name: 'July, week 2', short: 'July', text: 'You swap stories at an estate sale. Draw a purchase option.' },
  jul3: { name: 'July, week 3', short: 'July', text: `Too hot to work past noon. Bring in the hay, then go to ${SUPPER}.` },
  jul4: { name: 'July, week 4', short: 'July', text: 'The wheat stands shoulder high. Wheat checks taken here gain $50 an acre.' },
  aug1: { name: 'August, week 1', short: 'August', text: 'The months fly by. Collect $5,000 and go on to February, week 4.' },
  aug2: { name: 'August, week 2', short: 'August', text: 'Neighbors race a storm. Harvester owners collect $1,000.' },
  aug3: { name: 'August, week 3', short: 'August', text: 'The straw sells too. Collect $500.' },
  aug4: { name: 'August, week 4', short: 'August', text: 'Damp grain gets docked. Wheat checks taken here lose $50 an acre.' },
  sep1: { name: 'September, week 1', short: 'September', text: 'The chores fly by. Tractor owners go on to November, week 3.' },
  sep2: { name: 'September, week 2', short: 'September', text: 'A handshake by the livestock barns. Draw a purchase option.' },
  sep3: { name: 'September, week 3', short: 'September', text: 'Too many calves at the sale barn. Checks taken here are halved.' },
  lanternSupper: { name: SUPPER, short: SUPPER, text: 'The whole road brings a dish, and you win the raffle. Collect $500.' },
  sep4: { name: 'September, week 4', short: 'September', text: 'The packing house rejects a truckload. Fruit growers pay $2,000.' },
  oct1: { name: 'October, week 1', short: 'October', text: 'Families line up for the corn maze. Collect $500.' },
  oct2: { name: 'October, week 2', short: 'October', text: 'Something is moving in the back field. Draw a Luck card.' },
  oct3: { name: 'October, week 3', short: 'October', text: 'You walk a fence line with its owner. Draw a purchase option.' },
  oct4: { name: 'October, week 4', short: 'October', text: 'A certified letter waits in the mailbox. Draw a Luck card.' },
  nov1: { name: 'November, week 1', short: 'November', text: 'Slow days at the diner counter. Draw a purchase option.' },
  nov2: { name: 'November, week 2', short: 'November', text: 'You sell cider from the porch. Collect $500.' },
  nov3: { name: 'November, week 3', short: 'November', text: 'The last loads get a premium. Collect $1,000.' },
  nov4: { name: 'November, week 4', short: 'November', text: 'Deer browse the young trees. Fruit growers pay $1,000.' },
  dec1: { name: 'December, week 1', short: 'December', text: 'You sell firewood by the cord. Collect $500.' },
  dec2: { name: 'December, week 2', short: 'December', text: 'Headlights come up the lane. Draw a Luck card.' },
}

/** Operating bills, one drawn with every harvest. */
export const BILLS = {
  belt: { title: 'Snapped belt', text: 'Pay $500.' },
  mechanic: { title: 'Waiting on the mechanic', text: 'Pay $1,000.' },
  hardware: { title: 'Hardware store tab', text: 'Pay $500.' },
  diesel: { title: 'Diesel delivery', text: 'Pay $1,000.' },
  soil: { title: 'Soil treatment', text: 'Pay $100 for each acre you own.' },
  seed: { title: 'Next year’s seed', text: 'Pay $3,000.' },
  interest: { title: 'Loan statement', text: 'Pay 10% of what you owe the bank.' },
  rentTractor: { title: 'Rented tractor', text: 'Pay $2,000 unless you own a tractor.' },
  rentHarvester: { title: 'Rented harvester', text: 'Pay $2,000 unless you own a harvester.' },
  propertyTax: { title: 'Property tax', text: 'Pay $1,500.' },
  insurance: { title: 'Barn insurance', text: 'Pay $1,500.' },
  water: { title: 'Water pumping', text: 'Pay $500.' },
  pests: { title: 'Grain pests', text: 'Pay $100 for each grain acre.' },
  vet: { title: 'Midnight vet call', text: 'Pay $500 if you own cows.' },
  feed: { title: 'Winter feed', text: 'Pay $500 for each cow.' },
}

/** Luck cards. */
export const LUCK_CARDS = {
  rates: { title: 'The bank recalculates', text: 'Pay 10% of what you owe.' },
  irs: { title: 'Tax audit', text: 'Your harvest checks go straight to the tax office until year’s end. The bills still come to you.' },
  ash: { title: 'Volcanic ash', text: 'The plume misses you and clean hay is suddenly precious: collect $500 per hay acre. Everyone else rolls, and a 1–3 costs them $100 per acre.' },
  cutworms: { title: 'Caterpillars', text: 'They got into the orchard overnight. Pay $300 per fruit acre.' },
  estate: { title: 'A cousin’s last request', text: 'Ten acres of hay are yours if you can put up $10,000 in cash to settle the estate.' },
  horses: { title: 'A riding school opens', text: 'The ponies are picky eaters. Collect $100 per hay acre.' },
  hireTractor: { title: 'Borrowed one too many times', text: 'Without a tractor of your own, pay $3,000 to hire one.' },
  embargo: { title: 'Closed border', text: 'Grain prices drop before your turn with the hired combine. Pay $2,500 unless you own a harvester.' },
  pcb: { title: 'Bad feed', text: 'The home herd has to be put down. Cows on leased range are unharmed.' },
  calves: { title: 'Patience pays', text: 'You sold calves a month after everyone else. Collect $2,000 if you own cows.' },
  maggot: { title: 'Orchard quarantine', text: 'An inspector finds one bug in one trap. Pay $500 per fruit acre.' },
  drought: { title: 'The creek runs dry', text: 'Start the year over from January, week 2. No wage.' },
  oil: { title: 'Survey crew', text: 'They want to drill test holes. Collect $100 for each acre you own.' },
  export: { title: 'Overseas order', text: 'A freighter needs filling with wheat. Collect $2,000.' },
  weeds: { title: 'Thistles', text: 'They crowd out the wheat. This year’s wheat check is halved.' },
  strike: { title: 'No trucks today', text: 'Your fruit softens on the loading dock. Pay $1,000 per fruit acre.' },
  cherryPanic: { title: 'Cherry scare', text: 'A rumor empties the fruit stands. If you have not picked yet, this year’s cherry check is halved.' },
  disaster: { title: 'Relief check', text: 'The county declares a bad grain year. Collect $100 per grain acre.' },
  taxes: { title: 'Tax day', text: 'Pay $7,000.' },
  coop: { title: 'Growers stick together', text: 'The cannery blinks first. Collect $1,000.' },
  hireOut: { title: 'Combine for hire', text: 'If you own a harvester, collect $2,000 from each player without one.' },
  weights: { title: 'Prize bull', text: 'His calves are enormous. Cattle checks pay 50% more through the next two years.' },
}
