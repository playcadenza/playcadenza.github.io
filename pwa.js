{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let hid = false; try { hid = localStorage.getItem('fv.inst') === '1'; } catch (e) {}
  if (ios && !navigator.standalone && !hid) {
    const d = document.createElement('div'); d.className = 'inst';
    const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    // с iOS 26 «Поделиться» в Safari на iPhone спрятано в меню с тремя полосками слева от адреса
    const old = parseInt((/Version\/(\d+)/.exec(navigator.userAgent) || [])[1], 10) < 26 || !/iPhone|Android/.test(navigator.userAgent);
    const steps = [
      ['<path d="M2.800 5.500h18.400M2.800 12h18.400M2.800 18.500h12.400"/>', 'Меню'],
      ['<path d="M12 14V3M8.500 6.300L12 2.800l3.500 3.500M9 9H7.500A2 2 0 0 0 5.500 11v8.200a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V11a2 2 0 0 0-2-2H15"/>', 'Поделиться'],
      ['<rect x="2.800" y="2.800" width="18.400" height="18.400" rx="5.200"/><path d="M12 7.800v8.400M7.800 12h8.400"/>', 'На экран Домой']
    ].slice(old ? 1 : 0);
    d.innerHTML = `<img src="icons/180.png?2" alt=""><b>Установите Cadenza</b><ol>${steps.map(([p, t]) => `<li>${ic(p)}${t}</li>`).join('<li class="ar" aria-hidden="true">' + ic('<path d="M12 5v14M6.500 13.500L12 19l5.500-5.500"/>') + '</li>')}</ol><button type="button">Скрыть</button>`;
    d.querySelector('button').onclick = () => { d.remove(); try { localStorage.setItem('fv.inst', '1'); } catch (e) {} };
    document.querySelector('main').prepend(d);
  }
}
