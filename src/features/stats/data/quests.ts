import type { QuestKind, StatKey } from '../../../lib/types'

/**
 * Two training quests per stat. The `text` is what the user reads.
 *
 * The rest is how the quest is tracked in training mode, as a starting suggestion the user can change
 * when they pick it:
 *   kind "daily"  - a checkbox for each day
 *   kind "count"  - a running counter of `unit`, with `weeklyTarget` to hit each week
 */
export interface QuestDef {
  text: string
  kind: QuestKind
  /** count quests: what is being counted */
  unit?: string
  /** count quests: how many per week */
  weeklyTarget?: number
}

export const QUESTS: Record<StatKey, readonly QuestDef[]> = {
  cre: [
    { text: 'Make one small thing every day for 14 days: a Short, a sketch, or a list of 10 ideas.', kind: 'daily' },
    {
      text: 'Take a format that works in your niche and change one element. Post it.',
      kind: 'count',
      unit: 'remixes posted',
      weeklyTarget: 1,
    },
  ],
  com: [
    {
      text: 'Record a 60-second explanation of something you know. Rewatch it and redo it 3 times.',
      kind: 'count',
      unit: 'takes recorded',
      weeklyTarget: 3,
    },
    { text: 'Write one post or message a day where every sentence has to earn its place.', kind: 'daily' },
  ],
  cha: [
    {
      text: 'Start 3 conversations with strangers this week (gym, class, shop).',
      kind: 'count',
      unit: 'conversations started',
      weeklyTarget: 3,
    },
    {
      text: 'Sell one small thing to someone who isn’t a friend: an old item or a small service.',
      kind: 'count',
      unit: 'offers made',
      weeklyTarget: 3,
    },
  ],
  log: [
    { text: '15 minutes a day of chess, puzzles or math problems.', kind: 'daily' },
    { text: 'Before any decision, write the options and the numbers down first.', kind: 'daily' },
  ],
  tec: [
    { text: 'Learn one tool deeply: CapCut or Premiere, spreadsheets, or basic Python.', kind: 'daily' },
    { text: 'Build one tiny thing that does a real job: a site, an automation, a tracker.', kind: 'daily' },
  ],
  vis: [
    {
      text: 'Recreate 5 top thumbnails or designs in your niche as exactly as you can.',
      kind: 'count',
      unit: 'designs recreated',
      weeklyTarget: 2,
    },
    { text: 'One short tutorial a day for a week on contrast, spacing and colour.', kind: 'daily' },
  ],
  dis: [
    { text: 'Pick one daily action under 20 minutes. Rule: never miss two days in a row.', kind: 'daily' },
    { text: 'Plan tomorrow the night before. Three tasks, no more.', kind: 'daily' },
  ],
  lrn: [
    { text: 'After each lesson or video, explain it out loud as if teaching someone.', kind: 'daily' },
    { text: 'Block 3 hours a week of self-study in your calendar and protect it.', kind: 'count', unit: 'hours studied', weeklyTarget: 3 },
  ],
  grt: [
    { text: 'Post something you expect to flop, then post the next one anyway.', kind: 'count', unit: 'posts published', weeklyTarget: 2 },
    {
      text: 'Ask 3 people for honest criticism of your work and write down what repeats.',
      kind: 'count',
      unit: 'critiques collected',
      weeklyTarget: 1,
    },
  ],
  biz: [
    {
      text: 'Make your first €50 on your own: sell, flip, or offer a small service.',
      kind: 'count',
      unit: 'euros earned',
      weeklyTarget: 15,
    },
    {
      text: 'Break down exactly how 3 creators or apps you like make their money.',
      kind: 'count',
      unit: 'breakdowns written',
      weeklyTarget: 1,
    },
  ],
}
