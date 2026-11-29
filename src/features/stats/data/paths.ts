import type { StatKey } from '../../../lib/types'

/**
 * Ways to earn money and the stats each one leans on. A weight of 3 means the path depends heavily
 * on that stat, 1 means it helps. Fit % is the weighted match between your stats and these weights.
 */
export interface PathDef {
  name: string
  weights: Partial<Record<StatKey, number>>
  description: string
  firstStep: string
}

export const MONEY_PATHS: readonly PathDef[] = [
  {
    name: 'Content creator',
    weights: { cre: 3, com: 3, dis: 3, grt: 2, vis: 1 },
    description: 'Ads, sponsors and your own products once an audience trusts you.',
    firstStep: 'Post 3 Shorts a week for 8 weeks, same niche.',
  },
  {
    name: 'Freelance video editor',
    weights: { vis: 3, tec: 3, dis: 2, cre: 2 },
    description: 'Creators pay per video; steady work once you have regulars.',
    firstStep: 'Edit 3 sample videos and pitch 10 small creators.',
  },
  {
    name: 'Thumbnail & graphic designer',
    weights: { vis: 3, cre: 3, tec: 1, biz: 1 },
    description: 'Fast jobs, easy to show off in a portfolio.',
    firstStep: 'Redesign 10 thumbnails from small channels as a portfolio.',
  },
  {
    name: 'Online coach',
    weights: { com: 3, cha: 3, biz: 2, dis: 2 },
    description: 'Fitness, study or any skill you’re ahead in; high price per client.',
    firstStep: 'Coach 3 people free in exchange for results and reviews.',
  },
  {
    name: 'Sales or appointment setter',
    weights: { cha: 3, grt: 3, com: 2, dis: 1 },
    description: 'Commission work for coaches and agencies; pays for nerve.',
    firstStep: 'Practise by selling 5 used items online this month.',
  },
  {
    name: 'Copywriter or ghostwriter',
    weights: { com: 3, cre: 2, log: 2, dis: 1 },
    description: 'Writing posts, scripts and emails for busy people.',
    firstStep: 'Write 5 sample scripts or threads for a niche you know.',
  },
  {
    name: 'App or web developer',
    weights: { tec: 3, log: 3, lrn: 2, dis: 2 },
    description: 'Slow start, high ceiling; can turn into your own products.',
    firstStep: 'Ship one small working app in 30 days.',
  },
  {
    name: 'Tutor',
    weights: { com: 3, log: 2, lrn: 2, cha: 1 },
    description: 'Quick, reliable money from subjects or languages you’re strong in.',
    firstStep: 'Offer 2 trial lessons in a subject you aced.',
  },
  {
    name: 'Reselling & e-commerce',
    weights: { biz: 3, log: 2, grt: 2, dis: 2 },
    description: 'Buy low, sell higher; teaches real business fast.',
    firstStep: 'Flip 5 items and track every euro.',
  },
  {
    name: 'Founder (app, brand, startup)',
    weights: { biz: 3, grt: 3, cha: 2, lrn: 2, tec: 1 },
    description: 'Highest risk and ceiling; needs selling and staying power.',
    firstStep: 'Get 10 people to say they’d pay before building anything.',
  },
  {
    name: 'Social media manager',
    weights: { com: 2, cre: 2, biz: 2, dis: 2, vis: 1 },
    description: 'Run accounts for small local businesses on a monthly fee.',
    firstStep: 'Run one local business’s page free for a month.',
  },
]
