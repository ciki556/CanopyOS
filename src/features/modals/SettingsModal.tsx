/** The settings sheet (the round gear button): colour scheme, icon style, where data is kept, backup, locking, example data, photo credits. */
import { Backup } from '../../components/Backup'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { CREDITS } from '../../lib/constants'
import { ICON_PREVIEW, ICON_STYLES, setIconStyle, useIconStyle } from '../../lib/iconStyle'
import { setTheme, THEMES, useTheme } from '../../lib/theme'
import { clearExamples, closeModal, hasExamples, lockNow, useStore } from '../../lib/store'

/** The colour schemes, each with a small preview of its page, glow and accent. Applies at once. */
function SchemePicker() {
  const current = useTheme()
  return (
    <section className="set-sec">
      <h3 id="scheme-h">Colour scheme</h3>
      <div className="schemes" role="group" aria-labelledby="scheme-h">
        {THEMES.map((t) => {
          const [accent, glow, page] = t.swatch
          return (
            <button key={t.id} type="button" className="scheme" aria-pressed={current === t.id} onClick={() => setTheme(t.id)}>
              <span className="scheme-sw" aria-hidden="true" style={{ background: `radial-gradient(90% 110% at 95% 0%, ${glow} 0%, ${page} 75%)` }}>
                <i style={{ background: accent }} />
                <i style={{ background: glow }} />
              </span>
              <b>{t.name}</b>
              <small>{t.mood}</small>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** The icon styles: the same icons with thick or thin lines, each previewed at its own weight. Applies at once. */
function IconStylePicker() {
  const current = useIconStyle()
  return (
    <section className="set-sec">
      <h3 id="icons-h">Icon style</h3>
      <div className="schemes" role="group" aria-labelledby="icons-h">
        {ICON_STYLES.map((st) => (
          <button key={st.id} type="button" className="scheme" aria-pressed={current === st.id} onClick={() => setIconStyle(st.id)}>
            <span className={`scheme-sw icon-sw w-${st.weight}`} aria-hidden="true">
              {ICON_PREVIEW.map((n) => (
                <Icon key={n} n={n} s={22} />
              ))}
            </span>
            <b>{st.name}</b>
            <small>{st.mood}</small>
          </button>
        ))}
      </div>
    </section>
  )
}

export function SettingsModal() {
  const s = useStore()
  return (
    <Modal title="Settings" onClose={closeModal}>
      <SchemePicker />
      <IconStylePicker />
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
