{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let hid = false; try { hid = localStorage.getItem('fv.inst') === '1'; } catch (e) {}
  if (ios && !navigator.standalone && !hid) {
    const d = document.createElement('div'); d.className = 'inst';
    const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    d.innerHTML = `<img src="icons/180.png" alt=""><div><b>Установите Cadenza</b>
      <ol><li><i>${ic('<path d="M12 14.250V3.500M8.500 6.750L12 3.500l3.500 3.250M8.750 9.500H7.750a2.250 2.250 0 0 0-2.250 2.250v6.500a2.250 2.250 0 0 0 2.250 2.250h8.500a2.250 2.250 0 0 0 2.250-2.250v-6.500a2.250 2.250 0 0 0-2.250-2.250h-1"/>')}</i>Поделиться</li><li><i>${ic('<rect x="3.500" y="3.500" width="17" height="17" rx="5"/><path d="M12 8.250v7.500M8.250 12h7.500"/>')}</i>На экран Домой</li></ol></div>
      <button type="button" aria-label="Скрыть">${ic('<path d="M7 7l10 10M17 7L7 17"/>')}</button>`;
    d.querySelector('button').onclick = () => { d.remove(); try { localStorage.setItem('fv.inst', '1'); } catch (e) {} };
    document.querySelector('main').prepend(d);
  }
}
