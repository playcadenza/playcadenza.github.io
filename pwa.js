{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !navigator.standalone) {
    const d = document.createElement('div'); d.className = 'inst';
    const ic = (p, h = 24) => `<svg viewBox="0 0 24 ${h}" aria-hidden="true">${p}</svg>`;
    // с iOS 26 «Поделиться» в Safari на iPhone спрятано в меню с тремя полосками слева от адреса
    const old = parseInt((/Version\/(\d+)/.exec(navigator.userAgent) || [])[1], 10) < 26 || !/iPhone|Android/.test(navigator.userAgent);
    // «Поделиться»: форма из Safari, высота 16,4 при ширине 17 — со стрелкой на глаз ровно 1:1 рядом с квадратом «На экран Домой»
    const steps = [
      ['<path d="M3.500 1.500h17M3.500 7.500h17M3.500 13.500h11.500"/>', 'Меню', 15],
      ['<path d="M9 7h-.500a5 5 0 0 0-5 5v6.400a5 5 0 0 0 5 5h7a5 5 0 0 0 5-5V12a5 5 0 0 0-5-5H15"/><path d="M12 14.500v-13M9 4.500l3-3 3 3"/>', 'Поделиться', 24.900],
      ['<rect x="3.500" y="1.500" width="17" height="17" rx="5"/><path d="M12 6v8M8 10h8"/>', 'На экран Домой', 20]
    ].slice(old ? 1 : 0);
    d.innerHTML = `<img src="icons/cadenza-180.png" alt=""><b>Установите Cadenza</b><ol>${steps.map(([p, t, h]) => `<li>${ic(p, h)}${t}</li>`).join('<li class="ar" aria-hidden="true">' + ic('<path d="M12 5v14M6.500 13.500L12 19l5.500-5.500"/>') + '</li>')}</ol><button type="button">Скрыть</button>`;
    d.querySelector('button').onclick = () => d.remove();
    // «Скрыть» действует до следующего захода на сайт, в том числе возврата кнопкой «Назад»
    const show = () => document.querySelector('main').prepend(d);
    show(); addEventListener('pageshow', e => { if (e.persisted) show(); });
  }
}
