{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let hid = false; try { hid = localStorage.getItem('fv.inst') === '1'; } catch (e) {}
  if (ios && !navigator.standalone && !hid) {
    const d = document.createElement('div'); d.className = 'inst';
    d.innerHTML = '<p><b>Установите Cadenza</b>Нажмите «Поделиться», затем «На экран „Домой“».</p><button type="button" class="btn sm">Скрыть</button>';
    d.querySelector('button').onclick = () => { d.remove(); try { localStorage.setItem('fv.inst', '1'); } catch (e) {} };
    document.querySelector('main').prepend(d);
  }
}
