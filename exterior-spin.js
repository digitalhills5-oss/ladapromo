(() => {
  // Angles and object locations from the LADA Azimut exterior showroom.
  const points = [
    { frame: 0, x: 31.08, y: 50.03, image: 'headlights', title: 'Полностью светодиодная оптика' },
    { frame: 0, x: 41.64, y: 57.33, image: 'wheels', title: 'Выбор дисков от практичных 16 до стильных 18-дюймовых' },
    { frame: 0, x: 51.91, y: 58.16, image: 'clearance', title: 'Дорожный просвет 208 мм', description: 'Для уверенного преодоления препятствий' },
    { frame: 0, x: 56.85, y: 42.81, image: 'two-tone', title: 'Двухцветная окраска кузова' },
    { frame: 0, x: 51.15, y: 45.66, image: 'blind-spot', title: 'Система мониторинга слепых зон' },
    { frame: 5, x: 35.31, y: 47.81, image: 'body-structure', title: 'Новая концепция силовой структуры кузова', description: 'Увеличена жесткость кузова на кручение — 4 звезды ARCAP' },
    { frame: 5, x: 55.31, y: 46.98, image: 'high-strength-steel', title: 'Увеличенная применяемость высокопрочных сталей' },
    { frame: 5, x: 54.55, y: 56.15, image: 'corrosion-protection', title: 'Надежная защита от коррозии', description: '100% навесных деталей кузова оцинкованы' },
    { frame: 5, x: 66.77, y: 54.34, image: 'tire-pressure', title: 'Система контроля давления в шинах' },
    { frame: 9, x: 65.11, y: 46.77, image: 'tail-lights', title: 'Задние фонари с динамическими указателями поворота' },
    { frame: 9, x: 69.76, y: 46.42, image: 'trunk', title: 'По-настоящему функциональный багажник:', description: 'Удобные органайзеры и объем 508 л' },
    { frame: 9, x: 69.97, y: 51.28, image: 'camera-washers', title: 'Омыватели передней и задней камер' }
  ];
  const count = 36;
  const wrap = frame => (frame % count + count) % count;

  window.mountExteriorSpin = root => {
    const image = root.querySelector('.cfg-spin-image');
    const surface = root.querySelector('.cfg-spin-surface');
    const status = root.querySelector('.cfg-spin-status');
    const angles = [...root.querySelectorAll('[data-spin-frame]')];
    const hotspots = window.mountViewerHotspots(root, points, 'assets/azimut-exterior-360/hotspots');
    const cache = new Map();
    let folder, name, quality, presented = -1, frame = 0, revision = 0, sequence = 0;
    let visible = false, drag = null;

    function updateHotspots() {
      if (presented !== frame || drag?.moved) return hotspots.hide();
      const imageBounds = image.getBoundingClientRect();
      const bounds = root.getBoundingClientRect();
      hotspots.update(point => {
        if (point.frame !== presented) return null;
        const x = imageBounds.left - bounds.left + imageBounds.width * point.x / 100;
        const y = imageBounds.top - bounds.top + imageBounds.height * point.y / 100;
        return x >= 22 && x <= bounds.width - 22 && y >= 22 && y <= bounds.height - 22 ? { x, y } : null;
      });
    }

    function getQuality() {
      return Math.max(root.clientWidth, root.clientHeight) * 1.25 * devicePixelRatio > 1440 ? 'desktop' : 'mobile';
    }

    function loadFrame(index) {
      const angle = String(index * 10).padStart(3, '0');
      const url = `assets/azimut-exterior-360/${folder}/${quality}/AZIMUT${folder}_day00${angle}.webp`;
      if (!cache.has(url)) {
        const frameImage = new Image();
        const promise = new Promise((resolve, reject) => {
          frameImage.onload = () => resolve(frameImage);
          frameImage.onerror = () => { cache.delete(url); reject(new Error(url)); };
          frameImage.src = url;
        });
        cache.set(url, promise);
      }
      return cache.get(url);
    }

    function preload() {
      if (!visible || !folder) return;
      const version = ++sequence;
      const ordered = Array.from({ length: count }, (_, i) => wrap(frame + (i % 2 ? -(i + 1) / 2 : i / 2)));
      let next = 0;
      async function worker() {
        while (version === sequence && next < ordered.length) {
          try { await loadFrame(ordered[next++]); } catch { /* Retry a missing frame when requested. */ }
        }
      }
      for (let i = 0; i < 3; i++) worker();
    }

    async function showFrame(index) {
      frame = wrap(index);
      const requested = frame;
      const version = ++revision;
      hotspots.hide();
      status.hidden = true;
      angles.forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.spinFrame) === frame));
      try {
        const loaded = await loadFrame(requested);
        if (version !== revision) return;
        image.src = loaded.src;
        image.alt = `LADA Azimut, ${name}`;
        presented = requested;
        updateHotspots();
      } catch {
        if (version !== revision) return;
        presented = -1;
        status.textContent = 'Не удалось загрузить ракурс. Попробуйте повернуть автомобиль ещё раз.';
        status.hidden = false;
      }
    }

    function setColor(nextFolder, nextName) {
      const nextQuality = getQuality();
      if (folder === nextFolder && quality === nextQuality) return;
      folder = nextFolder;
      name = nextName;
      quality = nextQuality;
      presented = -1;
      cache.clear();
      showFrame(frame);
      preload();
    }

    surface.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      hotspots.close();
      drag = { id: event.pointerId, x: event.clientX, frame, moved: false };
      surface.setPointerCapture(event.pointerId);
    });
    surface.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 5) return;
      drag.moved = true;
      root.classList.add('is-dragging');
      const next = wrap(drag.frame - Math.round(dx / Math.max(12, root.clientWidth / count)));
      if (next !== frame) showFrame(next);
      else hotspots.hide();
    });
    function endDrag(event) {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      root.classList.remove('is-dragging');
      updateHotspots();
    }
    surface.addEventListener('pointerup', endDrag);
    surface.addEventListener('pointercancel', endDrag);
    surface.addEventListener('lostpointercapture', endDrag);
    surface.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home') return;
      event.preventDefault();
      showFrame(event.key === 'Home' ? 0 : frame + (event.key === 'ArrowRight' ? 1 : -1));
    });
    angles.forEach(button => button.addEventListener('click', () => showFrame(Number(button.dataset.spinFrame))));
    root.querySelectorAll('[data-spin-step]').forEach(button => button.addEventListener('click', () => showFrame(frame + Number(button.dataset.spinStep))));
    new ResizeObserver(() => {
      if (folder && quality !== getQuality()) setColor(folder, name);
      else updateHotspots();
    }).observe(root);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) preload();
      else sequence++;
    }, { rootMargin: '250px' }).observe(root);
    return { setColor };
  };
})();
