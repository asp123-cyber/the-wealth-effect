// Invented companies and repeatable paths. Scrolling back always restores the same quote.
export const tickers = ['AURX', 'VLTR', 'MNVA', 'ORVN', 'XVRA', 'CYLO']
const names = ['Aurex Metals', 'Volterra Power', 'Minerva Labs', 'Orven Systems', 'Xavera Health', 'Cylo Transit']
const close = [238.49, 118.07, 461.28, 312.57, 82.65, 178.02]

export function quote(index: number, bull: boolean, p: number) {
  const i = Math.max(0, Math.min(close.length - 1, Math.trunc(index)))
  const u = Math.min(1, Math.max(0, p))
  const trend = (bull ? 1 : -1.24) * (1.9 + 5.4 * u + 0.38 * i)
  const move = trend + 1.24 * Math.sin(15 * u + 4.13 * i) + 0.71 * Math.cos(47 * u + 13 * i)
    + 0.28 * Math.sin(119 * u + i) + 0.2 * Math.sin(247 * u + 0.54 * i)
  const price = Math.round(close[i] * (100 + move)) / 100
  return { symbol: tickers[i], name: names[i], price, change: Math.round((price / close[i] - 1) * 1e4) / 100 }
}

// Percent below the starting portfolio value at maximum turbulence.
// A fixed stress test keeps different settings directly comparable.
const shock = [
   0,  0, -0.6, -3, -2, -4, -15, -12, -18, -24, -20, -23, -38, -43, -41, -48,
 -45,-49,-46,-42,-39,-46,-57,-52,-54,-51,-48,-52,-55,-63,-68,-61,
 -66,-62,-65,-71,-80,-76,-78,-70,-67,-71,-65,-60,-57,-59,-52,-55,-51
]

export function drawdown(p: number, volatility: number) {
  const x = Math.min(1, Math.max(0, p)) * (shock.length - 1)
  const i = Math.floor(x)
  const shockPct = shock[i] + ((shock[i+1] ?? shock[i]) - shock[i]) * (x-i)
  return shockPct * Math.min(100, Math.max(0, volatility)) / 100
}

export function headline(p: number, volatility: number) {
  if (volatility <= 0) return 'No price movement'
  if (p < 0.1) return 'Rate uncertainty unsettles markets'
  if (p < 0.24) return 'Unexpected rate hike sparks selling'
  if (p < 0.38) return 'Earnings forecasts cut across sectors'
  if (p < 0.46) return 'Buyers return as prices fall'
  if (p < 0.58) return 'Credit concerns stall rebound'
  if (p < 0.75) return 'New inflation data weighs on shares'
  if (p < 0.82) return 'Funds cut exposure as losses mount'
  return 'Stocks recover some lost ground'
}
