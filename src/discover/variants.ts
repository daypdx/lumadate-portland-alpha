// Persist only a short label code. Ranking and novelty still use the base activity ID.
export const variants = {
  chess: { id: 'bridge-tokens', title: 'The eleven-square crossing' },
  rally: { id: 'pinball-words', title: 'Portland word rally' },
  mural: { id: 'mural-secret', title: 'The hidden detail' },
  warehouse: { id: 'mural-secret', title: 'The warehouse wall' },
  vintage: { id: 'vintage-fit', title: 'The Hawthorne time machine' },
} as const
export type Variant = keyof typeof variants
export function labelCode(id: string, variant?: Variant): { variant?: Variant } {
  return typeof variant === 'string' &&
    Object.hasOwn(variants, variant) &&
    variants[variant].id === id
    ? { variant }
    : {}
}
