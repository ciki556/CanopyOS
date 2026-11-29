/** Things that differ between the normal web app and the copy that runs as a Claude artifact. */

interface DownloadsCapability {
  save(file: { filename: string; data: Blob | string }): Promise<unknown>
}

/** True when the app is running inside Claude (as an artifact) rather than as the standalone web app. */
export const isArtifact = (): boolean => typeof window !== 'undefined' && typeof window.claude?.use === 'function'

/**
 * Hands a generated file to the user. Returns false when the browser or host refused, in which case
 * the caller should show the content on screen instead.
 */
export async function saveFile(blob: Blob, filename: string): Promise<boolean> {
  if (isArtifact()) {
    try {
      const downloads = (await window.claude!.use('downloads')) as DownloadsCapability | null
      if (!downloads) return false
      await downloads.save({ filename, data: blob })
      return true
    } catch {
      return false
    }
  }
  try {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    return true
  } catch {
    return false
  }
}

/** Opens the phone's share sheet with a file, when the browser supports sharing files. */
export async function shareFile(blob: Blob, filename: string, text: string): Promise<boolean> {
  try {
    const file = new File([blob], filename, { type: blob.type })
    if (!navigator.canShare?.({ files: [file] })) return false
    await navigator.share({ files: [file], text })
    return true
  } catch {
    return false
  }
}

export const canShareFiles = (): boolean => {
  try {
    return !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] })
  } catch {
    return false
  }
}
