{
  if ('serviceWorker' in navigator) {
    // новая версия включается сама: на заставке, чтобы не сбить работу
    const sw = navigator.serviceWorker, had = !!sw.controller;
    sw.addEventListener('controllerchange', () => { if (had && document.getElementById('splash')) location.reload(); });
    sw.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  }
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !navigator.standalone) {
    const d = document.createElement('div'); d.className = 'inst';
    const ic = (p, h = 24) => `<svg viewBox="0 0 24 ${h}" aria-hidden="true">${p}</svg>`;
    // с iOS 26 «Поделиться» в Safari на iPhone спрятано в меню с тремя полосками слева от адреса
    const old = parseInt((/Version\/(\d+)/.exec(navigator.userAgent) || [])[1], 10) < 26 || !/iPhone|Android/.test(navigator.userAgent);
    // «Поделиться»: форма из Safari, коробочка 16×15,4 — со стрелкой на глаз равна квадрату 17×17 «На экран Домой»
    const steps = [
      ['<path d="M3.500 1.500h17M3.500 7.500h17M3.500 13.500h11.500"/>', 'Меню', 15],
      ['<path stroke-linecap="butt" d="M9.400 8H8.300A4.300 4.300 0 0 0 4 12.300v6.800a4.300 4.300 0 0 0 4.300 4.300h7.400a4.300 4.300 0 0 0 4.300-4.300v-6.800A4.300 4.300 0 0 0 15.700 8h-1.100"/><path d="M12 14.500v-13M8.800 4.700L12 1.500l3.200 3.200"/>', 'Поделиться', 24.900],
      ['<rect x="3.500" y="1.500" width="17" height="17" rx="5"/><path d="M12 6v8M8 10h8"/>', 'На экран Домой', 20]
    ].slice(old ? 1 : 0);
    d.innerHTML = `<img src="icons/cadenza-180.png" alt=""><b>Установите Cadenza</b><ol>${steps.map(([p, t, h]) => `<li>${ic(p, h)}${t}</li>`).join('<li class="ar" aria-hidden="true">' + ic('<path d="M12 5v14M6.500 13.500L12 19l5.500-5.500"/>') + '</li>')}</ol><button type="button">Скрыть</button>`;
    d.querySelector('button').onclick = () => d.remove();
    // «Скрыть» действует до следующего захода на сайт, в том числе возврата кнопкой «Назад»
    const show = () => document.querySelector('main').prepend(d);
    show(); addEventListener('pageshow', e => { if (e.persisted) show(); });
  }
}
