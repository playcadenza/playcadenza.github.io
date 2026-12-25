{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let hid = false; try { hid = localStorage.getItem('fv.inst') === '1'; } catch (e) {}
  if (ios && !navigator.standalone && !hid) {
    const d = document.createElement('div'); d.className = 'inst';
    const ic = (p, h = 24) => `<svg viewBox="0 0 24 ${h}" aria-hidden="true">${p}</svg>`;
    // с iOS 26 «Поделиться» в Safari на iPhone спрятано в меню с тремя полосками слева от адреса
    const old = parseInt((/Version\/(\d+)/.exec(navigator.userAgent) || [])[1], 10) < 26 || !/iPhone|Android/.test(navigator.userAgent);
    // стрелка зрительно вытягивает квадрат «Поделиться», поэтому он на 1,5 ниже квадрата с плюсом: на глаз они равны
    const steps = [
      ['<path d="M3.500 1.500h17M3.500 7.500h17M3.500 13.500h11.500"/>', 'Меню', 15],
      ['<path d="M10 7H8.500a5 5 0 0 0-5 5v5.500a5 5 0 0 0 5 5h7a5 5 0 0 0 5-5V12a5 5 0 0 0-5-5H14"/><path d="M12 14.500V1.500M9.250 4.250L12 1.500l2.750 2.750"/>', 'Поделиться', 24],
      ['<rect x="3.500" y="1.500" width="17" height="17" rx="5"/><path d="M12 6v8M8 10h8"/>', 'На экран Домой', 20]
    ].slice(old ? 1 : 0);
    d.innerHTML = `<img src="icons/cadenza-180.png" alt=""><b>Установите Cadenza</b><ol>${steps.map(([p, t, h]) => `<li>${ic(p, h)}${t}</li>`).join('<li class="ar" aria-hidden="true">' + ic('<path d="M12 5v14M6.500 13.500L12 19l5.500-5.500"/>') + '</li>')}</ol><button type="button">Скрыть</button>`;
    d.querySelector('button').onclick = () => { d.remove(); try { localStorage.setItem('fv.inst', '1'); } catch (e) {} };
    document.querySelector('main').prepend(d);
  }
}
