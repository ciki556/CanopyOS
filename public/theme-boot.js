// Applies the colour scheme chosen in Settings before the page first paints (see src/lib/theme.ts).
try {
  var scheme = localStorage.getItem('canopy-os:theme')
  if (scheme && /^[a-z]{2,24}$/.test(scheme) && scheme !== 'sage') document.documentElement.setAttribute('data-theme', scheme)
} catch (e) {
  // storage blocked: the default colours show
}
