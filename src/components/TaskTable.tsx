import { tagTone } from '../lib/constants'
import { findById, setStatus } from '../lib/selectors'
import { openModal, useStore } from '../lib/store'
import type { Task } from '../lib/types'
import { Pill } from './Panel'
import { DueCell, PrioSel, ProjTag, StatusSel } from './TaskBits'

interface Props {
  tasks: Task[]
  /** show the Project column */
  project?: boolean
  /** leave out Tags / Blocked by / Is blocking (used on Home) */
  slim?: boolean
}

function TaskRow({ t, project, slim }: { t: Task } & Omit<Props, 'tasks'>) {
  const s = useStore()
  const blockers = (t.blockedBy ?? []).map((id) => findById(s.tasks, id)).filter((b): b is Task => !!b)
  const blocking = s.tasks.filter((x) => (x.blockedBy ?? []).includes(t.id))
  return (
    <tr className={t.status === 'done' ? 'done' : ''}>
      <td>
        <div className="c-name">
          <label className="hit">
            <input
              type="checkbox"
              className="ck"
              checked={t.status === 'done'}
              onChange={(e) => setStatus(t, e.target.checked ? 'done' : 'todo')}
              aria-label={`Done: ${t.title}`}
            />
          </label>
          <button className="linkish" onClick={() => openModal({ type: 'task', id: t.id })}>
            {t.title}
          </button>
        </div>
      </td>
      {project ? (
        <td>
          <ProjTag p={findById(s.projects, t.projectId)} />
        </td>
      ) : null}
      <td>
        <StatusSel t={t} />
      </td>
      <td>
        <DueCell t={t} />
      </td>
      <td>
        <PrioSel t={t} />
      </td>
      {slim ? null : (
        <>
          <td>
            <div className="c-tags">
              {(t.tags ?? []).map((g, i) => (
                <Pill key={`${g}-${i}`} tone={tagTone(g)}>
                  {g}
                </Pill>
              ))}
            </div>
          </td>
          <td>
            {blockers.map((b) => (
              <span key={b.id} className={`blk ${b.status === 'done' ? 'off' : 'on'}`} title={b.title}>
                {b.title}
              </span>
            ))}
          </td>
          <td>
            {blocking.map((b) => (
              <span key={b.id} className="blk" title={b.title}>
                {b.title}
              </span>
            ))}
          </td>
        </>
      )}
    </tr>
  )
}

/** The task table used on Home (slim) and in Projects (full). Scrolls sideways on narrow screens. */
export function TaskTable({ tasks, project, slim }: Props) {
  return (
    <div className="scroll-x">
      <table className={'tbl' + (slim ? ' narrow' : '')}>
        <thead>
          <tr>
            <th>Task name</th>
            {project ? <th>Project</th> : null}
            <th>Status</th>
            <th>Due</th>
            <th>Priority</th>
            {slim ? null : (
              <>
                <th>Tags</th>
                <th>Blocked by</th>
                <th>Is blocking</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <TaskRow key={t.id} t={t} project={project} slim={slim} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
