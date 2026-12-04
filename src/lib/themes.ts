/** The colour schemes offered in Settings. Their colours are in src/styles/themes.css (sage: base.css). */
export interface Theme {
  id: string
  name: string
  /** one plain sentence shown under the name */
  mood: string
  /** accent, glow and page colour, for the small preview in Settings */
  swatch: readonly [string, string, string]
}

export const THEMES: readonly Theme[] = [
  { id: 'sage', name: 'Sage', mood: 'The original soft green.', swatch: ['#97ba77', '#dbeacc', '#f6f8f4'] },
]
