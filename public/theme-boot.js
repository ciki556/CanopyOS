// Applies the colour scheme and the icon style chosen in Settings before the page first paints
// (see src/lib/theme.ts and src/lib/iconStyle.ts).
try {
  var scheme = localStorage.getItem('canopy-os:theme')
  if (scheme && /^[a-z]{2,24}$/.test(scheme) && scheme !== 'graphite') document.documentElement.setAttribute('data-scheme', scheme)
  if (localStorage.getItem('canopy-os:icons') === 'line') document.documentElement.setAttribute('data-icons', 'line')
} catch {
  // storage blocked: the default colours and icons show
}
