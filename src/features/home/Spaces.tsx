import { Icon, type IconName } from '../../components/Icon'
import { quarterNow } from '../../lib/dates'
import { useToday } from '../../lib/useToday'
import { doneOn, quarterStat } from '../../lib/selectors'
import { useStore } from '../../lib/store'
import { className, level } from '../stats/logic/scoring'
import { latestRun } from '../stats/logic/session'

interface SpaceCard {
  href: string
  img: string
  icon: IconName
  name: string
  /** one line saying where this space stands right now */
  stat: string
}

/** The row of photo cards at the top of Home: one per space, each with a one-line status. */
export function Spaces() {
  const s = useStore()
  const day = useToday()
  const habitsDone = s.habits.filter((h) => doneOn(h, day)).length
  const open = s.tasks.filter((t) => t.status !== 'done')
  const dueNow = open.filter((t) => t.due && t.due <= day).length
  const quarter = quarterNow()
  const goals = quarterStat(s.goals, new Date().getFullYear(), quarter)
  const run = latestRun(s.statRuns)

  const cards: SpaceCard[] = [
    {
      href: '#habits',
      img: 'img/habits.jpg',
      icon: 'habit',
      name: 'Habits',
      stat: s.habits.length ? `${habitsDone} of ${s.habits.length} done today` : 'Build your daily routine',
    },
    {
      href: '#projects',
      img: 'img/projects.jpg',
      icon: 'target',
      name: 'Projects',
      stat: s.tasks.length ? `${open.length} open tasks${dueNow ? ` · ${dueNow} due now` : ''}` : "Plan what you're working on",
    },
    {
      href: '#goals',
      img: 'img/goals.jpg',
      icon: 'flag',
      name: 'Goals',
      stat: goals.total ? `Q${quarter} · ${goals.done} of ${goals.total} reached` : "Set this quarter's goals",
    },
    {
      href: '#stats',
      img: 'img/stats.jpg',
      icon: 'stats',
      name: 'Stats',
      stat: run ? `Lv. ${level(run.values)} · ${className(run.values)}` : 'Check your ten stats',
    },
  ]

  return (
    <div className="spaces">
      {cards.map((c) => (
        <a key={c.href} className="space" href={c.href}>
          <img src={c.img} alt="" loading="lazy" />
          <div className="space-body">
            <span className="space-name">
              <Icon n={c.icon} s={14} />
              {c.name}
            </span>
            <span className="space-stat">{s.ready ? c.stat : 'Loading…'}</span>
          </div>
        </a>
      ))}
    </div>
  )
}
