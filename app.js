// LADA Azimut · прототип: шапка, 3D-обзор, конфигуратор, кредит, характеристики
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ready = false;
  // смена значения: короткая вспышка текста (цена в конфигураторе, раз в клик)
  const bump = (el, text) => {
    if (el.textContent === text) return;
    el.textContent = text;
    if (!ready || reduce) return;
    el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
  };
  const rub = (n) => Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ') + ' ₽';

  /* шапка */
  const hdr = $('.hdr');
  const onScroll = () => {
    hdr.classList.toggle('is-solid', scrollY > innerHeight * 0.6);
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* Мягкая прокрутка колеса мыши с нативным позиционированием страницы. */
  const scrollMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const desktopWheel = matchMedia('(min-width:761px) and (hover:hover) and (pointer:fine)');
  let scrollFrame = 0;
  let scrollTarget = scrollY;
  let scrollTime = 0;
  let lastScrollPosition = scrollY;

  function stopSmoothScroll() {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
    scrollTarget = scrollY;
  }

  function smoothScrollStep(now) {
    if (document.body.classList.contains('dialog-open')) {
      stopSmoothScroll();
      return;
    }
    const elapsed = Math.min(64, now - scrollTime);
    scrollTime = now;
    const maximum = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    scrollTarget = Math.max(0, Math.min(maximum, scrollTarget));
    const difference = scrollTarget - scrollY;
    const position = Math.abs(difference) < 4 ? scrollTarget : scrollY + difference * (1 - Math.exp(-elapsed / 110));
    window.scrollTo({ top: position, behavior: 'instant' });
    lastScrollPosition = scrollY;
    if (Math.abs(scrollTarget - scrollY) > 1) scrollFrame = requestAnimationFrame(smoothScrollStep);
    else scrollFrame = 0;
  }

  addEventListener('wheel', (event) => {
    if (!desktopWheel.matches || event.defaultPrevented || event.ctrlKey || scrollMotion.matches || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (document.body.classList.contains('dialog-open') || event.target.closest('dialog, input[type="range"]')) {
      stopSmoothScroll();
      return;
    }
    for (let element = event.target; element && element !== document.body; element = element.parentElement) {
      const style = getComputedStyle(element);
      if (/(auto|scroll)/.test(style.overflowY) && element.scrollHeight > element.clientHeight) {
        stopSmoothScroll();
        return;
      }
    }
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (!delta) return;
    event.preventDefault();
    if (!scrollFrame) {
      scrollTarget = scrollY;
      scrollTime = performance.now();
    }
    scrollTarget = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, scrollTarget + delta));
    if (!scrollFrame) scrollFrame = requestAnimationFrame(smoothScrollStep);
  }, { passive: false });
  addEventListener('scroll', () => {
    if (scrollFrame && Math.abs(scrollY - lastScrollPosition) > 2) stopSmoothScroll();
  }, { passive: true });
  ['pointerdown', 'touchstart', 'keydown'].forEach(type => addEventListener(type, stopSmoothScroll, { passive: true }));
  scrollMotion.addEventListener('change', stopSmoothScroll);

  /* ---------- Конфигуратор ---------- */
  // Рекомендованные цены АВТОВАЗа, 01.12.2026
  const PRICES = {
    drive: { mt: 1899000, cvt: 1989000 },
    techno: { mt: 2149000, cvt: 2189000 },
    status: { cvt: 2439000 },
  };
  const TRIM = { drive: 'Драйв', techno: 'Техно', status: 'Статус' };
  const ENG = { mt: '1,6 MT · 120 л. с.', cvt: '1,8 CVT · 132 л. с.' };
  // Цвета с готовыми последовательностями кадров экстерьера.
  const COLORS = [
    { id: 256, name: 'Гоби', hex: '#9a907f', folder: 'gobi' },
    { id: 221, name: 'Ледниковый', hex: '#ecebe6', folder: 'ice' },
    { id: 633, name: 'Борнео', hex: '#5f6266', folder: 'borneo' },
    { id: 672, name: 'Пантера', hex: '#1b1b1d', folder: 'panther' },
    { id: 395, name: 'Серенада', hex: '#3d5876', folder: 'serenada' },
    { id: 393, name: 'Эмеральд', hex: '#3e5a4b', folder: 'emerald' },
    { id: 790, name: 'Кориандр', hex: '#6d5442', folder: 'coriandr' },
    { id: 181, name: 'Фламенко', hex: '#a33a2f', folder: 'flamenko' },
  ];
  const spin = window.mountExteriorSpin($('#cfg-spin'));
  const STYLE = 110000, MOCCA = 30000;
  const st = { trim: 'drive', engine: 'mt', color: COLORS[0], style: false, mocca: false };

  const sw = $('#colors');
  COLORS.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sw'; b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', i === 0); b.setAttribute('aria-label', `${c.name}, код ${c.id}`);
    b.innerHTML = `<i style="background:${c.hex}"></i><span>${c.name}</span>`;
    b.addEventListener('click', () => { st.color = c; $$('.sw', sw).forEach((x) => x.setAttribute('aria-checked', x === b)); render(); });
    sw.appendChild(b);
  });
  sw.setAttribute('role', 'radiogroup'); sw.setAttribute('aria-label', 'Цвет кузова');

  $$('input[name=trim]').forEach((r) => r.addEventListener('change', () => { st.trim = r.value; render(); }));
  $$('input[name=engine]').forEach((r) => r.addEventListener('change', () => { st.engine = r.value; render(); }));
  const iStyle = $('input[name=style]'), iMocca = $('input[name=mocca]');
  iStyle.addEventListener('change', () => { st.style = iStyle.checked; render(); });
  iMocca.addEventListener('change', () => { st.mocca = iMocca.checked; render(); });

  const total = () => PRICES[st.trim][st.engine] + (st.style ? STYLE : 0) + (st.mocca ? MOCCA : 0);

  function render() {
    // правила совместимости
    const mtInput = $('input[name=engine][value=mt]');
    if (st.trim === 'status') { st.engine = 'cvt'; $('input[name=engine][value=cvt]').checked = true; }
    mtInput.disabled = st.trim === 'status';
    $('#engines').hidden = st.trim === 'status';
    $('#engine-note').hidden = st.trim !== 'status';
    const styleOk = st.trim === 'techno', moccaOk = st.trim === 'status';
    if (!styleOk) { st.style = false; iStyle.checked = false; }
    if (!moccaOk) { st.mocca = false; iMocca.checked = false; }
    iStyle.disabled = !styleOk; iMocca.disabled = !moccaOk;
    $('#opt-style').classList.toggle('is-off', !styleOk);
    $('#opt-mocca').classList.toggle('is-off', !moccaOk);

    const blackRoof = st.trim === 'status' || st.style;
    spin.setColor(st.color.folder, st.color.name);
    bump($('#stage-trim'), `${TRIM[st.trim]} · ${st.engine === 'mt' ? '1,6 MT' : '1,8 CVT'}`);
    $('#cfg-color-name').textContent = `${st.color.name} (${st.color.id})`;
    $('#cfg-roof').textContent = blackRoof ? 'чёрная крыша' : 'крыша в цвет кузова';

    const p = total();
    $('#sum-name').textContent = `${TRIM[st.trim]} · ${st.engine === 'mt' ? '1,6 MT' : '1,8 CVT'}`;
    const rows = [
      ['Комплектация', `${TRIM[st.trim]}`],
      ['Двигатель', ENG[st.engine]],
      ['Цвет', st.color.name],
      ['Базовая цена', rub(PRICES[st.trim][st.engine])],
    ];
    if (st.style) rows.push(['Пакет «Стиль»', '+' + rub(STYLE)]);
    if (st.mocca) rows.push(['Салон «Мокка»', '+' + rub(MOCCA)]);
    $('#sum-list').innerHTML = rows.map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join('');
    bump($('#sum-price'), rub(p));
    bump($('#mbar-price'), rub(p));
    bump($('#stage-price'), rub(p));

    // передаём в кредит
    cPrice.value = p;
    calc();
  }

  /* ---------- Кредит ---------- */
  const cPrice = $('#c-price'), cDown = $('#c-down'), cRate = $('#c-rate'), cTrade = $('#c-trade');
  let term = 84;
  const TRADE_IN = 400000; // условная оценка для прототипа
  $$('#c-term .chip').forEach((c) => {
    c.setAttribute('role', 'radio'); c.setAttribute('aria-checked', c.classList.contains('is-on'));
    c.addEventListener('click', () => {
      term = +c.dataset.term;
      $$('#c-term .chip').forEach((x) => { x.classList.toggle('is-on', x === c); x.setAttribute('aria-checked', x === c); });
      calc();
    });
  });
  [cPrice, cDown, cRate, cTrade].forEach((el) => el.addEventListener('input', calc));

  function calc() {
    [cPrice, cDown, cRate].forEach((slider) => {
      const progress = (Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min));
      slider.style.setProperty('--range-fill', `calc(${progress * 100}% + ${10 - progress * 20}px)`);
    });
    const price = +cPrice.value;
    let down = price * (+cDown.value / 100);
    if (cTrade.checked) down += TRADE_IN;
    down = Math.min(down, price);
    const loan = price - down;
    const r = +cRate.value / 100 / 12;
    const pay = loan <= 0 ? 0 : r === 0 ? loan / term : loan * r / (1 - Math.pow(1 + r, -term));
    $('#c-price-out').textContent = rub(price);
    $('#c-down-out').textContent = `${cDown.value}% · ${rub(price * cDown.value / 100)}${cTrade.checked ? ' + трейд-ин' : ''}`;
    $('#c-rate-out').textContent = (+cRate.value).toFixed(1).replace('.', ',') + '%';
    $('#r-pay').textContent = rub(pay);
    $('#r-loan').textContent = rub(loan);
    $('#r-over').textContent = rub(Math.max(0, pay * term - loan));
    const y = term / 12;
    $('#r-term').textContent = `${y} ${y === 1 ? 'год' : y < 5 ? 'года' : 'лет'}`;
    $('#sum-month').textContent = rub(pay);
  }

  /* ---------- Характеристики ---------- */
  $$('[data-spec]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.spec;
    $$('[data-spec]').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', x === b); });
    $$('.specs dd[data-mt]').forEach((d) => { d.textContent = d.dataset[k]; });
  }));

  const specViewTabs = $$('[data-spec-view]');
  function selectSpecView(tab) {
    const changed = tab.getAttribute('aria-selected') !== 'true';
    specViewTabs.forEach((item) => {
      const selected = item === tab;
      item.setAttribute('aria-selected', selected);
      item.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(item.getAttribute('aria-controls'));
      panel.hidden = !selected;
      if (selected && changed && !reduce) {
        panel.getAnimations().forEach(animation => animation.cancel());
        panel.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.23,1,.32,1)' });
        panel.querySelectorAll('.dimension-guides path, .dimension-lines path').forEach((line) => {
          line.getAnimations().forEach(animation => animation.cancel());
          line.animate([{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }], { duration: 1400, easing: 'cubic-bezier(.23,1,.32,1)' });
        });
        const labels = panel.querySelector('.dimension-labels');
        labels.getAnimations().forEach(animation => animation.cancel());
        labels.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 650, fill: 'backwards' });
      }
    });
  }
  specViewTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectSpecView(tab));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      let next = event.key === 'ArrowLeft' ? (index + specViewTabs.length - 1) % specViewTabs.length : (index + 1) % specViewTabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = specViewTabs.length - 1;
      selectSpecView(specViewTabs[next]);
      specViewTabs[next].focus();
    });
  });

  /* ---------- Заявки и тест-драйв ---------- */
  const driveForm = $('#drive-form');
  const leadDialog = $('#lead-dialog');
  const dialogTitle = $('#lead-dialog-title');
  const dialogForm = driveForm.cloneNode(true);
  dialogForm.removeAttribute('id');
  dialogForm.removeAttribute('data-reveal');
  dialogForm.removeAttribute('style');
  dialogForm.classList.add('lead-dialog-form');
  dialogForm.querySelector('.form-ok').removeAttribute('id');
  $('.lead-dialog-content', leadDialog).appendChild(dialogForm);

  function bindLeadForm(form) {
    const phone = $('input[type="tel"]', form);
    const status = $('.form-ok', form);
    status.setAttribute('role', 'status');
    phone.addEventListener('input', () => {
      const digits = phone.value.replace(/\D/g, '');
      phone.setCustomValidity(!phone.value || (digits.length >= 10 && digits.length <= 15) ? '' : 'Введите телефон с кодом страны');
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const digits = phone.value.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) {
        phone.setCustomValidity('Введите телефон с кодом страны');
        phone.reportValidity();
        return;
      }
      status.hidden = false;
    });
  }
  bindLeadForm(driveForm);
  bindLeadForm(dialogForm);

  $$('[data-lead-dialog]').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      if (typeof leadDialog.showModal !== 'function') return;
      event.preventDefault();
      const isDrive = trigger.dataset.leadDialog === 'drive';
      const status = $('.form-ok', dialogForm);
      if (!status.hidden) dialogForm.reset();
      status.hidden = true;
      dialogTitle.textContent = isDrive ? 'Записаться на тест-драйв' : 'Оставить заявку';
      $('button[type="submit"]', dialogForm).textContent = isDrive ? 'Записаться на тест-драйв' : 'Отправить заявку';
      if (!leadDialog.open) {
        leadDialog.showModal();
        $('input[name="name"]', dialogForm).focus({ preventScroll: true });
      }
      document.body.classList.add('dialog-open');
    });
  });
  const compareDialog = $('#compare-dialog');
  $('#compare-open').addEventListener('click', () => {
    compareDialog.showModal();
    document.body.classList.add('dialog-open');
  });

  const creditDialog = $('#credit');
  $$('[data-credit-dialog]').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      event.preventDefault();
      if (!creditDialog.open) creditDialog.showModal();
      document.body.classList.add('dialog-open');
    });
  });
  $('.calc-res a', creditDialog).addEventListener('click', () => creditDialog.close());

  [leadDialog, compareDialog, creditDialog].forEach((dialog) => {
    $('.lead-dialog-close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
        dialog.close();
      }
    });
    dialog.addEventListener('close', () => document.body.classList.remove('dialog-open'));
  });

  render();
  ready = true;

  const statisticCounters = $$('.stats b[data-count]');
  if ('IntersectionObserver' in window && !reduce) {
    const counterObserver = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        counterObserver.unobserve(target);
        const value = Number(target.dataset.count);
        const decimals = (target.dataset.count.split('.')[1] || '').length;
        const suffix = target.dataset.suffix || '';
        const formatter = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
        const start = performance.now();
        function tick(now) {
          const progress = Math.min(1, (now - start) / 2200);
          target.textContent = formatter.format(value * (1 - Math.pow(1 - progress, 3))) + suffix;
          if (progress < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.6 });
    statisticCounters.forEach((counter) => {
      counter.textContent = '0' + (counter.dataset.suffix || '');
      counterObserver.observe(counter);
    });
  }

  /* ---------- Циклические галереи ---------- */
  $$('#comfort, #safety').forEach((gallery) => {
    const isComfort = gallery.classList.contains('comfort-with-film');
    const prefix = isComfort ? 'comfort' : 'safety';
    const windowEl = $('.comfort-window', gallery);
    const track = $('.comfort-track', gallery);
    const originalCards = $$('.comfort-card', track);
    const prev = $(`[data-${prefix}-prev]`, gallery);
    const next = $(`[data-${prefix}-next]`, gallery);
    const dots = $(`.${prefix}-carousel-dots`, gallery);
    if (!windowEl || !track || !next || !dots || originalCards.length < 2) return;

    const total = originalCards.length;
    const cloneCount = 2;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const wrapIndex = value => (value + total) % total;
    originalCards.forEach(card => { $('img', card).draggable = false; });
    function cloneCard(card) {
      const clone = card.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      return clone;
    }
    track.append(...originalCards.slice(0, cloneCount).map(cloneCard));
    track.prepend(...originalCards.slice(-cloneCount).map(cloneCard));
    const cards = $$('.comfort-card', track);
    let index = cloneCount + (isComfort ? 1 : 0);
    let animating = false;
    let animationTimer = 0;
    let pointerStart = null;
    let autoplayTimer = 0;
    let carouselVisible = !('IntersectionObserver' in window);
    const progressRing = $('.comfort-carousel-progress-ring', gallery);
    let progressAnimation = null;
    const dotButtons = [];

    function scheduleAutoplay() {
      clearTimeout(autoplayTimer);
      if (progressAnimation) progressAnimation.cancel();
      if (!isComfort || !carouselVisible || document.hidden || reducedMotion.matches || pointerStart) return;
      if (progressRing && progressRing.animate) {
        progressAnimation = progressRing.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 3000, fill: 'forwards' });
      }
      autoplayTimer = setTimeout(() => {
        goTo(index + 1);
        scheduleAutoplay();
      }, 3000);
    }

    for (let i = 0; i < total; i += 1) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = `${prefix}-carousel-dot`;
      if (!isComfort) dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-label', `Слайд ${i + 1}`);
      dot.addEventListener('click', () => {
        const active = wrapIndex(index - cloneCount);
        // Use the adjacent copy when switching between the first and last slides.
        if (active === total - 1 && i === 0) goTo(index + 1);
        else if (active === 0 && i === total - 1) goTo(index - 1);
        else goTo(cloneCount + i);
      });
      dotButtons.push(dot);
      dots.append(dot);
    }

    function render(instant = false) {
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const cardWidth = parseFloat(getComputedStyle(cards[0]).width) || cards[0].offsetWidth;
      const offset = (windowEl.clientWidth - cardWidth) / 2;
      windowEl.classList.toggle('is-jumping', instant);
      track.style.transition = instant ? 'none' : '';
      track.style.setProperty('transform', `translate3d(${offset - index * (cardWidth + gap)}px,0,0)`, 'important');
      cards.forEach((card, i) => card.classList.toggle('is-focused', i === index));
      const active = wrapIndex(index - cloneCount);
      dotButtons.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === active);
        dot.setAttribute(isComfort ? 'aria-current' : 'aria-selected', String(i === active));
      });
      if (instant) {
        track.getBoundingClientRect();
        windowEl.classList.remove('is-jumping');
      }
    }
    function finishTransition() {
      clearTimeout(animationTimer);
      const normalized = cloneCount + wrapIndex(index - cloneCount);
      if (index !== normalized) {
        index = normalized;
        render(true);
      }
      animating = false;
    }
    function goTo(nextIndex) {
      if (animating || nextIndex === index) return;
      index = nextIndex;
      scheduleAutoplay();
      if (reducedMotion.matches) {
        index = cloneCount + wrapIndex(index - cloneCount);
        render(true);
        return;
      }
      animating = true;
      render();
      animationTimer = setTimeout(finishTransition, 650);
    }
    track.addEventListener('transitionend', event => {
      if (event.target === track && event.propertyName === 'transform') finishTransition();
    });
    if (prev) prev.addEventListener('click', () => goTo(index - 1));
    next.addEventListener('click', () => goTo(index + 1));
    windowEl.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(index - 1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); goTo(index + 1); }
    });
    if (isComfort) {
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(entries => {
          carouselVisible = entries[0].isIntersecting;
          scheduleAutoplay();
        }, { threshold: 0.1 }).observe(windowEl);
      }
      document.addEventListener('visibilitychange', scheduleAutoplay);
      windowEl.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
        pointerStart = { x: event.clientX, y: event.clientY };
        scheduleAutoplay();
        windowEl.setPointerCapture(event.pointerId);
      });
      windowEl.addEventListener('pointerup', event => {
        if (!pointerStart) return;
        const dx = event.clientX - pointerStart.x;
        const dy = event.clientY - pointerStart.y;
        pointerStart = null;
        if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy)) goTo(index + (dx < 0 ? 1 : -1));
        scheduleAutoplay();
      });
      windowEl.addEventListener('pointercancel', () => { pointerStart = null; scheduleAutoplay(); });
    }
    function refreshLayout() {
      finishTransition();
      render(true);
    }
    addEventListener('resize', refreshLayout);
    reducedMotion.addEventListener('change', refreshLayout);
    if (isComfort) reducedMotion.addEventListener('change', scheduleAutoplay);
    render(true);
    scheduleAutoplay();
  });

  const handlingVideo = $('.handling-photo video');
  const handlingPhoto = $('.handling-photo');
  if ('IntersectionObserver' in window && !reduce) {
    handlingPhoto.classList.add('caption-reveal');
    const captionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const visibleHeight = entry.intersectionRect.height;
        const requiredHeight = Math.min(entry.boundingClientRect.height, innerHeight) * 0.98;
        if (entry.isIntersecting && visibleHeight >= requiredHeight) {
          handlingPhoto.classList.add('caption-visible');
          captionObserver.unobserve(handlingPhoto);
        }
      });
    }, { threshold: Array.from({ length: 101 }, (_, index) => index / 100) });
    captionObserver.observe(handlingPhoto);
  }
  handlingVideo.addEventListener('playing', () => {
    handlingVideo.classList.add('has-started');
  }, { once: true });

  /* Видеоролики воспроизводятся без звука при входе в область просмотра. */
  if ('IntersectionObserver' in window && !reduce) {
    const videoObserver = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) {
          target.muted = true;
          target.play().catch(() => {});
        } else {
          target.pause();
        }
      });
    }, { threshold: 0 });
    $$('video[data-play-on-view]').forEach((video) => videoObserver.observe(video));
  }

  /* ---------- Шаговое появление при прокрутке в обе стороны ---------- */
  const targets = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce) {
    const reveal = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add('is-in');
      });
    }, { rootMargin: '0px 0px -5% 0px', threshold: 0.03 });
    // Reset outside a larger observation area so translation cannot trigger a
    // feedback loop at the viewport edge when scrolling in either direction.
    const reset = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) entry.target.classList.remove('is-in');
      });
    }, { rootMargin: '96px 0px', threshold: 0 });
    targets.forEach((target) => {
      reveal.observe(target);
      reset.observe(target);
    });
  } else targets.forEach((t) => t.classList.add('is-in'));

})();
