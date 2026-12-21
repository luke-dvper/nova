// il tema scelto va applicato prima di disegnare, per non lampeggiare
try { document.documentElement.dataset.theme = JSON.parse(localStorage.getItem('nova.settings')).theme || 'orbita' } catch (e) {}
