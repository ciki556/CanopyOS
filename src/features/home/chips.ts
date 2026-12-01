/** The chips under Home's search field, each choosing what the area below shows. */
import type { IconName } from '../../components/Icon'

export type HomeChip = 'today' | 'habits' | 'tasks' | 'reminders' | 'focus'

export const HOME_CHIPS: readonly { id: HomeChip; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'sun' },
  { id: 'habits', label: 'Habits', icon: 'habit' },
  { id: 'tasks', label: 'Tasks', icon: 'check' },
  { id: 'reminders', label: 'Reminders', icon: 'bell' },
  { id: 'focus', label: 'Focus', icon: 'clock' },
]
