/** The colour schemes offered in Settings. Their colours are in src/styles/themes.css (graphite: base.css). */
export interface Theme {
  id: string
  name: string
  /** one plain sentence shown under the name */
  mood: string
  /** accent, haze and page colour, for the small preview in Settings */
  swatch: readonly [string, string, string]
}

/** All of them are the same dark glass; they differ in the accent. Graphite, the first, is the default. */
export const THEMES: readonly Theme[] = [
  { id: 'graphite', name: 'Graphite', mood: 'Monochrome glass, as in the reference.', swatch: ['#e8e8e8', '#3a3a3a', '#0f0f0f'] },
  { id: 'sage', name: 'Sage', mood: 'Soft green light on dark glass.', swatch: ['#a8cf86', '#2a3622', '#0e100d'] },
  { id: 'lagoon', name: 'Lagoon', mood: 'Sea-blue light on dark glass.', swatch: ['#5cc8e0', '#173540', '#0d1012'] },
  { id: 'dusk', name: 'Dusk', mood: 'Lilac evening light on dark glass.', swatch: ['#c99be0', '#33263b', '#100e11'] },
  { id: 'mist', name: 'Mist', mood: 'Quiet slate blue on dark glass.', swatch: ['#9db8d0', '#26313b', '#0e0f11'] },
  { id: 'volt', name: 'Volt', mood: 'Electric yellow on a near-black night.', swatch: ['#ffe817', '#604e0d', '#070706'] },
]
