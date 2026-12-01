/** The settings sheet (the round gear button): where data is kept, backup, locking, example data, photo credits. */
import { Backup } from '../../components/Backup'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { CREDITS } from '../../lib/constants'
import { clearExamples, closeModal, hasExamples, lockNow, useStore } from '../../lib/store'

export function SettingsModal() {
  const s = useStore()
  return (
    <Modal title="Settings" onClose={closeModal}>
      <section className="set-sec">
        <h3>Your data</h3>
        <p className="set-note">
          <Icon n={s.backend === 'cloud' ? 'cloud' : 'lock'} s={15} />
          <span>
            {s.backend === 'cloud'
              ? 'Saved to your Claude account. Only you can see it.'
              : s.lock === 'open'
                ? 'Saved on this device only, encrypted and locked with your PIN. Export a backup now and then; the backup file itself is not locked.'
                : 'Saved in this browser, on this device only. Export a backup now and then.'}
          </span>
        </p>
        {s.ready && !s.failed ? <Backup /> : null}
      </section>
      {s.lock === 'open' ? (
        <section className="set-sec lock-acts">
          <h3>Lock</h3>
          <button
            type="button"
            className="btn"
            onClick={() => {
              closeModal()
              lockNow()
            }}
          >
            <Icon n="lock" s={15} />
            Lock now
          </button>
        </section>
      ) : null}
      {s.ready && hasExamples(s) ? (
        <section className="set-sec">
          <h3>Example data</h3>
          <button
            type="button"
            className="btn"
            onClick={() => {
              clearExamples()
              closeModal()
            }}
          >
            Clear examples
          </button>
        </section>
      ) : null}
      <section className="set-sec">
        <h3>Photo credit</h3>
        <p className="credits">
          From Wikimedia Commons, cropped:{' '}
          {CREDITS.map((c, i) => (
            <span key={c.file}>
              {i ? ' · ' : ''}
              <a href={`https://commons.wikimedia.org/wiki/File:${encodeURI(c.file)}`} target="_blank" rel="noopener noreferrer">
                {c.title}
              </a>{' '}
              by {c.author} ({c.licence})
            </span>
          ))}
        </p>
      </section>
    </Modal>
  )
}
