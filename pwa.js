{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let hid = false; try { hid = localStorage.getItem('fv.inst') === '1'; } catch (e) {}
  if (ios && !navigator.standalone && !hid) {
    const d = document.createElement('div'); d.className = 'inst';
    const ic = (p, h = 24) => `<svg viewBox="0 0 24 ${h}" aria-hidden="true">${p}</svg>`;
    // с iOS 26 «Поделиться» в Safari на iPhone спрятано в меню с тремя полосками слева от адреса
    const old = parseInt((/Version\/(\d+)/.exec(navigator.userAgent) || [])[1], 10) < 26 || !/iPhone|Android/.test(navigator.userAgent);
    // квадраты у «Поделиться» и «На экран Домой» одинаковые: 17×17, скругление 5
    const steps = [
      ['<path d="M3.500 4h17M3.500 10h17M3.500 16h11.500"/>', 'Меню', 20],
      ['<path d="M9 9H8.500a5 5 0 0 0-5 5v7a5 5 0 0 0 5 5h7a5 5 0 0 0 5-5v-7a5 5 0 0 0-5-5H15"/><path d="M12 17.500V1.500M8.250 5.250L12 1.500l3.750 3.750"/>', 'Поделиться', 27.500],
      ['<rect x="3.500" y="1.500" width="17" height="17" rx="5"/><path d="M12 6v8M8 10h8"/>', 'На экран Домой', 20]
    ].slice(old ? 1 : 0);
    d.innerHTML = `<img src="icons/cadenza-180.png" alt=""><b>Установите Cadenza</b><ol>${steps.map(([p, t, h]) => `<li>${ic(p, h)}${t}</li>`).join('<li class="ar" aria-hidden="true">' + ic('<path d="M12 5v14M6.500 13.500L12 19l5.500-5.500"/>') + '</li>')}</ol><button type="button">Скрыть</button>`;
    d.querySelector('button').onclick = () => { d.remove(); try { localStorage.setItem('fv.inst', '1'); } catch (e) {} };
    document.querySelector('main').prepend(d);
  }
}
