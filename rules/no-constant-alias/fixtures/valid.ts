declare function getTimeout(): number
declare const config: { LIMIT: number }
declare const count: number

const LIMITS = { list: 50 }
const BASE = 2
export const MAX_ITEMS = LIMITS.list
export const DOUBLE = BASE * 2
export const { LIMIT } = config
export const [FIRST_LIMIT] = [LIMIT]
const HANDLER = () => BASE
export const handler = HANDLER
export const maxItems = MAX_ITEMS
export const PascalBase = BASE
export const TIMEOUT = getTimeout()
export const COUNT = count
export const NEGATIVE_BASE = -BASE
export const LABEL = `${BASE}`
export const BASE_OR_ONE = BASE || 1
export const CAST_BASE = BASE as number
export let MUTABLE_CAP = BASE
export var LEGACY_CAP = BASE
MUTABLE_CAP = DOUBLE
LEGACY_CAP = DOUBLE
export const makeCap = () => {
  let INNER_CAP = BASE
  INNER_CAP += 1
  return INNER_CAP
}
