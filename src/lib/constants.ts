import type { AreaKey, ColorName, Priority, TaskStatus, Tone } from './types'

/** Wheel of life areas, in the order they are drawn. */
export const AREAS: readonly { key: AreaKey; label: string }[] = [
  { key: 'health', label: 'Health' },
  { key: 'career', label: 'Career' },
  { key: 'money', label: 'Money' },
  { key: 'growth', label: 'Growth' },
  { key: 'social', label: 'Social' },
  { key: 'family', label: 'Family' },
  { key: 'lifestyle', label: 'Lifestyle' },
  { key: 'mind', label: 'Mind' },
]

export const STATUS: Record<TaskStatus, { label: string; tone: Tone }> = {
  todo: { label: 'Not started', tone: 'gray' },
  doing: { label: 'In progress', tone: 'blue' },
  done: { label: 'Done', tone: 'green' },
}
export const STATUS_KEYS: TaskStatus[] = ['todo', 'doing', 'done']

export const PRIORITY: Record<Priority, { label: string; tone: Tone }> = {
  high: { label: 'High', tone: 'red' },
  med: { label: 'Medium', tone: 'amber' },
  low: { label: 'Low', tone: 'green' },
}
export const PRIORITY_KEYS: Priority[] = ['high', 'med', 'low']

export const COLORS: ColorName[] = ['moss', 'amber', 'orchid', 'sky', 'violet', 'clay', 'teal', 'stone']

/** Tag colours never include red, which is reserved for high priority and late dates. */
const TAG_TONES: Tone[] = ['teal', 'pink', 'blue', 'violet', 'clay', 'gray', 'green']

/** The same tag always gets the same colour. */
export const tagTone = (tag: string): Tone => {
  let h = 0
  for (const ch of tag.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return TAG_TONES[h % TAG_TONES.length]
}

/** Photo credits (Wikimedia Commons). Required by the CC BY / BY-SA licences. */
export const CREDITS: readonly { title: string; author: string; licence: string; file: string }[] = [
  { title: 'Morning fog over Danum Valley', author: 'Christopher Michel', licence: 'CC BY 2.0', file: 'Morning_fog_over_Danum_Valley_(27329938517).jpg' },
  { title: 'Antarctic beech trees, Lamington National Park', author: 'Alan Wigginton', licence: 'CC BY-SA 4.0', file: 'Antarctic_beech_trees_on_Border_Track_in_Lamington_National_Park,_Queensland.jpg' },
  { title: 'Waterfall in Kells Bay', author: 'Hauke Musicaloris', licence: 'CC BY 2.0', file: 'Waterfall_in_Kells_Bay.jpg' },
  { title: 'Monteverde bosque', author: 'Haakon S. Krohn', licence: 'CC BY-SA 3.0', file: 'Monteverde_bosque.jpg' },
  { title: 'Early dawn on Cheow Lan Lake', author: 'Vyacheslav Argenberg', licence: 'CC BY 4.0', file: 'Early_dawn_on_Cheow_Lan_Lake,_Khao_Sok,_Surat_Thani,_Thailand.jpg' },
  { title: 'Cyathea walkeriae', author: 'Javith Dulnita', licence: 'CC0', file: 'Cyathea_walkeriae_7.jpg' },
  { title: 'Shiratani Unsui Gorge', author: 'Σ64', licence: 'CC BY 3.0', file: 'Shiratani_Unsui_Gorge_17.jpg' },
]
