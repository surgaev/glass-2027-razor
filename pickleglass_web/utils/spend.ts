export function formatEstimate(usd: number, precision = 4, locale = 'en-US') {
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: precision })
  if (usd === 0) return money.format(0)
  const minimum = 10 ** -precision
  if (usd < minimum) return '< ' + money.format(minimum)
  return '≈ ' + money.format(usd)
}
