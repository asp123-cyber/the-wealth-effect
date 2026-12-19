import type {State} from './types'
/** Annual compounding with a constant payment at the end of each year. */
export function compound(state: Pick<State,'principal'|'annual'|'rate'|'years'>, years = state.years): number {
  const r = state.rate / 100
  if (!r) return state.principal + state.annual * years
  const growth = Math.expm1(years * Math.log1p(r))
  return state.principal * (1 + growth) + state.annual * (growth / r)
}
