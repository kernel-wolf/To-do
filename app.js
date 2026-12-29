/**
 * Todo tracker with calendar
 * - Stores tasks in localStorage keyed by date (YYYY-MM-DD)
 * - Supports add, toggle complete, delete
 * - Calendar shows which days have open/done tasks
 * - Overview shows monthly progress and a daily activity chart
 * - Exports all data as a Markdown file
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'todo.tracker.v1';

  // ---------- State ----------
  let store = loadStore();
  let viewYear;
  let viewMonth; // 0-based
  let selectedDate = toISODate(new Date());

  // ---------- Elements ----------
  const monthLabel = document.getElementById('monthLabel');
  const calendarGrid = document.getElementById('calendarGrid');
  const prevMonthBtn = document.getElementById('prevMonth');
  const nextMonthBtn = document.getElementById('nextMonth');
  const todayBtn = document.getElementById('todayBtn');

  const selectedDateLabel = document.getElementById('selectedDateLabel');
  const selectedDateSub = document.getElementById('selectedDateSub');
  const dayCountNum = document.getElementById('dayCountNum');

  const progressValue = document.getElementById('progressValue');
  const progressFill = document.getElementById('progressFill');
  const progressBar = document.getElementById('progressBar');
  const progressNote = document.getElementById('progressNote');

  const addForm = document.getElementById('addForm');
  const todoInput = document.getElementById('todoInput');
  const todoList = document.getElementById('todoList');
  const emptyState = document.getElementById('emptyState');

  const statTotal = document.getElementById('statTotal');
  const statDone = document.getElementById('statDone');
  const statOpen = document.getElementById('statOpen');
  const monthProgressValue = document.getElementById('monthProgressValue');
  const monthProgressFill = document.getElementById('monthProgressFill');
  const monthProgressBar = document.getElementById('monthProgressBar');
  const activityChart = document.getElementById('activityChart');

  const exportBtn = document.getElementById('exportBtn');

  // ---------- Init ----------
  function init() {
    const today = new Date();
    const selected = parseISODate(selectedDate) || today;
    viewYear = selected.getFullYear();
    viewMonth = selected.getMonth();

    prevMonthBtn.addEventListener('click', () => changeMonth(-1));
    nextMonthBtn.addEventListener('click', () => changeMonth(1));
    todayBtn.addEventListener('click', goToToday);

    addForm.addEventListener('submit', onAddTodo);
    exportBtn.addEventListener('click', exportMarkdown);

    // keyboard navigation for calendar grid (delegation)
    calendarGrid.addEventListener('keydown', onCalendarKeydown);

    // Horizontal swipe on the calendar to switch months (touch / Android)
    let touchStartX = 0;
    let touchStartY = 0;
    let touchTracking = false;

    calendarGrid.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { touchTracking = false; return; }
      touchTracking = true;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });

    calendarGrid.addEventListener('touchend', (e) => {
      if (!touchTracking) return;
      touchTracking = false;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        changeMonth(dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    render();
  }

  // ---------- Storage ----------
  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { tasks: {} };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || typeof parsed.tasks !== 'object') {
        return { tasks: {} };
      }
      return { tasks: parsed.tasks };
    } catch (e) {
      return { tasks: {} };
    }
  }

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
      // If storage fails (private mode/quota), the app still works in-memory.
      console.warn('Could not save tasks:', e);
    }
  }

  function getTasksForDate(dateStr) {
    const list = store.tasks[dateStr];
    return Array.isArray(list) ? list : [];
  }

  function setTasksForDate(dateStr, tasks) {
    if (!tasks || tasks.length === 0) {
      delete store.tasks[dateStr];
    } else {
      store.tasks[dateStr] = tasks;
    }
    saveStore();
  }

  // ---------- Date helpers ----------
  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseISODate(str) {
    if (typeof str !== 'string') return null;
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    const date = new Date(y, mo, d);
    if (date.getFullYear() !== y || date.getMonth() !== mo || date.getDate() !== d) return null;
    return date;
  }

  // Dates are always displayed as DD-MM-YYYY and times in 24-hour HH:mm.
  function formatDateDMY(dateStr) {
    const date = parseISODate(dateStr);
    if (!date) return dateStr;
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    return `${d}-${m}-${y}`;
  }

  function formatTime24(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (isNaN(date.getTime())) return '';
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }

  function formatLongDate(dateStr) {
    const date = parseISODate(dateStr);
    if (!date) return dateStr;
    const weekday = date.toLocaleDateString('en-GB', { weekday: 'long' });
    return `${weekday}, ${formatDateDMY(dateStr)}`;
  }

  function formatShortMonth(year, month) {
    const date = new Date(year, month, 1);
    return date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  }

  function formatShortDate(dateStr) {
    return formatDateDMY(dateStr);
  }

  function getTaskMetaText(task) {
    if (!task.done) return 'Open';
    const time = task.completedAt ? formatTime24(task.completedAt) : '';
    return time ? `Completed at ${time}` : 'Completed';
  }

  function relativeDayLabel(dateStr) {
    const todayStr = toISODate(new Date());
    if (dateStr === todayStr) return 'Today';
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (dateStr === toISODate(tomorrow)) return 'Tomorrow';
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (dateStr === toISODate(yesterday)) return 'Yesterday';
    const date = parseISODate(dateStr);
    if (!date) return '';
    return date.toLocaleDateString('en-US', { weekday: 'long' });
  }

  function daysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }

  function startOfWeekIndexMonday(date) {
    // Monday = 0, Sunday = 6
    const js = date.getDay(); // 0=Sun
    return (js + 6) % 7;
  }

  function uid() {
    return 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') return CSS.escape(value);
    return String(value).replace(/[^a-zA-Z0-9_\-]/g, function(ch) { return '\\' + ch; });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ---------- Rendering ----------
  function render() {
    renderCalendar();
    renderTasks();
    renderOverview();
  }

  function renderCalendar() {
    monthLabel.textContent = formatShortMonth(viewYear, viewMonth);
    calendarGrid.innerHTML = '';

    const first = new Date(viewYear, viewMonth, 1);
    const offset = startOfWeekIndexMonday(first);
    const totalDays = daysInMonth(viewYear, viewMonth);

    // previous month tail
    const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMonthDays = daysInMonth(prevYear, prevMonth);

    const totalCells = 42; // 6 weeks
    const todayStr = toISODate(new Date());

    for (let i = 0; i < totalCells; i++) {
      let dayNum;
      let cellMonth;
      let cellYear;
      let outside = false;

      const dayIndex = i - offset + 1;
      if (dayIndex < 1) {
        dayNum = prevMonthDays + dayIndex;
        cellMonth = prevMonth;
        cellYear = prevYear;
        outside = true;
      } else if (dayIndex > totalDays) {
        dayNum = dayIndex - totalDays;
        cellMonth = viewMonth === 11 ? 0 : viewMonth + 1;
        cellYear = viewMonth === 11 ? viewYear + 1 : viewYear;
        outside = true;
      } else {
        dayNum = dayIndex;
        cellMonth = viewMonth;
        cellYear = viewYear;
      }

      const dateStr = toISODate(new Date(cellYear, cellMonth, dayNum));
      const tasks = getTasksForDate(dateStr);
      const total = tasks.length;
      const done = tasks.filter(t => t.done).length;
      const open = total - done;

      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'day-cell';
      cell.dataset.date = dateStr;
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', buildDayAriaLabel(dateStr, total, done, open));
      if (!outside) {
        cell.setAttribute('aria-current', 'false');
      }

      if (outside) cell.classList.add('outside');
      if (dateStr === todayStr) cell.classList.add('today');
      if (dateStr === selectedDate) {
        cell.classList.add('selected');
        cell.setAttribute('aria-selected', 'true');
      } else {
        cell.setAttribute('aria-selected', 'false');
      }

      // day number
      const number = document.createElement('span');
      number.className = 'day-number';
      number.textContent = String(dayNum);
      cell.appendChild(number);

      // markers
      const markers = document.createElement('span');
      markers.className = 'day-markers';
      if (total > 0) {
        if (open > 0) {
          const dotOpen = document.createElement('span');
          dotOpen.className = 'day-dot dot-open';
          markers.appendChild(dotOpen);
        }
        if (done > 0) {
          const dotDone = document.createElement('span');
          dotDone.className = 'day-dot dot-done';
          markers.appendChild(dotDone);
        }
      }
      cell.appendChild(markers);

      cell.addEventListener('click', (ev) => {
        selectDate(dateStr, { scrollToTasks: true, focusCalendar: ev.detail === 0 });
      });

      calendarGrid.appendChild(cell);
    }
  }

  function buildDayAriaLabel(dateStr, total, done, open) {
    const base = formatLongDate(dateStr);
    if (total === 0) return base + '. No tasks.';
    const parts = [base, `. ${total} task${total === 1 ? '' : 's'}`];
    if (open > 0) parts.push(`${open} open`);
    if (done > 0) parts.push(`${done} done`);
    return parts.join(', ') + '.';
  }

  function renderTasks() {
    const tasks = getTasksForDate(selectedDate);
    const total = tasks.length;
    const done = tasks.filter(t => t.done).length;
    const open = total - done;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);

    const rel = relativeDayLabel(selectedDate);
    selectedDateLabel.textContent = rel;
    selectedDateSub.textContent = formatDateDMY(selectedDate);

    dayCountNum.textContent = String(total);

    progressValue.textContent = percent + '%';
    progressFill.style.width = percent + '%';
    progressBar.setAttribute('aria-valuenow', String(percent));
    progressNote.textContent = buildProgressNote(total, done, open);

    todoList.innerHTML = '';

    if (total === 0) {
      emptyState.classList.add('visible');
    } else {
      emptyState.classList.remove('visible');
      tasks.forEach(task => {
        todoList.appendChild(createTaskElement(task));
      });
    }
  }

  function buildProgressNote(total, done, open) {
    if (total === 0) return 'No tasks for this day yet.';
    if (open === 0) return 'Everything is done. Nice work.';
    if (done === 0) return `${open} task${open === 1 ? '' : 's'} to go.`;
    return `${done} of ${total} done, ${open} left.`;
  }

  function createTaskElement(task) {
    const li = document.createElement('li');
    li.className = 'todo-item' + (task.done ? ' is-done' : '');
    li.dataset.id = task.id;

    const check = document.createElement('button');
    check.type = 'button';
    check.className = 'task-check';
    check.setAttribute('role', 'checkbox');
    check.setAttribute('aria-checked', task.done ? 'true' : 'false');
    check.setAttribute('aria-label', task.done ? 'Mark as not done' : 'Mark as done');
    check.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>';
    check.addEventListener('click', () => toggleTask(task.id));

    const content = document.createElement('div');
    content.className = 'task-content';

    const text = document.createElement('p');
    text.className = 'task-text';
    text.textContent = task.text;
    content.appendChild(text);

    const meta = document.createElement('span');
    meta.className = 'task-meta';
    meta.textContent = getTaskMetaText(task);
    content.appendChild(meta);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'task-delete';
    del.setAttribute('aria-label', 'Delete task');
    del.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    del.addEventListener('click', () => deleteTask(task.id));

    li.appendChild(check);
    li.appendChild(content);
    li.appendChild(del);

    return li;
  }

  // ---------- Overview / chart ----------
  function renderOverview() {
    const { total, done, open, perDay } = getMonthStats(viewYear, viewMonth);
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);

    statTotal.textContent = String(total);
    statDone.textContent = String(done);
    statOpen.textContent = String(open);

    monthProgressValue.textContent = percent + '%';
    monthProgressFill.style.width = percent + '%';
    monthProgressBar.setAttribute('aria-valuenow', String(percent));

    renderActivityChart(perDay);
  }

  function getMonthStats(year, month) {
    const totalDays = daysInMonth(year, month);
    let total = 0;
    let done = 0;
    const perDay = [];

    for (let day = 1; day <= totalDays; day++) {
      const dateStr = toISODate(new Date(year, month, day));
      const tasks = getTasksForDate(dateStr);
      const dayTotal = tasks.length;
      const dayDone = tasks.filter(t => t.done).length;
      const dayOpen = dayTotal - dayDone;
      total += dayTotal;
      done += dayDone;
      perDay.push({
        date: dateStr,
        day: day,
        total: dayTotal,
        done: dayDone,
        open: dayOpen
      });
    }

    return { total, done, open: total - done, perDay };
  }

  function renderActivityChart(perDay) {
    activityChart.innerHTML = '';

    const maxTotal = perDay.reduce((max, d) => Math.max(max, d.total), 0);
    const scaleMax = Math.max(maxTotal, 4); // give small numbers some room
    const todayStr = toISODate(new Date());

    // Decide label frequency to avoid clutter
    const totalDays = perDay.length;
    const labelEvery = totalDays > 28 ? 2 : 1; // show every 2 days for long months on tight layouts handled by CSS too

    perDay.forEach((d) => {
      const wrap = document.createElement('div');
      wrap.className = 'activity-bar-wrap';
      if (d.date === todayStr) wrap.classList.add('is-today');
      if (d.date === selectedDate) wrap.classList.add('is-selected');
      if (d.total === 0) wrap.classList.add('is-empty');

      const tooltip = buildBarTooltip(d);
      wrap.setAttribute('data-tooltip', tooltip);

      const bar = document.createElement('div');
      bar.className = 'activity-bar';
      if (d.total > 0) bar.classList.add('has-tasks');

      // Height proportional to total tasks
      const heightPercent = d.total === 0 ? 6 : Math.max(10, Math.round((d.total / scaleMax) * 100));
      bar.style.height = heightPercent + '%';

      if (d.total > 0) {
        // stack: open on top, done on bottom
        const donePct = (d.done / d.total) * 100;
        const openPct = 100 - donePct;

        if (d.done > 0) {
          const doneSeg = document.createElement('span');
          doneSeg.className = 'activity-bar-segment-done';
          doneSeg.style.height = donePct + '%';
          bar.appendChild(doneSeg);
        }
        if (d.open > 0) {
          const openSeg = document.createElement('span');
          openSeg.className = 'activity-bar-segment-open';
          openSeg.style.height = openPct + '%';
          bar.appendChild(openSeg);
        }
      }

      // Clicking a bar selects that day
      wrap.addEventListener('click', () => selectDate(d.date, { scrollToTasks: true }));
      wrap.setAttribute('role', 'button');
      wrap.setAttribute('tabindex', '0');
      wrap.setAttribute('aria-label', tooltip + '. Click to view day.');
      wrap.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectDate(d.date, { scrollToTasks: true });
        }
      });

      const label = document.createElement('span');
      label.className = 'activity-bar-label';
      // Show labels on 1st and then every Nth day, and always show today
      const showLabel = d.day === 1 || d.day % labelEvery === 0 || d.date === todayStr;
      label.textContent = showLabel ? String(d.day) : '';

      wrap.appendChild(bar);
      wrap.appendChild(label);
      activityChart.appendChild(wrap);
    });
  }

  function buildBarTooltip(d) {
    const label = formatDateDMY(d.date);
    if (d.total === 0) return label + ': no tasks';
    if (d.open === 0) return label + ': ' + d.done + ' done';
    return label + ': ' + d.done + '/' + d.total + ' done';
  }

  // ---------- Actions ----------
  function selectDate(dateStr, options) {
    const opts = options || {};
    selectedDate = dateStr;
    const d = parseISODate(dateStr);
    if (d) {
      viewYear = d.getFullYear();
      viewMonth = d.getMonth();
    }
    render();
    if (opts.focusCalendar) {
      const selectedCell = calendarGrid.querySelector('.day-cell.selected');
      if (selectedCell) selectedCell.focus();
    }
    if (opts.scrollToTasks && window.matchMedia('(max-width: 980px)').matches) {
      const panel = document.querySelector('.tasks-panel');
      if (panel) panel.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
    }
  }

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function animateCalendar(direction) {
    if (prefersReducedMotion()) return;
    calendarGrid.classList.remove('month-enter-left', 'month-enter-right');
    // force reflow to restart animation
    void calendarGrid.offsetWidth;
    calendarGrid.classList.add(direction > 0 ? 'month-enter-left' : 'month-enter-right');
  }

  function changeMonth(delta) {
    const d = new Date(viewYear, viewMonth + delta, 1);
    viewYear = d.getFullYear();
    viewMonth = d.getMonth();
    const selected = parseISODate(selectedDate);
    if (selected) {
      const maxDay = daysInMonth(viewYear, viewMonth);
      const day = Math.min(selected.getDate(), maxDay);
      if (selected.getFullYear() !== viewYear || selected.getMonth() !== viewMonth) {
        selectedDate = toISODate(new Date(viewYear, viewMonth, day));
      }
    }
    render();
    animateCalendar(delta);
  }

  function goToToday() {
    const today = new Date();
    selectedDate = toISODate(today);
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    render();
    animateCalendar(0);
  }

  function onAddTodo(e) {
    e.preventDefault();
    const text = todoInput.value.trim();
    if (!text) {
      todoInput.focus();
      return;
    }
    const tasks = getTasksForDate(selectedDate).slice();
    const task = {
      id: uid(),
      text: text,
      done: false,
      createdAt: new Date().toISOString()
    };
    tasks.push(task);
    setTasksForDate(selectedDate, tasks);
    todoInput.value = '';

    // Render list incrementally so the new item can animate in.
    renderCalendar();
    renderOverview();
    renderDaySummary();
    emptyState.classList.remove('visible');
    const el = createTaskElement(task);
    el.classList.add('entering');
    todoList.appendChild(el);
    // trigger enter animation
    requestAnimationFrame(() => {
      el.classList.add('entered');
    });
    todoInput.focus();
  }

  function renderDaySummary() {
    const tasks = getTasksForDate(selectedDate);
    const total = tasks.length;
    const done = tasks.filter(t => t.done).length;
    const open = total - done;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);

    const rel = relativeDayLabel(selectedDate);
    selectedDateLabel.textContent = rel;
    selectedDateSub.textContent = formatDateDMY(selectedDate);

    dayCountNum.textContent = String(total);
    dayCountNum.classList.remove('bump');
    void dayCountNum.offsetWidth;
    dayCountNum.classList.add('bump');

    progressValue.textContent = percent + '%';
    progressFill.style.width = percent + '%';
    progressBar.setAttribute('aria-valuenow', String(percent));
    progressNote.textContent = buildProgressNote(total, done, open);
  }

  function toggleTask(id) {
    const tasks = getTasksForDate(selectedDate).map(t => {
      if (t.id === id) {
        return { ...t, done: !t.done, completedAt: !t.done ? new Date().toISOString() : null };
      }
      return t;
    });
    setTasksForDate(selectedDate, tasks);

    // Update the single item in place for a smooth transition.
    const item = todoList.querySelector('[data-id="' + cssEscape(id) + '"]');
    const updated = tasks.find(t => t.id === id);
    if (item && updated) {
      item.classList.toggle('is-done', updated.done);
      const check = item.querySelector('.task-check');
      const meta = item.querySelector('.task-meta');
      if (check) {
        check.setAttribute('aria-checked', updated.done ? 'true' : 'false');
        check.setAttribute('aria-label', updated.done ? 'Mark as not done' : 'Mark as done');
        check.classList.remove('pop');
        void check.offsetWidth;
        check.classList.add('pop');
      }
      if (meta) meta.textContent = getTaskMetaText(updated);
    }

    renderDaySummary();
    renderCalendar();
    renderOverview();
  }

  function deleteTask(id) {
    const item = todoList.querySelector('[data-id="' + cssEscape(id) + '"]');
    const performDelete = () => {
      const tasks = getTasksForDate(selectedDate).filter(t => t.id !== id);
      setTasksForDate(selectedDate, tasks);
      render();
    };

    if (item && !prefersReducedMotion()) {
      item.classList.add('leaving');
      item.addEventListener('animationend', performDelete, { once: true });
      // fallback in case animationend doesn't fire
      setTimeout(() => {
        if (item.isConnected) performDelete();
      }, 220);
    } else {
      performDelete();
    }
  }

  // ---------- Keyboard navigation for calendar ----------
  function onCalendarKeydown(e) {
    const key = e.key;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' '].includes(key)) return;

    const current = e.target.closest('.day-cell');
    if (!current) return;

    if (key === 'Enter' || key === ' ') {
      e.preventDefault();
      const date = current.dataset.date;
      if (date) selectDate(date, { focusCalendar: true });
      return;
    }

    e.preventDefault();
    const dateStr = current.dataset.date;
    const date = parseISODate(dateStr);
    if (!date) return;

    let deltaDays = 0;
    if (key === 'ArrowLeft') deltaDays = -1;
    if (key === 'ArrowRight') deltaDays = 1;
    if (key === 'ArrowUp') deltaDays = -7;
    if (key === 'ArrowDown') deltaDays = 7;

    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + deltaDays);
    const nextStr = toISODate(next);
    selectDate(nextStr, { focusCalendar: true });
  }

  // ---------- Export ----------
  async function exportMarkdown() {
    const md = buildMarkdownExport();
    const stamp = formatDateDMY(toISODate(new Date()));
    const filename = 'todo-export-' + stamp + '.md';

    // Native Android (Capacitor): save to Downloads folder.
    if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
      try {
        await saveMarkdownNative(md, filename);
        showToast('Saved to Downloads', filename);
        return;
      } catch (err) {
        console.warn('Native export failed, falling back to browser download:', err);
        // fall through to browser download
      }
    }

    downloadBlob(md, filename, 'text/markdown;charset=utf-8');
    showToast('Export ready', filename);
  }

  async function saveMarkdownNative(md, filename) {
    const Plugins = window.Capacitor.Plugins || {};
    const DownloadSaver = Plugins.DownloadSaver;
    if (DownloadSaver) {
      // Custom plugin writes directly to public Download/ via MediaStore (Android 10+).
      const res = await DownloadSaver.saveToDownloads({ filename: filename, content: md });
      return res;
    }
    throw new Error('DownloadSaver plugin not available');
  }

  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ---------- Toast ----------
  let toastTimer = null;
  function showToast(title, message) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.innerHTML = '<span class="toast-title"></span><span class="toast-msg"></span>';
    el.querySelector('.toast-title').textContent = title;
    el.querySelector('.toast-msg').textContent = message || '';
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('show'); }, 2600);
  }

  function buildMarkdownExport() {
    const dates = Object.keys(store.tasks)
      .filter(date => Array.isArray(store.tasks[date]) && store.tasks[date].length > 0)
      .sort();

    const todayStr = toISODate(new Date());
    const allTasks = dates.flatMap(d => getTasksForDate(d));
    const total = allTasks.length;
    const done = allTasks.filter(t => t.done).length;
    const open = total - done;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);

    const lines = [];
    lines.push('# Todo export');
    lines.push('');
    lines.push('- Exported: ' + formatDateDMY(todayStr) + ' at ' + formatTime24(new Date()));
    lines.push('- Total tasks: ' + total);
    lines.push('- Completed: ' + done);
    lines.push('- Open: ' + open);
    lines.push('- Completion: ' + percent + '%');
    lines.push('');

    if (dates.length === 0) {
      lines.push('_No tasks yet._');
      lines.push('');
      return lines.join('\n');
    }

    // Group by month for readability
    let currentMonthKey = '';
    dates.forEach(dateStr => {
      const d = parseISODate(dateStr);
      if (!d) return;
      const monthKey = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      if (monthKey !== currentMonthKey) {
        currentMonthKey = monthKey;
        lines.push('## ' + d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
        lines.push('');
      }

      const tasks = getTasksForDate(dateStr);
      const dayDone = tasks.filter(t => t.done).length;
      lines.push('### ' + formatLongDate(dateStr) + ' (' + dayDone + '/' + tasks.length + ')');
      lines.push('');
      tasks.forEach(task => {
        const box = task.done ? '[x]' : '[ ]';
        // sanitize newlines in task text
        const text = String(task.text || '').replace(/\s+/g, ' ').trim();
        const time = task.done && task.completedAt ? formatTime24(task.completedAt) : '';
        lines.push('- ' + box + ' ' + text + (time ? ` (completed ${time})` : ''));
      });
      lines.push('');
    });

    return lines.join('\n');
  }

  // ---------- Start ----------
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
