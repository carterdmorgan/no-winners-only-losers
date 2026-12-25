import type { Lot } from '../engine/data'

const PATHS: Record<string, string> = {
  hay: 'M4 8h16v10H4zM9 8v10M15 8v10M4 13h16',
  grain: 'M12 21V8M12 8c-2-2-2-4 0-6 2 2 2 4 0 6M12 13c-3 0-5-1-5-4 3 0 5 1 5 4M12 13c3 0 5-1 5-4-3 0-5 1-5 4M12 18c-3 0-5-1-5-4 3 0 5 1 5 4M12 18c3 0 5-1 5-4-3 0-5 1-5 4',
  fruit: 'M8 20a4 4 0 1 1 0-8 4 4 0 0 1 0 8M17 18a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7M8 12c0-4 3-7 7-9M17 11c0-3-1-6-2-8',
  cows: 'M6 8 3 5M18 8l3-3M6 8h12l-1.5 7a4.5 4.5 0 0 1-9 0zM10 16h.01M14 16h.01M9 11h.01M15 11h.01',
  tractor: 'M8 20a4 4 0 1 1 0-8 4 4 0 0 1 0 8M18 20a2 2 0 1 1 0-4 2 2 0 0 1 0 4M12 17h4M7 12V5h6l1 6h6v5M17 11V7',
  harvester: 'M7 20a3 3 0 1 1 0-6 3 3 0 0 1 0 6M15 20a2 2 0 1 1 0-4 2 2 0 0 1 0 4M10 17h3M4 14V8h9v6h4l4 6M21 14v6M13 8V4H8v4',
  ridge: 'm2 19 6-10 4 5 3-6 7 11z',
}
export function Icon({ name, size = 18 }: { name: Lot; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name] ?? PATHS.ridge} /></svg>
  )
}

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
}
export function Die({ value, size = 44 }: { value: number; size?: number }) {
  return (
    <svg className="die" width={size} height={size} viewBox="0 0 44 44" role="img" aria-label={`Die showing ${value}`}>
      <rect x="1" y="1" width="42" height="42" rx="9" />
      {PIPS[value].map(([x, y]) => <circle key={`${x}${y}`} cx={11 + x * 11} cy={11 + y * 11} r="4" />)}
    </svg>
  )
}
