/** Export and import of a backup file. */
import { useEffect, useRef, useState } from 'react'
import { today } from '../lib/dates'
import { saveFile } from '../lib/platform'
import { exportData, getState, importData, toast } from '../lib/store'
import { Icon } from './Icon'

export function Backup() {
  const fileRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [picked, setPicked] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  // The confirmation appears below the button that opened the file picker: move focus to its safe choice.
  useEffect(() => {
    if (picked) cancelRef.current?.focus()
  }, [picked])

  const exportBackup = async () => {
    const ok = await saveFile(new Blob([exportData()], { type: 'application/json' }), `harmony-os-backup-${today()}.json`)
    toast(ok ? 'Backup saved.' : "Couldn't save the backup file here.")
  }

  const chooseFile = () => {
    if (getState().readOnly) {
      toast('Only the owner can change this workspace.')
      return
    }
    fileRef.current?.click()
  }

  /** Closes the confirmation and clears the file input, so the same file can be picked again. */
  const finish = () => {
    setBusy(false)
    setPicked(null)
    if (fileRef.current) fileRef.current.value = ''
    importRef.current?.focus()
  }

  const replace = async () => {
    if (!picked || busy) return
    setBusy(true)
    try {
      let text: string | null
      try {
        text = await picked.text()
      } catch {
        text = null
      }
      if (text === null) toast("Couldn't read that file.")
      else toast(importData(text) ?? 'Backup restored.')
    } finally {
      finish()
    }
  }

  return (
    <>
      <div className="backup">
        <button className="btn sm" onClick={() => void exportBackup()}>
          <Icon n="download" s={14} />
          Export backup
        </button>
        <button className="btn sm" ref={importRef} onClick={chooseFile}>
          <Icon n="upload" s={14} />
          Import backup
        </button>
        <input
          ref={fileRef}
          className="backup-file"
          type="file"
          accept="application/json,.json"
          id="backup-file"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0]
            // Clear the input straight away so picking the same file again still fires a change.
            e.target.value = ''
            if (file) setPicked(file)
          }}
        />
      </div>
      {picked ? (
        <div
          className="backup-confirm"
          role="group"
          aria-labelledby="backup-confirm-q"
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !busy) finish()
          }}
        >
          <p id="backup-confirm-q">Replace everything saved here with this backup?</p>
          <p className="backup-name">{picked.name}</p>
          <div className="backup">
            <button className="btn sm danger" disabled={busy} onClick={() => void replace()}>
              Replace
            </button>
            <button className="btn sm" ref={cancelRef} disabled={busy} onClick={finish}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}
