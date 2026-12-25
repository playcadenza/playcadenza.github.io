{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let hid = false; try { hid = localStorage.getItem('fv.inst') === '1'; } catch (e) {}
  if (ios && !navigator.standalone && !hid) {
    const d = document.createElement('div'); d.className = 'inst';
    const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    d.innerHTML = `<img src="icons/180.png" alt=""><div><b>Установите Cadenza</b>
      <ol><li>${ic('<path d="M12 14.500V3.250M8.250 6.750L12 3.250l3.750 3.500M8.500 9.750H7.500A2 2 0 0 0 5.500 11.750v7a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/>')}Поделиться</li><li>${ic('<rect x="3.500" y="3.500" width="17" height="17" rx="4.500"/><path d="M12 8.250v7.500M8.250 12h7.500"/>')}На экран Домой</li></ol></div>
      <button type="button" aria-label="Скрыть">${ic('<path d="M7 7l10 10M17 7L7 17"/>')}</button>`;
    d.querySelector('button').onclick = () => { d.remove(); try { localStorage.setItem('fv.inst', '1'); } catch (e) {} };
    document.querySelector('main').prepend(d);
  }
}
