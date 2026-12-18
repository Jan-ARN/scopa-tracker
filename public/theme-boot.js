// apply the saved theme before first paint, so a picked theme never flashes the system one
try { const m = localStorage.getItem('scopa-theme'); if (m === 'light' || m === 'dark' || m === 'pink') document.documentElement.dataset.theme = m; } catch {}
