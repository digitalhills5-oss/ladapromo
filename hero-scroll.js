// LADA Azimut: an image sequence scrubbed by the document's native scroll position.
(() => {
  const root = document.querySelector('.hero-scroll');
  if (!root) return;

  const stage = root.querySelector('.hero-scroll-stage');
  const media = root.querySelector('.hero-scroll-media');
  const wordmark = root.querySelector('.hero-wordmark');
  const canvas = root.querySelector('canvas');
  const context = canvas.getContext('2d', { alpha: false });
  const fallback = root.querySelector('.hero-scroll-fallback');
  const narrative = root.querySelector('.hero-narrative');
  const scenes = [...root.querySelectorAll('[data-hero-scene]')];
  const manifest = root.querySelector('.hero-manifest');
  const sentences = [...root.querySelectorAll('[data-hero-sentence]')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width:760px)');
  const frameCount = 179;
  const assembledCarFrame = 54;
  const handling = document.querySelector('#handling');
  const handlingLayout = handling.querySelector('.handling-layout');
  const handlingPhoto = handling.querySelector('.handling-photo');
  const cache = new Map();
  let animationFrame = 0;
  let requestVersion = 0;
  let requestedKey = '';
  let previousIndex = 0;
  let currentImage = null;
  let preloadVersion = 0;
  const loader = document.querySelector('.page-loader');
  const loaderProgress = loader.querySelector('.page-loader-progress span');
  const loaderPercent = loader.querySelector('.page-loader-percent');
  const lowPower = (navigator.deviceMemory && navigator.deviceMemory <= 4)
    || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)
    || navigator.connection?.saveData;
  const maxCache = lowPower ? 14 : 20;
  const preloadConcurrency = lowPower ? 2 : 3;
  const backgroundLimit = lowPower ? 24 : frameCount;

  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => {
    const progress = clamp(value);
    return progress * progress * (3 - 2 * progress);
  };
  const quality = () => mobile.matches ? 'mobile' : 'desktop';
  const frameURL = index => `assets/hero-sequence/${quality()}/${String(index).padStart(3, '0')}.webp`;

  function loadFrame(index) {
    const url = frameURL(index);
    if (cache.has(url)) {
      const promise = cache.get(url);
      cache.delete(url);
      cache.set(url, promise);
      return promise;
    }
    const image = new Image();
    image.decoding = 'async';
    const promise = new Promise((resolve, reject) => {
      image.onload = async () => {
        try { await image.decode(); } catch {}
        resolve(image);
      };
      image.onerror = () => {
        cache.delete(url);
        reject(new Error('Hero frame unavailable'));
      };
      image.src = url;
    });
    cache.set(url, promise);
    // Keep only nearby decoded frames, especially on mobile devices.
    while (cache.size > maxCache) cache.delete(cache.keys().next().value);
    return promise;
  }

  async function preloadHero() {
    const version = ++preloadVersion;
    if (reducedMotion.matches || !context) {
      document.documentElement.classList.remove('is-loading');
      return;
    }
    const critical = Math.min(frameCount, lowPower ? 4 : 8);
    let completed = 0;
    let next = 0;
    async function loadNext(limit) {
      while (next < limit && version === preloadVersion) {
        const index = next++;
        try { await loadFrame(index); } catch {}
        completed++;
        loaderProgress.style.transform = `scaleX(${completed / critical})`;
        loaderPercent.textContent = `${Math.round(completed / critical * 100)}%`;
      }
    }
    await Promise.all(Array.from({ length: Math.min(preloadConcurrency, critical) }, () => loadNext(critical)));
    if (version !== preloadVersion) return;
    document.documentElement.classList.remove('is-loading');
    const continueLoading = async () => {
      while (next < backgroundLimit && version === preloadVersion) {
        const batchEnd = Math.min(backgroundLimit, next + preloadConcurrency);
        await Promise.all(Array.from({ length: batchEnd - next }, () => loadNext(batchEnd)));
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    };
    (window.requestIdleCallback || setTimeout)(continueLoading, 120);
  }

  function paint(image) {
    if (!context) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    const width = Math.round(stage.clientWidth * ratio);
    const height = Math.round(stage.clientHeight * ratio);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const drawnWidth = image.naturalWidth * scale;
    const drawnHeight = image.naturalHeight * scale;
    context.drawImage(image, (width - drawnWidth) / 2, (height - drawnHeight) / 2, drawnWidth, drawnHeight);
    root.classList.add('has-frames');
  }

  async function showFrame(index) {
    const key = frameURL(index);
    if (key === requestedKey) {
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      const resized = canvas.width !== Math.round(stage.clientWidth * ratio) || canvas.height !== Math.round(stage.clientHeight * ratio);
      if (currentImage && resized) paint(currentImage);
      return;
    }
    requestedKey = key;
    const version = ++requestVersion;
    const direction = index >= previousIndex ? 1 : -1;
    previousIndex = index;
    const pending = loadFrame(index);
    // Preload in both directions so reversing the scroll remains responsive.
    for (let distance = 1; distance <= (lowPower ? 2 : 3); distance++) {
      const ahead = index + direction * distance;
      const behind = index - direction * distance;
      if (ahead >= 0 && ahead < frameCount) loadFrame(ahead).catch(() => {});
      if (behind >= 0 && behind < frameCount) loadFrame(behind).catch(() => {});
    }
    try {
      const image = await pending;
      if (version !== requestVersion) return;
      currentImage = image;
      paint(image);
    } catch {
      if (version === requestVersion) requestedKey = '';
    }
  }

  function update() {
    animationFrame = 0;
    const reduced = reducedMotion.matches || !context;
    root.classList.toggle('is-reduced', reduced);
    if (reduced) {
      stage.style.transform = '';
      stage.style.visibility = '';
      media.style.opacity = '1';
      wordmark.style.opacity = '1';
      root.classList.remove('is-final-frame');
      handlingPhoto.style.removeProperty('--handling-width');
      handlingPhoto.style.removeProperty('--handling-shadow');
      narrative.removeAttribute('aria-hidden');
      manifest.removeAttribute('aria-hidden');
      manifest.style.opacity = '1';
      scenes.forEach((scene, index) => {
        scene.style.opacity = index === 0 ? '1' : '0';
        scene.style.transform = 'none';
        scene.setAttribute('aria-hidden', index !== 0);
      });
      sentences.forEach(sentence => {
        sentence.style.opacity = '1';
        sentence.style.filter = 'none';
      });
      return;
    }

    const rootBounds = root.getBoundingClientRect();
    const height = stage.clientHeight;
    const handlingEntry = clamp((height - handling.getBoundingClientRect().top) / height);
    handlingPhoto.style.setProperty('--handling-shadow', 1 - ease(handlingEntry / 0.5));
    const overlap = Math.max(0, Math.min(height * 0.5, height - rootBounds.bottom));
    stage.style.transform = `translateY(${overlap}px)`;
    stage.style.visibility = handlingEntry >= 0.5 ? 'hidden' : 'visible';

    // Keep the video full bleed through 10% of the viewport, then ease to
    // the regular content width by the time its top reaches the midpoint.
    const widthProgress = ease((handlingEntry - 0.1) / 0.4);
    const viewport = document.documentElement.clientWidth;
    const content = handlingLayout.clientWidth;
    handlingPhoto.style.setProperty('--handling-width', `${viewport + (content - viewport) * widthProgress}px`);

    const screens = Math.max(0, -rootBounds.top / height);
    // Traverse the full sequence before the earlier manifest reveal.
    const filmLength = 3.6;
    const filmProgress = clamp(screens / filmLength);
    const framePosition = filmProgress * (frameCount - 1);
    const index = Math.round(framePosition);
    root.classList.toggle('is-final-frame', filmProgress === 1);
    wordmark.style.opacity = 1 - ease((framePosition - 34) / (assembledCarFrame - 34));

    scenes.forEach((scene, sceneIndex) => {
      const start = sceneIndex / scenes.length;
      const end = (sceneIndex + 1) / scenes.length;
      const enter = sceneIndex === 0 ? 1 : ease((filmProgress - start + 0.025) / 0.05);
      const leave = 1 - ease((filmProgress - end + 0.05) / 0.05);
      const opacity = enter * leave;
      scene.style.opacity = opacity;
      scene.style.transform = `translateY(${(1 - opacity) * 18}px)`;
      scene.setAttribute('aria-hidden', opacity < 0.5);
    });
    narrative.setAttribute('aria-hidden', screens >= filmLength);

    const manifestStart = filmLength + 0.36;
    const manifestProgress = clamp((screens - manifestStart) / 1.35);
    // Let the final frame dissolve into the stage background before revealing the text.
    const mediaOpacity = 1 - ease((screens - filmLength) / 0.3);
    media.style.opacity = mediaOpacity;
    if (mediaOpacity > 0) showFrame(index);

    const exitProgress = ease(handlingEntry / 0.5);
    manifest.style.opacity = screens >= manifestStart ? 1 - exitProgress : '0';
    manifest.setAttribute('aria-hidden', screens < manifestStart || exitProgress === 1);
    sentences.forEach((sentence, sentenceIndex) => {
      const progress = ease(manifestProgress * sentences.length - sentenceIndex);
      sentence.style.opacity = progress;
      sentence.style.filter = `blur(${(1 - progress) * 12}px)`;
    });
  }

  function queueUpdate() {
    if (!animationFrame) animationFrame = requestAnimationFrame(update);
  }

  function changeQuality() {
    requestVersion++;
    requestedKey = '';
    currentImage = null;
    cache.clear();
    fallback.src = frameURL(0);
    if (document.documentElement.classList.contains('is-loading')) preloadHero();
    queueUpdate();
  }

  addEventListener('scroll', queueUpdate, { passive: true });
  addEventListener('resize', queueUpdate);
  new ResizeObserver(queueUpdate).observe(stage);
  mobile.addEventListener('change', changeQuality);
  reducedMotion.addEventListener('change', () => {
    requestedKey = '';
    queueUpdate();
  });
  fallback.src = frameURL(0);
  preloadHero();
  update();
})();
