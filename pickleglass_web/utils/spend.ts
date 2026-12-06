export function formatEstimate(usd: number, precision = 4) {
  if (usd === 0) return '$0.00'
  const minimum = 10 ** -precision
  if (usd < minimum) return '< $' + minimum.toFixed(precision)
  return '≈ ' + new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: precision,
  }).format(usd)
}
