/** The colour schemes offered in Settings. Their colours are in src/styles/themes.css (sage: base.css). */
export interface Theme {
  id: string
  name: string
  /** one plain sentence shown under the name */
  mood: string
  /** accent, glow (a dark scheme: its brass tint) and page colour, for the small preview in Settings */
  swatch: readonly [string, string, string]
}

export const THEMES: readonly Theme[] = [
  { id: 'sage', name: 'Sage', mood: 'The original soft green.', swatch: ['#97ba77', '#dbeacc', '#f6f8f4'] },
  { id: 'lagoon', name: 'Lagoon', mood: 'Clear sea-blue water over warm sand.', swatch: ['#2e95b1', '#c2f0f5', '#f2f9fb'] },
  { id: 'dusk', name: 'Dusk', mood: 'An evening sky: lilac and peach around a deep plum.', swatch: ['#aa5fac', '#eae1ff', '#fbf6fb'] },
  { id: 'mist', name: 'Mist', mood: 'A quiet slate blue on a pale silver page.', swatch: ['#6c92a8', '#d7e9f6', '#f5f8fb'] },
  // dark: the preview's second dot is the brass tint, as the page glow would not show on black
  { id: 'volt', name: 'Volt', mood: 'Electric yellow on a near-black night.', swatch: ['#ffe817', '#604e0d', '#070706'] },
]
