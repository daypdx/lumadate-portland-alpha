export function chargeCheck(input: string, limit: number) {
  if (input === '') return 'unpriced'
  if (!/^\d{1,5}(?:\.\d{1,2})?$/.test(input)) return 'invalid'
  const [whole, fraction = ''] = input.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0')) > limit * 100 ? 'over' : 'fits'
}
