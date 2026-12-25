(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ru = document.documentElement.lang === 'ru';
  const t = (en, translated) => ru ? translated : en;
  const fmt = value => ru ? value.replace('.', ',') : value;
  const url = new URL(location.href);
  const via = url.searchParams.get('via');
  const langs = [...document.querySelectorAll('.langs a')];
  const canonical = document.querySelector('[rel=canonical]').href;
  if (['telegram', 'youtube', 'community', 'cs2directory', 'reddit'].includes(via)) {
    const store = new URL($('store').href);
    store.searchParams.set('utm_source', via);
    $('store').href = store.href;
    for (const link of document.querySelectorAll('.langs a,.via')) {
      const next = new URL(link.href);
      next.searchParams.set('via', via);
      link.href = next.href;
    }
  }

  const sample = ['0.154','0.156','0.158','0.160','0.162','0.164','0.166','0.168','0.170'];
  const below = $('info').textContent;
  const limitRows = [...$('slots').tBodies[0].rows];
  const outcomeRows = [...$('outcomes').querySelectorAll('tbody tr')];
  const grades = ['FN','MW','FT','WW','BS'];
  const names = t(['Factory New','Minimal Wear','Field-Tested','Well-Worn','Battle-Scarred'],
                  ['Прямо с завода','Немного поношенное','После полевых испытаний','Поношенное','Закалённое в боях']);
  const edges = [.07,.15,.38,.45];
  const scale = 10n ** 12n;
  let multi = false;
  let share = '';
  let sum = null;

  function parse(value) {
    const s = value.trim().replace(',', '.');
    if (!/^(?:0?(?:\.\d{1,12})|1(?:\.0{1,12})?)$/.test(s)) return null;
    const n = s[0] === '1' ? scale : BigInt(s.split('.')[1].padEnd(12,'0'));
    return n >= scale / 10n && n <= scale ? n : null;
  }

  function decimal(n) {
    const digits = (n % scale).toString().padStart(12,'0');
    return String(n / scale) + '.' + digits.slice(0,3) + digits.slice(3).replace(/0+$/, '');
  }

  function splitValues() {
    // Allow decimal commas, and either whitespace or commas between dot-decimal values.
    const raw = $('values').value.trim();
    if (!raw) return [];
    return raw.split(raw.includes('.') ? /[\s,;]+/ : /(?:,\s+|[\s;])+/);
  }

  function wear(value) {
    const i = edges.filter(edge => value >= edge).length;
    const near = edges.some(edge => Math.abs(value - edge) <= 0.0000005);
    return {number:fmt(value.toFixed(6)), label:near ? t('At cutoff','У порога') : names[i],
      code:near ? '≈' : grades[i], color:near ? 'near' : i === 0 ? 'fn' : 'other'};
  }

  function update() {
    $('manual').hidden = true;
    $('paste-hint').textContent = t('Separate nine floats with spaces or line breaks.', 'Введи девять чисел через пробел или с новой строки.');
    const raw = multi ? splitValues() : [$('avg').value];
    let warning = '';
    const floats = raw.map(parse);
    if (multi && floats.length !== 9) {
      warning = t('Enter exactly 9 floats. Current count ', 'Нужно ровно 9 значений. Сейчас введено ') + floats.length + '.';
    } else if (floats.includes(null)) {
      warning = t('Use floats from 0.10 to 1.00 with up to 12 decimal places.', 'Введи float от 0,10 до 1,00, до 12 знаков после запятой.');
    }
    const invalid = Boolean(warning);
    $(multi ? 'values' : 'avg').setAttribute('aria-invalid', String(invalid));
    $('error').hidden = !invalid;
    $('error').textContent = warning;
    $('copy').disabled = invalid;
    $('comparison').hidden = $('outcomes').hidden = invalid;
    if (invalid) {
      sum = null;
      share = '';
    } else {
      sum = multi ? floats.reduce((a,b)=>a+b,0n) : 9n * floats[0];
      share = multi ? '#mp7='+floats.map(decimal).join('_') : '#avg='+decimal(floats[0]);
    }
    for (const link of langs) link.hash = share;
    if (location.protocol === 'https:' || location.protocol === 'http:') {
      const hash = share === '#avg=0.162' ? '' : share;
      if (location.hash !== hash) history.replaceState(null, '', location.pathname + location.search + hash);
    }
    // Rational limit = 0.7 - (sum of nine raw MP7 floats - 0.9) / 0.9.
    // Fixed-point arithmetic keeps 0.170 strictly outside the feasible range.
    const denom = 90n * scale;
    const limit = invalid ? 0n : 153n * scale - 100n * sum;
    const possible = limit > 0n;
    $('slots').hidden = $('margin').hidden = !possible;
    $('info').classList.toggle('warn', !possible);
    $('info').textContent = invalid ? t('Check the MP7 floats to see the limits.', 'Проверь значения MP7, чтобы увидеть пороги.') :
      possible ? below : t('No tenth skin can keep all five outcomes Factory New. Bring the average of the nine MP7s below 0.170.',
      'Уже нельзя получить FN для всех пяти вариантов. Средний float девяти MP7 должен быть ниже 0,170.');
    if (invalid) return;
    if (multi) $('paste-hint').textContent = t('Average float ', 'Средний float ') + fmt(decimal((sum+4n)/9n));
    if (possible) {
      for (const row of limitRows) {
        const lo = BigInt(Math.round(Number(row.dataset.min) * 100));
        const hi = BigInt(Math.round(Number(row.dataset.max) * 100));
        const bound = (lo * denom + limit * (hi - lo)) * scale / (denom * 100n);
        row.cells[2].textContent = bound ? '< ' + fmt(decimal(bound)) : t('At cutoff','У порога');
      }
    }
    const normalized = 0.7 - Number(limit)/Number(denom);
    const means = [(normalized + (.16-.10)/.90) / 10, (normalized + .05/.55) / 10];
    for (const [index,mean] of means.entries()) {
      const id = index ? 'b' : 'a';
      const current = wear(mean);
      $(id).textContent = current.number;
      $('g'+id).textContent = current.label;
      $(id).parentElement.className = current.color;
      for (const row of outcomeRows) {
        const output = wear(mean * Number(row.dataset.max));
        const cell = row.cells[index+1];
        cell.textContent = output.number + ' ' + output.code;
        cell.className = output.color;
      }
    }
  }

  function mode(next) {
    multi = next;
    $('single').setAttribute('aria-pressed', String(!next));
    $('multi').setAttribute('aria-pressed', String(next));
    $('average').hidden = next;
    $('individual').hidden = !next;
    update();
  }

  function restore() {
    const p = new URLSearchParams(location.hash.slice(1));
    const items = p.get('mp7');
    $('avg').value = fmt((p.get('avg') ?? '0.162').slice(0,20));
    $('values').value = (items === null ? sample : items.slice(0,300).split('_')).map(fmt).join(' ');
    mode(items !== null);
  }
  $('single').onclick = () => {
    if (!multi) return;
    if (sum !== null) $('avg').value = fmt(decimal((sum+4n)/9n));
    mode(false);
  };
  $('multi').onclick = () => {
    if (multi) return;
    const previous = splitValues().map(parse);
    if (sum !== null && (previous.length !== 9 || previous.includes(null) ||
        (previous.reduce((a,b)=>a+b,0n)+4n)/9n !== sum/9n)) {
      $('values').value = Array(9).fill(fmt(decimal(sum/9n))).join(' ');
    }
    mode(true);
  };
  for (const id of ['avg','values']) $(id).addEventListener('input', update);
  $('reset').onclick = () => {
    $('avg').value = fmt('0.162');
    $('values').value = sample.map(fmt).join(' ');
    mode(false);
  };
  window.addEventListener('hashchange',() => {
    if (!location.hash || /^#(avg|mp7)=/.test(location.hash)) restore();
  });
  async function copy(value, button, manual) {
    const original = button.textContent;
    const done = t('Link copied','Ссылка скопирована');
    if (!value || original === done) return;
    try {
      await navigator.clipboard.writeText(value);
      manual.hidden = true;
      button.textContent = $('status').textContent = done;
      setTimeout(() => { button.textContent = original; $('status').textContent = ''; }, 1800);
    } catch {
      manual.hidden = false;
      manual.value = value;
      manual.focus();
      manual.select();
    }
  }
  $('copy').onclick = () => share && copy(canonical+share,$('copy').querySelector('span'),$('manual'));
  $('desktop').onclick = () => {
    const link = new URL($('store').href);
    link.searchParams.set('utm_campaign','prisma_'+(ru?'ru':'en')+'_desktop');
    copy(link.href,$('desktop'),$('manual-store'));
  };
  restore();
})();
