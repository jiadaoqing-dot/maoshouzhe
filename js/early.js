// Before anything is drawn: the look used last time, so a dark one does not start with a light flash
try {
  const r = document.documentElement; r.dataset.look = localStorage.getItem('look') || 'cream';
  // The Android look in the dark. Inside the app the page is never told the phone is dark: the shell has to be asked
  if (r.dataset.look === 'material') r.toggleAttribute('data-dark', window.MaoNative && MaoNative.palette ? !!JSON.parse(MaoNative.palette()).dark : matchMedia('(prefers-color-scheme:dark)').matches);
} catch { /* app.js sets it anyway */ }
