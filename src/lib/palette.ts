// Preset accent colours for workspaces and collections

export const COLLECTION_COLORS = [
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Red', hex: '#f87171' },
  { name: 'Orange', hex: '#fb923c' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Mint', hex: '#34d399' },
  { name: 'Sky', hex: '#38bdf8' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Violet', hex: '#a855f7' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Zinc', hex: '#71717a' },
]

export const PROFILE_COLORS = [
  { name: 'Sky', hex: '#38bdf8' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Purple', hex: '#a855f7' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Mint', hex: '#34d399' },
]

/** Cycle through a palette so consecutive items get different colours. */
export function pickColor(palette: { hex: string }[], index: number): string {
  return palette[index % palette.length].hex
}
