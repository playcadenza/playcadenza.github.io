{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !navigator.standalone) {
    const d = document.createElement('div'); d.className = 'inst';
    const ic = (p, h = 24) => `<svg viewBox="0 0 24 ${h}" aria-hidden="true">${p}</svg>`;
    // с iOS 26 «Поделиться» в Safari на iPhone спрятано в меню с тремя полосками слева от адреса
    const old = parseInt((/Version\/(\d+)/.exec(navigator.userAgent) || [])[1], 10) < 26 || !/iPhone|Android/.test(navigator.userAgent);
    // «Поделиться» снято по размерам со значка в Safari (снимок с iPhone)
    const steps = [
      ['<path d="M3.500 1.500h17M3.500 7.500h17M3.500 13.500h11.500"/>', 'Меню', 15],
      ['<path d="M8.900 8H7.700a4.200 4.200 0 0 0-4.200 4.200V19a4.200 4.200 0 0 0 4.200 4.200h8.600a4.200 4.200 0 0 0 4.200-4.200v-6.800A4.200 4.200 0 0 0 16.300 8h-1.200"/><path d="M12 15V1.500M8.800 4.700L12 1.500l3.200 3.200"/>', 'Поделиться', 24.700],
      ['<rect x="3.500" y="1.500" width="17" height="17" rx="5"/><path d="M12 6v8M8 10h8"/>', 'На экран Домой', 20]
    ].slice(old ? 1 : 0);
    d.innerHTML = `<img src="icons/cadenza-180.png" alt=""><b>Установите Cadenza</b><ol>${steps.map(([p, t, h]) => `<li>${ic(p, h)}${t}</li>`).join('<li class="ar" aria-hidden="true">' + ic('<path d="M12 5v14M6.500 13.500L12 19l5.500-5.500"/>') + '</li>')}</ol><button type="button">Скрыть</button>`;
    d.querySelector('button').onclick = () => d.remove();
    // «Скрыть» действует до следующего захода на сайт, в том числе возврата кнопкой «Назад»
    const show = () => document.querySelector('main').prepend(d);
    show(); addEventListener('pageshow', e => { if (e.persisted) show(); });
  }
}
