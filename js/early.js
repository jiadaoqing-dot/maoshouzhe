// Before anything is drawn: the look used last time, so a dark one does not start with a light flash
try { document.documentElement.dataset.look = localStorage.getItem('look') || 'cream'; } catch { /* app.js sets it anyway */ }
