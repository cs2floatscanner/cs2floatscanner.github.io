/* global floatRanges */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ru = document.documentElement.lang === 'ru';
  const t = (en, translated) => ru ? translated : en;
  const via = new URL(location.href).searchParams.get('via');
  if (['telegram','youtube','cs2directory','community','reddit'].includes(via)) {
    const target = new URL($('store').href);
    target.searchParams.set('utm_source',via);
    $('store').href = target.href;
    for (const link of document.querySelectorAll('.langs a, .prisma-link')) link.search = '?via='+via;
  }
  const bands = [0, .07, .15, .38, .45, 1];
  const names = t(['Factory New', 'Minimal Wear', 'Field-Tested', 'Well-Worn', 'Battle-Scarred'],
                  ['Прямо с завода', 'Немного поношенное', 'После полевых испытаний', 'Поношенное', 'Закалённое в боях']);
  const codes = ['FN','MW','FT','WW','BS'];
  const skin = $('skin'), value = $('value'), slider = $('slider'), suggestions = $('suggestions');
  const display = n => n.toLocaleString(ru ? 'ru' : 'en', {minimumFractionDigits:2, maximumFractionDigits:10});
  const format = n => String(n).replace('.', ru ? ',' : '.');
  const normalize = s => s.toLowerCase().normalize('NFKD').replace(/[^\p{Letter}\p{Number}]/gu, '');
  const index = floatRanges.map(([name, min, max]) => ({name, min, max, key:normalize(name)}));
  const byName = new Map(index.map(item => [item.name, item]));
  const aliases = {азимов:'asiimov', краснаялиния:'redline', редлайн:'redline', фейд:'fade', градиент:'fade',
    дикийогонь:'wildfire', историяодраконе:'dragonlore', керамбит:'karambit',
    карамбит:'karambit', авп:'awp', ак47:'ak47', неоновыйгонщик:'neonrider'};
  const searchKey = text => text.toLowerCase().split(/[\s|]+/).map(part => aliases[normalize(part)] || part).join(' ');
  let matches = [], active = -1, share = null;

  function close() {
    suggestions.hidden = true;
    skin.setAttribute('aria-expanded', 'false');
    skin.removeAttribute('aria-activedescendant');
    active = -1;
  }
  function choose(item) {
    skin.value = item.name;
    close();
    update();
  }
  function suggest() {
    const q = normalize(skin.value);
    const words = (aliases[q] || searchKey(skin.value)).split(/\s+/).map(normalize).filter(Boolean);
    matches = index.filter(item => words.every(word => item.key.includes(word))).slice(0, 12);
    suggestions.replaceChildren();
    if (!matches.length) {
      close();
      return;
    }
    matches.forEach((item, i) => {
      const option = document.createElement('li');
      option.id = 'option-' + i;
      option.setAttribute('role', 'option');
      option.textContent = item.name;
      option.addEventListener('mousedown', event => event.preventDefault());
      option.addEventListener('click', () => choose(item));
      suggestions.append(option);
    });
    active = -1;
    skin.removeAttribute('aria-activedescendant');
    suggestions.hidden = false;
    skin.setAttribute('aria-expanded', 'true');
  }
  skin.addEventListener('input', () => { update(); suggest(); });
  skin.addEventListener('focus', () => skin.select());
  skin.addEventListener('click', () => { if (suggestions.hidden) suggest(); });
  skin.addEventListener('blur', close);
  skin.addEventListener('keydown', event => {
    if (event.key === 'Escape') { close(); return; }
    if (event.key === 'Enter' && !suggestions.hidden) {
      event.preventDefault();
      choose(matches[Math.max(active, 0)]);
      return;
    }
    if (!['ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (suggestions.hidden) suggest();
    if (suggestions.hidden) return;
    const last = matches.length - 1;
    active = event.key === 'ArrowDown' ? (active === last ? 0 : active + 1) : (active <= 0 ? last : active - 1);
    const current = suggestions.children[active];
    for (const option of suggestions.children) option.setAttribute('aria-selected', String(option === current));
    skin.setAttribute('aria-activedescendant', current.id);
    current.scrollIntoView({block:'nearest'});
  });
  $('clear').addEventListener('click', () => {
    skin.value = '';
    close();
    update();
    skin.focus();
  });

  function parse(input) {
    const str = input.trim().replace(',', '.');
    if (!/^(?:0?(?:\.\d{1,16})?|1(?:\.0{1,16})?)$/.test(str) || !str.length) return null;
    return str.startsWith('.') ? '0' + str : str;
  }
  function update() {
    const raw = parse(value.value);
    const n = Number(raw);
    const label = skin.value.trim();
    const labelKey = normalize(label);
    const item = byName.get(label) || (label && index.find(entry => entry.key === labelKey));
    const missing = Boolean(label && !item);
    const min = item?.min ?? 0, max = item?.max ?? 1;
    const grade = n === 1 ? 4 : bands.findIndex(bound => n < bound) - 1;
    const valid = raw !== null && !missing;
    const atLimit = n === max && max < 1;
    const outside = n < min || n > max;
    $('clear').hidden = !label;
    $('manual').hidden = true;
    value.setAttribute('aria-invalid', String(raw === null));
    skin.setAttribute('aria-invalid', String(missing));
    if (raw !== null) slider.value = raw;
    slider.setAttribute('aria-valuetext', raw === null ? slider.value : format(raw));
    $('range').textContent = missing ? '—' : display(min) + ' – ' + display(max);
    const masks = document.querySelector('.limits').children;
    masks[0].style.width = (min * 100) + '%';
    masks[1].style.width = ((1 - max) * 100) + '%';
    [...document.querySelector('.bands').children].forEach((span, i) => {
      span.classList.toggle('off', bands[i+1] <= min || bands[i] >= max);
      span.classList.toggle('current', valid && !outside && !atLimit && grade === i);
    });
    let title, explanation;
    if (raw === null) {
      title = t('Enter a float from 0 to 1', 'Введи float от 0 до 1');
      explanation = t('Use a point or comma, for example 0.105.', 'Подойдут точка или запятая, например 0,105.');
    } else if (missing) {
      title = t('Choose a skin', 'Выбери скин');
      explanation = t('Select a match or clear the name to check wear only.', 'Выбери название из списка или очисти поле для проверки износа.');
    } else if (outside || atLimit) {
      title = atLimit ? t('At the upper limit', 'Верхняя граница') : t('Outside the skin range', 'Вне диапазона скина');
      explanation = atLimit
        ? t('Check the full float. A rounded value can hide a lower number.', 'Проверь полный float. После округления число может выглядеть больше.')
        : n < min ? t(item.name + ' starts at ' + display(min) + '.', 'Минимальный float для ' + item.name + ' — ' + display(min) + '.')
                  : t(item.name + ' ends at ' + display(max) + '.', 'Максимальный float для ' + item.name + ' — ' + display(max) + '.');
    } else {
      title = names[grade] + ' · ' + codes[grade];
      const start = display(Math.max(bands[grade], min));
      const end = display(Math.min(bands[grade+1], max));
      explanation = t('Wear range for this condition is ' + start + ' to ' + end + '.',
                      'Для этого состояния float от ' + start + ' до ' + end + '.');
    }
    $('wear').textContent = title;
    $('wear').className = valid && !outside && !atLimit ? 'c' + grade : 'warning';
    $('reason').textContent = explanation;
    $('copy').disabled = !valid;
    share = null;
    if (valid) {
      const params = new URLSearchParams();
      if (item) params.set('skin', item.name);
      params.set('float', raw);
      share = '#' + params.toString();
    }
    for (const link of document.querySelectorAll('.langs a')) link.hash = share || '';
  }
  function loadExample() {
    close();
    const params = new URLSearchParams(location.hash.slice(1));
    const name = params.get('skin');
    const raw = parse(params.get('float') || '');
    if (raw !== null && (!name || byName.has(name))) {
      skin.value = name || '';
      value.value = format(raw);
    } else {
      skin.value = 'AK-47 | Redline';
      value.value = format('0.105');
    }
    update();
  }
  value.addEventListener('input', update);
  slider.addEventListener('input', () => { value.value = format(slider.value); update(); });
  window.addEventListener('hashchange', loadExample);
  for (const link of document.querySelectorAll('.examples a')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      loadExample();
      value.focus({preventScroll:true});
      value.select();
      document.querySelector('.calculator').scrollIntoView({block:'nearest'});
    });
  }
  async function copy(link, node) {
    if (!link) return;
    const previous = node.textContent;
    const done = t('Link copied', 'Ссылка скопирована');
    if (previous === done) return;
    try {
      await navigator.clipboard.writeText(link);
      $('manual').hidden = true;
      node.textContent = done;
      $('copy-status').textContent = done;
      setTimeout(() => { node.textContent = previous; $('copy-status').textContent = ''; }, 1600);
    } catch {
      const manual = $('manual');
      manual.hidden = false;
      manual.value = link;
      manual.focus();
      manual.select();
    }
  }
  $('copy').addEventListener('click', () => {
    if (share) copy(document.querySelector('link[rel="canonical"]').href + share, $('copy').querySelector('span'));
  });
  $('send-desktop').addEventListener('click', event => {
    const url = new URL($('store').href);
    url.searchParams.set('utm_campaign',url.searchParams.get('utm_campaign')+'_desktop');
    copy(url.href, event.currentTarget);
  });
  loadExample();
})();
