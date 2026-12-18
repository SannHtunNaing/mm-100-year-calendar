(function () {
  'use strict';

  const START_YEAR = 1976;
  const END_YEAR = 2075;
  const STORAGE_KEY = 'mm_100yr_planner_v4';
  const THEMES = ['paper', 'sage', 'slate', 'night'];

  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_FULL = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const MM_MONTH_NAMES = [
    'တန်ခူး', 'ကဆုန်', 'နယုန်', 'ဝါဆို', 'ဝါခေါင်', 'တော်သလင်း',
    'သီတင်းကျွတ်', 'တန်ဆောင်မုန်း', 'နတ်တော်', 'ပြာသို', 'တပို့တွဲ', 'တပေါင်း'
  ];
  const GREGORIAN_TO_MM_MONTH_HINT = {
    0: 'ပြာသို / တပို့တွဲ', 1: 'တပို့တွဲ / တပေါင်း', 2: 'တပေါင်း / တန်ခူး', 3: 'တန်ခူး / ကဆုန်',
    4: 'ကဆုန် / နယုန်', 5: 'နယုန် / ဝါဆို', 6: 'ဝါဆို / ဝါခေါင်', 7: 'ဝါခေါင် / တော်သလင်း',
    8: 'တော်သလင်း / သီတင်းကျွတ်', 9: 'သီတင်းကျွတ် / တန်ဆောင်မုန်း', 10: 'တန်ဆောင်မုန်း / နတ်တော်',
    11: 'နတ်တော် / ပြာသို'
  };
  const MM_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];

  const FIXED_MYANMAR_HOLIDAYS = {
    '01-01': [{ en: "New Year's Day", mm: 'နှစ်သစ်ကူးနေ့', isHoliday: true }],
    '01-02': [{ en: "New Year's Holiday", mm: 'နှစ်သစ်ကူးရုံးပိတ်ရက်', isHoliday: true }],
    '01-04': [{ en: 'Independence Day', mm: 'လွတ်လပ်ရေးနေ့', isHoliday: true }],
    '02-12': [{ en: 'Union Day', mm: 'ပြည်ထောင်စုနေ့', isHoliday: true }],
    '03-02': [{ en: "Peasants' Day", mm: 'တောင်သူလယ်သမားနေ့', isHoliday: true }],
    '03-27': [{ en: 'Armed Forces Day', mm: 'တပ်မတော်နေ့', isHoliday: true }],
    '05-01': [{ en: 'Labour Day', mm: 'အလုပ်သမားနေ့', isHoliday: true }],
    '07-19': [{ en: "Martyrs' Day", mm: 'အာဇာနည်နေ့', isHoliday: true }],
    '12-04': [{ en: 'National Day', mm: 'အမျိုးသားနေ့', isHoliday: true }],
    '12-25': [{ en: 'Christmas Day', mm: 'ခရစ္စမတ်နေ့', isHoliday: true }]
  };

  const YEAR_OVERRIDES = {
    '2026-04-11': [{ en: 'Maha Thingyan (Eve)', mm: 'မဟာသင်္ကြန်အကြိုနေ့', isHoliday: true }],
    '2026-04-17': [{ en: 'Myanmar New Year', mm: 'နှစ်ဆန်းတစ်ရက်နေ့', isHoliday: true }],
    '2026-10-27': [{ en: 'Thadingyut Holiday', mm: 'သီတင်းကျွတ်ရုံးပိတ်ရက်', isHoliday: true }],
    '2026-11-23': [{ en: 'Tazaungmone Holiday', mm: 'တန်ဆောင်တိုင်ရုံးပိတ်ရက်', isHoliday: true }]
  };

  const COLOR_PALETTE = [
    { id: 'indigo', label: 'Indigo', bg: 'bg-indigo-600', swatch: '#4f46e5' },
    { id: 'emerald', label: 'Emerald', bg: 'bg-emerald-600', swatch: '#059669' },
    { id: 'amber', label: 'Amber', bg: 'bg-amber-600', swatch: '#d97706' },
    { id: 'rose', label: 'Rose', bg: 'bg-rose-600', swatch: '#e11d48' },
    { id: 'sky', label: 'Sky', bg: 'bg-sky-600', swatch: '#0284c7' },
    { id: 'violet', label: 'Violet', bg: 'bg-violet-600', swatch: '#7c3aed' },
    { id: 'slate', label: 'Slate', bg: 'bg-slate-700', swatch: '#334155' }
  ];

  const SYNODIC_MONTH = 29.530588853;
  const REF_NEW_MOON_UTC = Date.UTC(2026, 0, 19, 4, 52, 0);

  let state = loadState();
  let activeModalDateStr = null;
  let draftNoteItems = [];
  let toastTimer = null;

  function applyTheme(themeName) {
    const valid = THEMES.includes(themeName) ? themeName : 'paper';
    state.theme = valid;
    document.body.setAttribute('data-theme', valid);
    document.querySelectorAll('#themeSwitcher .theme-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.themeOpt === valid);
    });
  }

  function getColorMeta(id) {
    return COLOR_PALETTE.find((c) => c.id === id) || COLOR_PALETTE[0];
  }

  function getDragonHeadDirection(mmMonthIdx) {
    const q = Math.floor(mmMonthIdx / 3) % 4;
    if (q === 0) return { short: 'မြောက်', full: 'နဂါးခေါင်း - မြောက် (North)' };
    if (q === 1) return { short: 'အရှေ့', full: 'နဂါးခေါင်း - အရှေ့ (East)' };
    if (q === 2) return { short: 'တောင်', full: 'နဂါးခေါင်း - တောင် (South)' };
    return { short: 'အနောက်', full: 'နဂါးခေါင်း - အနောက် (West)' };
  }

  function computeMyanmarAstro(year, monthIndex, day) {
    const utcNoon = Date.UTC(year, monthIndex, day, 12, 0, 0);
    const daysDiff = (utcNoon - REF_NEW_MOON_UTC) / 86400000;
    const cyclePos = ((daysDiff % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
    const lunarDay = Math.min(30, Math.max(1, Math.floor(cyclePos) + 1));
    const cycleIndex = Math.floor(daysDiff / SYNODIC_MONTH);
    const mmMonthIdx = (((cycleIndex + 9) % 12) + 12) % 12;
    const mmMonthName = MM_MONTH_NAMES[mmMonthIdx];

    let phaseLabel = '';
    let isFullMoon = false;
    let isNewMoon = false;
    let isSabbath = false;

    if (lunarDay <= 14) {
      phaseLabel = `${mmMonthName} လဆန်း ${lunarDay} ရက်`;
      if (lunarDay === 8 || lunarDay === 14) isSabbath = true;
    } else if (lunarDay === 15) {
      phaseLabel = `${mmMonthName} လပြည့်နေ့`;
      isFullMoon = true;
      isSabbath = true;
    } else if (lunarDay <= 29) {
      const waningDay = lunarDay - 15;
      phaseLabel = `${mmMonthName} လဆုတ် ${waningDay} ရက်`;
      if (waningDay === 8 || waningDay === 14) isSabbath = true;
    } else {
      phaseLabel = `${mmMonthName} လကွယ်နေ့`;
      isNewMoon = true;
      isSabbath = true;
    }

    return {
      lunarDay, mmMonthIdx, mmMonthName, phaseLabel,
      isFullMoon, isNewMoon, isSabbath,
      dragon: getDragonHeadDirection(mmMonthIdx)
    };
  }

  function getDefaultState() {
    return {
      currentYear: 2026,
      currentMonth: 10,
      theme: 'paper',
      useMmDigits: false,
      showMmMonths: true,
      showAstro: true,
      todosByMonth: {},
      daysByDate: {},
      customHolidaysByDate: {}
    };
  }

  function normalizeDayData(raw) {
    if (!raw) return { noteItems: [], highlight: 'none', ticked: false };
    if (Array.isArray(raw.noteItems)) {
      return {
        noteItems: raw.noteItems.filter((x) => x && typeof x.text === 'string'),
        highlight: raw.highlight || 'none',
        ticked: Boolean(raw.ticked)
      };
    }
    return { noteItems: [], highlight: raw.highlight || 'none', ticked: Boolean(raw.ticked) };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return getDefaultState();
      const parsed = JSON.parse(raw);
      return {
        ...getDefaultState(),
        ...parsed,
        todosByMonth: parsed.todosByMonth || {},
        daysByDate: parsed.daysByDate || {},
        customHolidaysByDate: parsed.customHolidaysByDate || {}
      };
    } catch {
      return getDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function makeDateKey(y, m, d) { return `${y}-${pad2(m + 1)}-${pad2(d)}`; }
  function getMonthKey(y, m) { return `${y}-${pad2(m + 1)}`; }
  function formatNumber(n) {
    const s = String(n);
    return state.useMmDigits ? s.replace(/\d/g, (d) => MM_DIGITS[Number(d)]) : s;
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg, type = 'info') {
    const el = document.getElementById('statusToast');
    document.getElementById('statusToastText').textContent = msg;
    el.className = 'no-print rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium shadow-sm border flex items-center justify-between ' +
      (type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' :
       type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
       'bg-amber-50 border-amber-200 text-amber-900');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function getEntriesForDate(y, m, d) {
    const key = makeDateKey(y, m, d);
    const mmdd = `${pad2(m + 1)}-${pad2(d)}`;
    return [
      ...(FIXED_MYANMAR_HOLIDAYS[mmdd] || []),
      ...(YEAR_OVERRIDES[key] || []),
      ...(state.customHolidaysByDate[key] || [])
    ];
  }

  function populateSelectors() {
    const mSel = document.getElementById('monthSelect');
    const ySel = document.getElementById('yearSelect');
    mSel.innerHTML = MONTHS_FULL.map((name, i) => `<option value="${i}">${MONTHS_SHORT[i]} - ${name}</option>`).join('');
    ySel.innerHTML = Array.from({ length: END_YEAR - START_YEAR + 1 }, (_, i) => START_YEAR + i)
      .map((y) => `<option value="${y}">${y}</option>`).join('');
    document.getElementById('spanLabel').textContent = `${START_YEAR} - ${END_YEAR}`;
  }

  function renderTodosAndSummary() {
    const mKey = getMonthKey(state.currentYear, state.currentMonth);
    const todos = state.todosByMonth[mKey] || [];
    const listEl = document.getElementById('todoList');
    document.getElementById('todoEmptyHint').classList.toggle('hidden', todos.length > 0);
    listEl.innerHTML = '';

    todos.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'flex items-center justify-between gap-2 py-1.5 px-1 text-xs sm:text-sm min-h-[34px]';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(item.done);
      cb.className = 'w-4 h-4 rounded accent-[#d95b26] cursor-pointer';
      cb.addEventListener('change', () => { item.done = cb.checked; saveState(); renderTodosAndSummary(); });

      const span = document.createElement('span');
      span.textContent = item.text;
      span.className = item.done ? 'line-through opacity-50 flex-1' : 'flex-1';

      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = 'x';
      del.className = 'theme-muted hover:text-rose-600 font-bold px-1.5 cursor-pointer';
      del.addEventListener('click', () => {
        state.todosByMonth[mKey] = todos.filter((t) => t.id !== item.id);
        saveState();
        renderTodosAndSummary();
      });

      const left = document.createElement('div');
      left.className = 'flex items-center gap-2 flex-1 min-w-0';
      left.append(cb, span);
      li.append(left, del);
      listEl.appendChild(li);
    });

    const daysInMonth = new Date(state.currentYear, state.currentMonth + 1, 0).getDate();
    let ticked = 0;
    const rows = [];
    for (let d = 1; d <= daysInMonth; d++) {
      if (normalizeDayData(state.daysByDate[makeDateKey(state.currentYear, state.currentMonth, d)]).ticked) ticked++;
      const astro = computeMyanmarAstro(state.currentYear, state.currentMonth, d);
      getEntriesForDate(state.currentYear, state.currentMonth, d).forEach((e) => {
        rows.push({ day: d, label: e.mm || e.en, isHoliday: e.isHoliday });
      });
      if (state.showAstro && (astro.isFullMoon || astro.isNewMoon || astro.isSabbath)) {
        rows.push({ day: d, label: astro.phaseLabel, isHoliday: false });
      }
    }

    document.getElementById('monthSummaryBadge').textContent =
      `${ticked} ticked · ${todos.filter((t) => t.done).length}/${todos.length} to-do`;
    document.getElementById('holidayCountBadge').textContent = String(rows.length);
    document.getElementById('monthHolidayList').innerHTML = rows.length
      ? rows.map((r) => `<li class="p-1.5 rounded-lg theme-card border theme-border font-mm"><strong>${MONTHS_SHORT[state.currentMonth]} ${formatNumber(r.day)}:</strong> <span class="${r.isHoliday ? 'text-coral-600 font-semibold' : ''}">${escapeHtml(r.label)}</span></li>`).join('')
      : '<li class="theme-muted italic">No holidays listed for this month.</li>';
  }

  function renderCalendarGrid() {
    const grid = document.getElementById('calendarGrid');
    grid.innerHTML = '';
    const y = state.currentYear;
    const m = state.currentMonth;
    const firstDow = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const now = new Date();
    const isRealMonth = now.getFullYear() === y && now.getMonth() === m;

    for (let i = 0; i < firstDow; i++) {
      const blank = document.createElement('div');
      blank.className = 'min-h-[112px] rounded-2xl border theme-border cell-blank';
      grid.appendChild(blank);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dow = (firstDow + day - 1) % 7;
      const key = makeDateKey(y, m, day);
      const data = normalizeDayData(state.daysByDate[key]);
      const astro = computeMyanmarAstro(y, m, day);
      const entries = getEntriesForDate(y, m, day);
      const hasHoliday = entries.some((e) => e.isHoliday);
      const isToday = isRealMonth && day === now.getDate();

      const cell = document.createElement('div');
      cell.className = `group relative min-h-[112px] rounded-2xl border p-1.5 sm:p-2 flex flex-col justify-between cursor-pointer hl-${data.highlight} ${
        isToday ? 'border-coral-500 ring-2 ring-coral-500/25' : hasHoliday ? 'border-rose-300' : 'theme-border'
      }`;
      cell.title = `${MONTHS_FULL[m]} ${day}, ${y}\n${astro.phaseLabel}\n${astro.dragon.full}`;
      cell.addEventListener('click', () => openDayModal(day));

      const topRow = document.createElement('div');
      topRow.className = 'flex items-center justify-between gap-1';

      const tickBtn = document.createElement('button');
      tickBtn.type = 'button';
      tickBtn.textContent = '✓';
      tickBtn.className = `day-tick-badge w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-extrabold border ${
        data.ticked ? 'bg-emerald-500 border-emerald-600 text-white' : 'theme-card theme-border text-transparent group-hover:opacity-60'
      }`;
      tickBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        data.ticked = !data.ticked;
        state.daysByDate[key] = data;
        saveState();
        renderCalendar();
      });

      const dateNum = document.createElement('span');
      dateNum.textContent = formatNumber(day);
      dateNum.className = `text-sm sm:text-base font-bold leading-none ${dow === 0 || dow === 6 || hasHoliday ? 'text-coral-500' : ''}`;
      topRow.append(tickBtn, dateNum);
      cell.appendChild(topRow);

      if (state.showAstro || isToday) {
        const metaRow = document.createElement('div');
        metaRow.className = 'mt-1 flex flex-wrap items-center gap-1';
        if (isToday) metaRow.insertAdjacentHTML('beforeend', '<span class="px-1.5 py-0.5 rounded bg-coral-500 text-white text-[8px] font-bold whitespace-nowrap">TODAY</span>');
        if (state.showAstro && (astro.isFullMoon || astro.isNewMoon || astro.isSabbath)) {
          const label = astro.isFullMoon ? 'လပြည့်' : astro.isNewMoon ? 'လကွယ်' : 'ဥပုသ်';
          metaRow.insertAdjacentHTML('beforeend', `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[8.5px] font-bold font-mm whitespace-nowrap">${label}</span>`);
        }
        if (state.showAstro) {
          metaRow.insertAdjacentHTML('beforeend', `<span class="px-1.5 py-0.5 rounded theme-soft border theme-border text-[8.5px] font-mm whitespace-nowrap">နဂါး·${astro.dragon.short}</span>`);
        }
        cell.appendChild(metaRow);
      }

      const body = document.createElement('div');
      body.className = 'mt-1 space-y-1 flex-1 flex flex-col justify-end overflow-hidden';
      entries.filter((e) => e.isHoliday).forEach((e) => {
        body.insertAdjacentHTML('beforeend', `<div class="rounded px-1.5 py-0.5 bg-coral-500 text-white text-[10px] font-semibold font-mm truncate">${escapeHtml(e.mm || e.en)}</div>`);
      });
      data.noteItems.forEach((n) => {
        if (!n.text.trim()) return;
        const meta = getColorMeta(n.color);
        body.insertAdjacentHTML('beforeend', `<div class="rounded px-1.5 py-0.5 ${meta.bg} text-white text-[10px] font-medium truncate">${escapeHtml(n.text.trim())}</div>`);
      });
      cell.appendChild(body);
      grid.appendChild(cell);
    }
  }

  function renderCalendar() {
    applyTheme(state.theme);
    document.getElementById('monthSelect').value = String(state.currentMonth);
    document.getElementById('yearSelect').value = String(state.currentYear);
    document.getElementById('plannerMonthTitle').textContent = MONTHS_SHORT[state.currentMonth];
    document.getElementById('plannerYearTitle').textContent = state.useMmDigits ? formatNumber(state.currentYear) : String(state.currentYear);
    const hint = document.getElementById('plannerMmMonthHint');
    hint.classList.toggle('hidden', !state.showMmMonths);
    hint.textContent = GREGORIAN_TO_MM_MONTH_HINT[state.currentMonth] || '';
    document.getElementById('mmDigitsStatus').textContent = state.useMmDigits ? 'ON' : 'OFF';
    document.getElementById('mmMonthsStatus').textContent = state.showMmMonths ? 'ON' : 'OFF';
    document.getElementById('astroStatus').textContent = state.showAstro ? 'ON' : 'OFF';
    renderTodosAndSummary();
    renderCalendarGrid();
  }

  function renderNoteLinesEditor() {
    const box = document.getElementById('noteLinesEditor');
    if (!draftNoteItems.length) draftNoteItems.push({ text: '', color: COLOR_PALETTE[0].id });
    box.innerHTML = '';
    draftNoteItems.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'flex items-center gap-2 p-2 rounded-xl border theme-border theme-soft';
      const input = document.createElement('input');
      input.type = 'text';
      input.value = item.text;
      input.className = 'flex-1 rounded-lg border theme-border theme-input px-2.5 py-1.5 text-sm';
      input.addEventListener('input', (e) => { draftNoteItems[idx].text = e.target.value; });
      const swatches = document.createElement('div');
      swatches.className = 'flex items-center gap-1';
      COLOR_PALETTE.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.style.backgroundColor = c.swatch;
        b.className = `w-5 h-5 rounded-full cursor-pointer ${item.color === c.id ? 'ring-2 ring-offset-1 ring-stone-900' : 'opacity-75'}`;
        b.addEventListener('click', () => { draftNoteItems[idx].color = c.id; renderNoteLinesEditor(); });
        swatches.appendChild(b);
      });
      row.append(input, swatches);
      box.appendChild(row);
    });
  }

  function syncHighlightSelection(selected) {
    const picker = document.getElementById('highlightPicker');
    picker.dataset.selected = selected || 'none';
    picker.querySelectorAll('.hl-opt').forEach((btn) => {
      const active = btn.dataset.hl === picker.dataset.selected;
      btn.classList.toggle('border-stone-900', active);
      btn.classList.toggle('ring-2', active);
      btn.classList.toggle('ring-stone-900/20', active);
    });
  }

  function openDayModal(day) {
    activeModalDateStr = makeDateKey(state.currentYear, state.currentMonth, day);
    const data = normalizeDayData(state.daysByDate[activeModalDateStr]);
    const astro = computeMyanmarAstro(state.currentYear, state.currentMonth, day);
    document.getElementById('modalDateTitle').textContent = `${MONTHS_FULL[state.currentMonth]} ${day}, ${state.currentYear}`;
    document.getElementById('modalAstroBox').innerHTML = `<div class="font-bold">${escapeHtml(astro.phaseLabel)}</div><div>${escapeHtml(astro.dragon.full)}</div>`;
    document.getElementById('modalTickBtn').dataset.ticked = String(data.ticked);
    syncHighlightSelection(data.highlight || 'none');
    draftNoteItems = data.noteItems.map((n) => ({ ...n }));
    renderNoteLinesEditor();
    document.getElementById('dayModal').classList.remove('hidden');
  }

  function closeDayModal() {
    document.getElementById('dayModal').classList.add('hidden');
    activeModalDateStr = null;
  }

  function bindEvents() {
    document.querySelectorAll('#themeSwitcher .theme-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyTheme(btn.dataset.themeOpt);
        saveState();
      });
    });
    document.getElementById('monthSelect').addEventListener('change', (e) => { state.currentMonth = Number(e.target.value); saveState(); renderCalendar(); });
    document.getElementById('yearSelect').addEventListener('change', (e) => { state.currentYear = Number(e.target.value); saveState(); renderCalendar(); });
    document.getElementById('prevMonthBtn').addEventListener('click', () => {
      if (state.currentMonth === 0) { if (state.currentYear > START_YEAR) { state.currentYear--; state.currentMonth = 11; } }
      else state.currentMonth--;
      saveState(); renderCalendar();
    });
    document.getElementById('nextMonthBtn').addEventListener('click', () => {
      if (state.currentMonth === 11) { if (state.currentYear < END_YEAR) { state.currentYear++; state.currentMonth = 0; } }
      else state.currentMonth++;
      saveState(); renderCalendar();
    });
    document.getElementById('btnOct2026').addEventListener('click', () => { state.currentYear = 2026; state.currentMonth = 9; saveState(); renderCalendar(); });
    document.getElementById('btnNov2026').addEventListener('click', () => { state.currentYear = 2026; state.currentMonth = 10; saveState(); renderCalendar(); });
    document.getElementById('btnToday').addEventListener('click', () => { const n = new Date(); state.currentYear = n.getFullYear(); state.currentMonth = n.getMonth(); saveState(); renderCalendar(); });
    document.getElementById('toggleMmDigitsBtn').addEventListener('click', () => { state.useMmDigits = !state.useMmDigits; saveState(); renderCalendar(); });
    document.getElementById('toggleMmMonthsBtn').addEventListener('click', () => { state.showMmMonths = !state.showMmMonths; saveState(); renderCalendar(); });
    document.getElementById('toggleAstroBtn').addEventListener('click', () => { state.showAstro = !state.showAstro; saveState(); renderCalendar(); });
    document.getElementById('todoForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('todoInput');
      const text = input.value.trim();
      if (!text) return;
      const mKey = getMonthKey(state.currentYear, state.currentMonth);
      (state.todosByMonth[mKey] = state.todosByMonth[mKey] || []).push({ id: String(Date.now()), text, done: false });
      input.value = '';
      saveState(); renderTodosAndSummary();
    });
    document.getElementById('addNoteLineBtn').addEventListener('click', () => { draftNoteItems.push({ text: '', color: COLOR_PALETTE[0].id }); renderNoteLinesEditor(); });
    document.getElementById('closeDayModalBtn').addEventListener('click', closeDayModal);
    document.getElementById('cancelDayBtn').addEventListener('click', closeDayModal);
    document.getElementById('modalTickBtn').addEventListener('click', (e) => { e.target.dataset.ticked = String(e.target.dataset.ticked !== 'true'); });
    document.querySelectorAll('#highlightPicker .hl-opt').forEach((b) => b.addEventListener('click', () => { syncHighlightSelection(b.dataset.hl); }));
    document.getElementById('saveDayBtn').addEventListener('click', () => {
      if (!activeModalDateStr) return;
      state.daysByDate[activeModalDateStr] = {
        noteItems: draftNoteItems.filter((x) => x.text.trim()),
        highlight: document.getElementById('highlightPicker').dataset.selected || 'none',
        ticked: document.getElementById('modalTickBtn').dataset.ticked === 'true'
      };
      saveState(); closeDayModal(); renderCalendar(); showToast('Saved.', 'success');
    });
    document.getElementById('clearDayBtn').addEventListener('click', () => {
      if (!activeModalDateStr) return;
      delete state.daysByDate[activeModalDateStr];
      saveState(); closeDayModal(); renderCalendar();
    });
    const hModal = document.getElementById('holidayModal');
    document.getElementById('openHolidayModalBtn').addEventListener('click', () => {
      document.getElementById('customHolidayDate').value = `${state.currentYear}-${pad2(state.currentMonth + 1)}-01`;
      hModal.classList.remove('hidden');
    });
    document.getElementById('closeHolidayModalBtn').addEventListener('click', () => hModal.classList.add('hidden'));
    document.getElementById('cancelHolidayBtn').addEventListener('click', () => hModal.classList.add('hidden'));
    document.getElementById('holidayForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const d = document.getElementById('customHolidayDate').value;
      const en = document.getElementById('customHolidayEn').value.trim();
      const mm = document.getElementById('customHolidayMm').value.trim();
      const isHoliday = document.getElementById('customHolidayOfficial').checked;
      if (!d || !en) return;
      (state.customHolidaysByDate[d] = state.customHolidaysByDate[d] || []).push({ id: String(Date.now()), en, mm, isHoliday });
      saveState(); hModal.classList.add('hidden'); renderCalendar();
    });
    document.getElementById('resetMonthBtn').addEventListener('click', () => {
      delete state.todosByMonth[getMonthKey(state.currentYear, state.currentMonth)];
      const days = new Date(state.currentYear, state.currentMonth + 1, 0).getDate();
      for (let d = 1; d <= days; d++) delete state.daysByDate[makeDateKey(state.currentYear, state.currentMonth, d)];
      saveState(); renderCalendar();
    });
    document.getElementById('exportJsonBtn').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
      a.download = `myanmar-planner-${state.currentYear}-${pad2(state.currentMonth + 1)}.json`;
      a.click();
    });
    document.getElementById('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          state = { ...getDefaultState(), ...JSON.parse(String(reader.result)) };
          saveState(); renderCalendar(); showToast('Imported.', 'success');
        } catch { showToast('Invalid JSON.', 'error'); }
      };
      reader.readAsText(file);
    });
    document.getElementById('closeToastBtn').addEventListener('click', () => document.getElementById('statusToast').classList.add('hidden'));
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(state.theme);
    populateSelectors();
    bindEvents();
    renderCalendar();
  });
})();