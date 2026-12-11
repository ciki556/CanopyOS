/**
 * The Home tab, laid out like the reference: the header row (logo; bell, add and settings buttons), the
 * two-line title with the search pill, a row of chips picking which tools show, then one glass card per
 * tool with a live picture of its data. Each card's pill opens the tool: a tab, or one of Home's detail
 * screens (#home-today, #home-focus, ...), where the full lists, the timer and the add rows live.
 */
import { useLayoutEffect, useState } from 'react'
import { ScreenHeader, TitleBlock } from '../../components/Headers'
import { useSubRoute } from '../../lib/router'
import { sorted, doneOn } from '../../lib/selectors'
import { useStore } from '../../lib/store'
import { getTimer, MODES, useTimer } from '../../lib/timer'
import { useToday } from '../../lib/useToday'
import { FocusTimer } from './FocusTimer'
import { HabitsToday, QuestsToday, QuickList, Reminders, WeekTasks } from './HomePanels'
import { HomeHeader } from './HomeHeader'
import { SearchPill, SearchResults } from './HomeSearch'
import { ExampleNotice, ProjectsRow, ScheduleCard, TimeCard } from './HomeToday'
import { ToolCards } from './ToolCards'
import { greeting, HOME_CHIPS, homeDetail, longDate, remindersInfo, shortDate, tasksInfo, toolsFor, type HomeChip, type HomeDetail } from './tools'

/** The chip picked last, so coming back to Home shows the same cards (this visit only). */
let lastChip: HomeChip | null = null
/** Whether the cards have faded in once already (they do on the first visit only). */
let entered = false
/** Home's scroll position when a detail screen was opened, restored on the way back. */
let homeScroll = 0

const root = (): HTMLElement | null => (typeof document === 'undefined' ? null : document.getElementById('root'))

/** `initial` picks the first chip (tests); otherwise the last one picked, or All. */
function HomeMain({ initial }: { initial?: HomeChip }) {
  const [chip, setChipState] = useState<HomeChip>(() => initial ?? lastChip ?? 'all')
  const [q, setQ] = useState('')
  const [focused, setFocused] = useState(false)
  const t = useTimer()
  const day = useToday()
  const [enter] = useState(() => !entered)
  const setChip = (c: HomeChip): void => {
    lastChip = c
    setChipState(c)
  }
  useLayoutEffect(() => {
    entered = true
    const el = root()
    if (!el) return
    // Back from a detail screen: where Home was left.
    if (homeScroll) el.scrollTop = homeScroll
    const keep = () => {
      homeScroll = el.scrollTop
    }
    el.addEventListener('scroll', keep, { passive: true })
    return () => el.removeEventListener('scroll', keep)
  }, [])

  const typed = q.trim() !== ''
  const now = new Date()
  return (
    <div className="home">
      <HomeHeader />
      <TitleBlock
        big
        title="Harmony OS"
        sub={
          <>
            {greeting(now.getHours())}
            <span className="t-date"> · {shortDate(day)}</span>
          </>
        }
        aside={<SearchPill q={q} setQ={setQ} expanded={focused || q !== ''} setFocused={setFocused} />}
      />
      {typed ? (
        <SearchResults
          q={q}
          onReminder={() => {
            setQ('')
            window.location.hash = 'home-reminders'
          }}
        />
      ) : (
        <>
          <div className="chip-row home-chips" role="group" aria-label="Show on Home">
            {HOME_CHIPS.map((c) => (
              <button key={c.id} type="button" className="chip-tab" aria-pressed={chip === c.id} onClick={() => setChip(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
          <ToolCards ids={toolsFor(chip, t.running || getTimer().running)} enter={enter} />
          <ExampleNotice />
        </>
      )}
    </div>
  )
}

/** The title block of each detail screen: its grey line 1 and heading. */
function useDetailTitle(id: HomeDetail): { title: string; sub: string } {
  const s = useStore()
  const day = useToday()
  const t = useTimer()
  switch (id) {
    case 'today':
      return { title: 'Today', sub: longDate(day) }
    case 'focus':
      return { title: 'Focus timer', sub: `${MODES[t.mode]} · ${t.mins[t.mode]} min` }
    case 'habits': {
      const habits = sorted(s.habits)
      return { title: "Today's habits", sub: `${habits.filter((h) => doneOn(h, day)).length} of ${habits.length} done` }
    }
    case 'tasks':
      return { title: 'Tasks', sub: `${tasksInfo(s.tasks, day).open} open` }
    case 'reminders':
      return { title: 'Reminders', sub: `${remindersInfo(s.events, day).upcoming} coming up` }
    case 'time':
      return { title: 'Time', sub: 'How much has gone' }
  }
}

function DetailBody({ id }: { id: HomeDetail }) {
  switch (id) {
    case 'today':
      return (
        <>
          <ProjectsRow />
          <ScheduleCard />
          <ExampleNotice />
        </>
      )
    case 'habits':
      return (
        <>
          <HabitsToday />
          <QuestsToday />
        </>
      )
    case 'tasks':
      return (
        <>
          <QuickList />
          <WeekTasks />
        </>
      )
    case 'reminders':
      return <Reminders />
    case 'focus':
      return <FocusTimer />
    case 'time':
      return <TimeCard />
  }
}

/** One of Home's detail screens (#home-today, #home-focus, ...): a header back to Home, and the full tool. */
export function HomeDetailScreen({ id }: { id: HomeDetail }) {
  const { title, sub } = useDetailTitle(id)
  useLayoutEffect(() => {
    root()?.scrollTo(0, 0)
  }, [id])
  return (
    <div className={`home home-detail hd-${id}`}>
      <ScreenHeader title={title} sub={sub} timer={id !== 'focus'} />
      <DetailBody id={id} />
    </div>
  )
}

export function HomeView({ initial }: { initial?: HomeChip } = {}) {
  const detail = homeDetail(useSubRoute())
  return detail ? <HomeDetailScreen id={detail} /> : <HomeMain initial={initial} />
}
