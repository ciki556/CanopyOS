/**
 * Packs the app into one self-contained HTML file for publishing as a Claude artifact.
 *
 *   npm run build:artifact   ->   dist-artifact/canopy-os.html  (+ dist-artifact/img/*.jpg beside it)
 *
 * Claude wraps an artifact page in its own <html>/<head>/<body>, so this file is only the body content:
 * title, fonts, the CSS inlined in a <style>, the mount point, and the JS inlined as a module script.
 *
 * Publish it with these artifact capabilities (the app relies on them):
 *   db:        { rules: [{ path: "", read: "admin", write: "admin" }] }   only the owner/editors read and write
 *   user:      {}                                                        to tell a read-only viewer so
 *   downloads: true                                                      backup export, share card, calendar file
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'dist-artifact'
const assets = readdirSync(join(dir, 'assets'))
const read = (ext) => {
  const files = assets.filter((f) => f.endsWith(ext))
  if (files.length !== 1) throw new Error(`expected exactly one ${ext} bundle, found ${files.length}: ${files.join(', ')}`)
  return readFileSync(join(dir, 'assets', files[0]), 'utf8')
}
const css = read('.css')
// A literal "</script" inside the bundle would end the inline script early.
const js = read('.js').replaceAll('</script', '<\\/script')

const html = `<title>Canopy OS</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap">
<style>
${css}
</style>
<div id="root"></div>
<script type="module">
${js}
</script>
`
writeFileSync(join(dir, 'canopy-os.html'), html)
console.log(`dist-artifact/canopy-os.html  ${(html.length / 1024).toFixed(0)} kB`)
