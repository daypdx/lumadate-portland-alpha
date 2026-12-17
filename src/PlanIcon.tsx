const paths = {
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  rain: 'M2 12a10 10 0 0 1 20 0q-3-3-6 0-4-3-8 0-3-3-6 0ZM12 2v1m0 7v9a3 3 0 0 0 6 0',
  coin: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM15.5 8.7c-2-2-7-1.8-7 1s7 1.6 7 4.6-5 3-7 1M12 6v2m0 8.8V19',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  save: 'M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4z',
  cal: 'M5 5H19Q21 5 21 7V19Q21 21 19 21H5Q3 21 3 19V7Q3 5 5 5M7 3V7M17 3V7M3 10H21M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  edit: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 0-4 0 2 2 0 1 0 4 0M17 17a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  next: 'm9 6 6 6-6 6',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  x: 'm6 6 12 12M18 6 6 18',
  swap: 'M3 8h17l-4-4M21 16H4l4 4',
  ok: 'm4 12 5 5L20 6',
  ext: 'M6 18 18 6M7 6h11v11',
  share: 'm21 3-8 18-3-7-7-3zM10 14 21 3',
  star: 'M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3ZM19 2v6m-3-3h6',
  undo: 'M8 5 3 10l5 5M3 10h11q6 0 6 5t-6 5h-2',
  book: 'M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  leaf: 'M19 3C16 7 5 3 4 14c-1 10 21 9 15-11ZM3 22l12-11',
  dinner: 'M3 3v5q0 3 4 3t4-3V3M7 3v18M20 21V3q-5 0-5 11h5',
  cake: 'M3 18h18v-8L12 4 3 10zM3 10h18M3 14q3 3 6 0t6 0 6 0',
  mug: 'M3 6h14v9q0 5-7 5t-7-5ZM17 8h2a3 3 0 1 1 0 6h-2',
  film: 'M3 5h18v14H3ZM8 5v14M16 5v14M3 10h5m8 0h5M3 15h5m8 0h5',
  fold: 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',
  copy: 'M15 9H3v12h12zM9 6V3h12v12h-3',
}
export type SymbolName = keyof typeof paths
export function PlanIcon({ name, size = 19 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}
