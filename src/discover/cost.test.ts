import { test, expect } from 'vitest'
import { chargeCheck } from './cost'
test('a user-confirmed total in cents cannot exceed the cap or invent a budget', () => {
  expect(chargeCheck('70.01', 70)).toBe('over')
  expect(chargeCheck('70', 70)).toBe('fits')
  expect(chargeCheck('', 70)).toBe('unpriced')
  expect(chargeCheck('12.5', 12)).toBe('over')
  expect(chargeCheck('0', 0)).toBe('fits')
  for (const n of ['-5', 'NaN', '.001', '1e2', '1,50', ' '])
    expect(chargeCheck(n, 70)).toBe('invalid')
})
