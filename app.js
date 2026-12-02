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
  const onScroll = () => hdr.classList.toggle('is-solid', scrollY > innerHeight * 0.6);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- 3D-обзор ---------- */
  const stage = $('#v3-stage');
  const frames = $$('.v3-frame', stage);
  const hots = $$('.hot', stage);
  const range = $('#v3-range');
  const pano = $('.v3-pano', stage);
  let angle = 0, mode = 'ext', panoX = 0;
  const setAngle = (a) => {
    angle = (a + frames.length) % frames.length;
    frames.forEach((f, i) => f.classList.toggle('is-on', i === angle));
    hots.forEach((h) => h.classList.toggle('is-on', +h.dataset.hotAngle === angle));
    range.value = angle;
  };
  setAngle(0);
  range.addEventListener('input', () => setAngle(+range.value));
  let dragX = null, acc = 0;
  stage.addEventListener('pointerdown', (e) => { if (e.target.closest('.hot')) return; dragX = e.clientX; acc = 0; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    const dx = e.clientX - dragX; dragX = e.clientX;
    if (mode === 'int') { panoX += dx; pano.style.backgroundPosition = `${panoX}px 50%`; return; }
    acc += dx;
    if (Math.abs(acc) > 90) { setAngle(angle + (acc < 0 ? 1 : -1)); acc = 0; }
  });
  stage.addEventListener('pointerup', () => { dragX = null; });
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { mode === 'int' ? (panoX -= 60, pano.style.backgroundPosition = `${panoX}px 50%`) : setAngle(angle + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { mode === 'int' ? (panoX += 60, pano.style.backgroundPosition = `${panoX}px 50%`) : setAngle(angle - 1); e.preventDefault(); }
  });
  $$('[data-v3]').forEach((b) => b.addEventListener('click', () => {
    mode = b.dataset.v3;
    $$('[data-v3]').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', x === b); });
    $$('[data-v3-pane]').forEach((p) => p.classList.toggle('is-on', p.dataset.v3Pane === mode));
    range.disabled = mode === 'int';
  }));

  /* ---------- Конфигуратор ---------- */
  // Рекомендованные цены АВТОВАЗа, 01.12.2026
  const PRICES = {
    drive: { mt: 1899000, cvt: 1989000 },
    techno: { mt: 2149000, cvt: 2189000 },
    status: { cvt: 2439000 },
  };
  const TRIM = { drive: 'Драйв', techno: 'Техно', status: 'Статус' };
  const ENG = { mt: '1,6 MT · 120 л. с.', cvt: '1,8 CVT · 132 л. с.' };
  // Цвета кузова (каталог дилеров). filter — грубая перекраска фото «Гоби» для прототипа
  const COLORS = [
    { id: 256, name: 'Гоби', hex: '#9a907f', f: 'none' },
    { id: 221, name: 'Ледниковый', hex: '#ecebe6', f: 'grayscale(1) brightness(1.55) contrast(.9)' },
    { id: 691, name: 'Платина', hex: '#b9bcbf', f: 'grayscale(1) brightness(1.25)' },
    { id: 633, name: 'Борнео', hex: '#5f6266', f: 'grayscale(1) brightness(.85)' },
    { id: 672, name: 'Пантера', hex: '#1b1b1d', f: 'grayscale(1) brightness(.55) contrast(1.2)' },
    { id: 395, name: 'Серенада', hex: '#3d5876', f: 'sepia(.4) hue-rotate(170deg) saturate(2.2) brightness(.85)' },
    { id: 393, name: 'Эмеральд', hex: '#3e5a4b', f: 'sepia(.5) hue-rotate(90deg) saturate(1.8) brightness(.8)' },
    { id: 790, name: 'Кориандр', hex: '#6d5442', f: 'sepia(.6) saturate(1.6) brightness(.75)' },
    { id: 181, name: 'Фламенко', hex: '#a33a2f', f: 'sepia(1) hue-rotate(-40deg) saturate(4) brightness(.8)' },
  ];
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
    $('#engine-note').hidden = st.trim !== 'status';
    const styleOk = st.trim === 'techno', moccaOk = st.trim === 'status';
    if (!styleOk) { st.style = false; iStyle.checked = false; }
    if (!moccaOk) { st.mocca = false; iMocca.checked = false; }
    iStyle.disabled = !styleOk; iMocca.disabled = !moccaOk;
    $('#opt-style').classList.toggle('is-off', !styleOk);
    $('#opt-mocca').classList.toggle('is-off', !moccaOk);

    const blackRoof = st.trim === 'status' || st.style;
    // фото слева меняется по комплектации; при «Мокке» показываем салон
    const shot = st.mocca ? 'mocca' : st.trim;
    $$('.cfg-shot').forEach((im) => {
      const on = im.dataset.shot === shot;
      im.classList.toggle('is-on', on);
      im.style.filter = im.dataset.shot === 'mocca' ? 'none' : st.color.f;
    });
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
    $('#c-price-hint').textContent = `Подставлена из конфигуратора: ${TRIM[st.trim]} · ${st.engine === 'mt' ? '1,6 MT' : '1,8 CVT'}${st.style ? ' · «Стиль»' : ''}${st.mocca ? ' · «Мокка»' : ''}`;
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
  cPrice.addEventListener('input', () => { $('#c-price-hint').textContent = 'Задана вручную'; });

  function calc() {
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

  /* ---------- Тест-драйв ---------- */
  $('#drive-form').addEventListener('submit', (e) => { e.preventDefault(); $('#form-ok').hidden = false; });

  render();
  ready = true;

  /* ---------- Появление при прокрутке: один раз ---------- */
  const targets = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    targets.forEach((t) => io.observe(t));
  } else targets.forEach((t) => t.classList.add('is-in'));

  /* подсказка 3D гаснет после первого касания */
  stage.addEventListener('pointerdown', () => $('.v3-hint').classList.add('is-gone'), { once: true });
})();
