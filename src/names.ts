// Selects which name/flavor set the game uses.
// Default: original (copyrighted) Farming Game names.
// Set VITE_NAMES=new to use the copyright-free names.
import * as original from './names-original'
import * as renamed from './names-new'

const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
const choice = env?.VITE_NAMES ?? proc?.env?.VITE_NAMES
const names = choice === 'new' ? renamed : original

export const TITLE = names.TITLE
export const TAGLINE = names.TAGLINE
export const ADDRESS = names.ADDRESS
export const YEARS_END = names.YEARS_END
export const PLANTING_DAY = names.PLANTING_DAY
export const PICNIC = names.PICNIC
export const SUPPER = names.SUPPER
export const HOUSE_RULES = names.HOUSE_RULES
export const TERMS = names.TERMS
export const CROPS = names.CROPS
export const PROPERTY = names.PROPERTY
export const SEASONS = names.SEASONS
export const WEEKS = names.WEEKS
export const BILLS = names.BILLS
export const LUCK_CARDS = names.LUCK_CARDS
