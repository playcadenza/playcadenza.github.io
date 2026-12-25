{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let hid = false; try { hid = localStorage.getItem('fv.inst') === '1'; } catch (e) {}
  if (ios && !navigator.standalone && !hid) {
    const d = document.createElement('div'); d.className = 'inst';
    const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    // с iOS 26 «Поделиться» в Safari на iPhone спрятано за кнопкой с тремя точками
    const old = parseInt((/Version\/(\d+)/.exec(navigator.userAgent) || [])[1], 10) < 26 || !/iPhone|Android/.test(navigator.userAgent);
    const steps = [
      ['<circle cx="12" cy="12" r="8.500"/><path d="M8 12h.010M12 12h.010M16 12h.010" stroke-width="2.200"/>', 'Меню'],
      ['<path d="M12 14.500v-11M8.250 7L12 3.500 15.750 7M8 9.750H6a2.500 2.500 0 0 0-2.500 2.500V18A2.500 2.500 0 0 0 6 20.500h12a2.500 2.500 0 0 0 2.500-2.500v-5.750A2.500 2.500 0 0 0 18 9.750h-2"/>', 'Поделиться'],
      ['<rect x="3.500" y="3.500" width="17" height="17" rx="5"/><path d="M12 8.250v7.500M8.250 12h7.500"/>', 'На экран Домой']
    ].slice(old ? 1 : 0);
    d.innerHTML = `<img src="icons/180.png?2" alt=""><b>Установите Cadenza</b><ol>${steps.map(([p, t]) => `<li>${ic(p)}${t}</li>`).join('<li class="ar" aria-hidden="true">' + ic('<path d="M12 5v14M6.500 13.500L12 19l5.500-5.500"/>') + '</li>')}</ol><button type="button">Скрыть</button>`;
    d.querySelector('button').onclick = () => { d.remove(); try { localStorage.setItem('fv.inst', '1'); } catch (e) {} };
    document.querySelector('main').prepend(d);
  }
}
