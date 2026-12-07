// The book decodes only the current and following spread, keeping page turns light.
(() => {
  const states = [[1]];
  for (let page = 2; page < 66; page += 2) states.push([page, page + 1]);
  states.push([66]);
  const source = page => `assets/journal/page-${String(page).padStart(2, '0')}.webp`;
  const books = new WeakMap();
  window.mountJournals = container => {
    container.querySelectorAll('.journal-book').forEach(book => {
      book.innerHTML = `<div class="book-stage" aria-live="polite"></div>
        <nav class="book-controls" aria-label="Страницы журнала">
          <button type="button" class="book-prev" hidden aria-label="Предыдущий разворот">Назад</button>
          <span class="book-position">1 / 66</span>
          <button type="button" class="book-next" hidden aria-label="Следующий разворот">Листать</button>
        </nav><p class="book-help" role="status">Нажимайте на края страниц или листайте свайпом</p>`;
      const stage = book.querySelector('.book-stage');
      const prev = book.querySelector('.book-prev'), next = book.querySelector('.book-next');
      const label = book.querySelector('.book-position');
      let current = 0, requested = 0, token = 0, active = false, touchX = null, wheel = 0, lastWheel = -Infinity;
      let cache = new Map();
      function load(page) {
        if (cache.has(page)) return cache.get(page);
        const image = new Image(); image.alt = `Страница ${page}`; image.draggable = false;
        image.decoding = 'async'; image.src = source(page);
        const promise = image.decode().then(() => image).catch(error => { cache.delete(page); throw error; });
        cache.set(page, promise);
        return promise;
      }
      async function render(index, direction = 0) {
        const request = ++token;
        requested = Math.max(0, Math.min(states.length - 1, index));
        const target = requested;
        book.setAttribute('aria-busy','true');
        try {
          const images = await Promise.all(states[target].map(load));
          if (request !== token || !book.isConnected) return;
          current = target; stage.replaceChildren(...images);
          stage.classList.toggle('book-cover', images.length === 1);
          label.textContent = `${states[current].join('–')} / 66`;
          prev.disabled = current === 0; next.disabled = current === states.length - 1;
          next.textContent = current === 0 ? 'Листать' : 'Дальше';
          const keep = new Set([...states[current], ...(states[current + 1] || [])]);
          cache = new Map([...cache].filter(([page]) => keep.has(page)));
          (states[current + 1] || []).forEach(page => load(page).catch(() => {}));
        } catch {
          if (request === token) { requested = current; label.textContent = 'Не удалось загрузить разворот. Попробуйте ещё раз.'; }
        } finally { if (request === token) book.removeAttribute('aria-busy'); }
      }
      const turn = d => { book.classList.toggle('show-book-help', false); return render(requested + d, d); };
      prev.onclick = () => turn(-1); next.onclick = () => turn(1);
      stage.onclick = event => { const rect = stage.getBoundingClientRect(); turn(event.clientX < rect.left + rect.width / 2 ? -1 : 1); };
      book.addEventListener('click', e => e.stopPropagation());
      book.addEventListener('keydown', e => {
        if (e.key === 'Escape') return;
        e.stopPropagation();
        if (['ArrowLeft','ArrowRight',' '].includes(e.key)) { e.preventDefault(); turn(e.key === 'ArrowLeft' ? -1 : 1); }
      });
      book.addEventListener('wheel', e => {
        if (e.ctrlKey || e.metaKey) return;
        e.preventDefault(); e.stopPropagation();
        if (performance.now() - lastWheel < 400) return;
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.sign(delta) !== Math.sign(wheel)) wheel = 0;
        wheel += delta;
        if (Math.abs(wheel) >= 70) { turn(Math.sign(wheel)); wheel = 0; lastWheel = performance.now(); }
      }, {passive:false});
      book.addEventListener('touchstart', e => { e.stopPropagation(); touchX = e.touches[0]?.clientX; },{passive:true});
      book.addEventListener('touchmove', e => e.stopPropagation(),{passive:true});
      book.addEventListener('touchend', e => {
        e.stopPropagation(); const delta = touchX - e.changedTouches[0]?.clientX;
        if (Math.abs(delta) > 35) turn(Math.sign(delta)); touchX = null;
      });
      books.set(book, () => { if (!active) { active = true; render(0); book.classList.add('show-book-help'); setTimeout(() => book.classList.toggle('show-book-help', false), 4500); } });
      prev.disabled = true;
      stage.innerHTML = `<img src="${source(1)}" alt="Обложка журнала Сейчас" width="700" height="990" draggable="false">`;
      stage.classList.add('book-cover');
    });
  };
  window.activateJournal = container => container.querySelectorAll('.journal-book').forEach(book => books.get(book)?.());
})();
