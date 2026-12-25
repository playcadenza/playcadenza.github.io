{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let hid = false; try { hid = localStorage.getItem('fv.inst') === '1'; } catch (e) {}
  if (ios && !navigator.standalone && !hid) {
    const d = document.createElement('div'); d.className = 'inst';
    const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    d.innerHTML = `<img src="icons/180.png" alt=""><div><b>Установите Cadenza</b>
      <ol><li>${ic('<path d="M12 15V3.5M8 7l4-3.8L16 7M8.5 10.5H6v10h12v-10h-2.5"/>')}Поделиться</li><li>${ic('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>')}На экран Домой</li></ol></div>
      <button type="button" aria-label="Скрыть">${ic('<path d="M7 7l10 10M17 7L7 17"/>')}</button>`;
    d.querySelector('button').onclick = () => { d.remove(); try { localStorage.setItem('fv.inst', '1'); } catch (e) {} };
    document.querySelector('main').prepend(d);
  }
}
