/**
 * Accessible calendar heatmap (GitHub-style: columns are weeks, rows are weekdays).
 *
 * Accessibility
 * - ARIA grid with one tab stop (roving tabindex). Arrow keys move by day
 *   (Up/Down) and week (Left/Right); Home/End jump to the first/last day;
 *   PageUp/PageDown move four weeks; Enter/Space opens the day (if onSelect).
 * - Every day has a full text label (date, value, state) for screen readers,
 *   and the same text is shown under the grid on hover or focus.
 * - Not colour-only: progress is drawn as a fill *height* (empty → partial →
 *   full square), missed days are an outlined empty square, freeze days are
 *   striped, rest days are dotted, today has a ring; a text legend explains all.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, diffDays, MONTHS, orderedWeekdays, parseISODate, startOfWeek, WEEKDAYS, WEEKDAY_NAMES } from '../lib/dates.js';

const LEGEND = [
  { state: 'missed', fill: 0, text: 'Missed' },
  { state: 'partial', fill: 0.5, text: 'Partly done' },
  { state: 'done', fill: 1, text: 'Done' },
  { state: 'frozen', fill: 0, text: 'Freeze day' },
  { state: 'rest', fill: 0, text: 'Not planned' },
  { state: 'before', fill: 0, text: 'Before start' }
];

export default function Heatmap({ start, end, today, weekStart = 1, cellInfo, onSelect, label, legend = LEGEND, id }) {
  const gridRef = useRef(null);
  const scrollRef = useRef(null);
  const moved = useRef(false);
  const clampDay = (d) => (d < start ? start : d > end ? end : d);
  const [active, setActive] = useState(() => clampDay(today < end ? today : end));
  const [detail, setDetail] = useState('');

  // Keep the active day inside the visible range when the range changes (e.g. year switch).
  useEffect(() => {
    setActive((a) => (a < start || a > end ? clampDay(today < end ? today : end) : a));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, end]);

  const firstWs = startOfWeek(start, weekStart);
  const weeks = Math.floor(diffDays(firstWs, startOfWeek(end, weekStart)) / 7) + 1;
  const rows = orderedWeekdays(weekStart);

  // Pre-compute every day's info once per render.
  const info = useMemo(() => {
    const map = new Map();
    for (let w = 0; w < weeks; w++) {
      for (let r = 0; r < 7; r++) {
        const d = addDays(firstWs, w * 7 + r);
        if (d >= start && d <= end) map.set(d, cellInfo(d));
      }
    }
    return map;
  }, [firstWs, weeks, start, end, cellInfo]);

  // Month labels: at the first week column that contains the 1st of a month.
  const months = [];
  for (let w = 0; w < weeks; w++) {
    for (let r = 0; r < 7; r++) {
      const d = addDays(firstWs, w * 7 + r);
      const p = parseISODate(d);
      if (p.d === 1 && d >= start && d <= end) months.push({ w, text: MONTHS[p.m - 1] });
    }
  }

  // Scroll to the most recent weeks on first render (narrow screens).
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [start, end]);

  // Move real focus after keyboard navigation.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const cell = gridRef.current?.querySelector(`[data-date="${active}"]`);
    if (cell) {
      cell.focus();
      cell.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }, [active]);

  const onKeyDown = (e) => {
    const steps = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7, PageUp: -28, PageDown: 28 };
    let next = null;
    if (e.key in steps) next = clampDay(addDays(active, steps[e.key]));
    else if (e.key === 'Home') next = start;
    else if (e.key === 'End') next = end;
    else if ((e.key === 'Enter' || e.key === ' ') && onSelect && active <= today) {
      e.preventDefault();
      onSelect(active);
      return;
    }
    if (next) {
      e.preventDefault();
      moved.current = true;
      setActive(next);
      setDetail(info.get(next)?.label || '');
    }
  };

  const describe = (d) => setDetail(info.get(d)?.label || '');
  const hintId = `${id}-hint`;

  return (
    <div className="heatmap">
      <div className="hm-scroll" ref={scrollRef}>
        <div className="hm-months" aria-hidden="true" style={{ '--weeks': weeks }}>
          {months.map((m) => (
            <span key={`${m.w}-${m.text}`} style={{ '--col': m.w }}>{m.text}</span>
          ))}
        </div>
        <div
          ref={gridRef}
          className="hm-grid"
          role="grid"
          aria-label={label}
          aria-describedby={hintId}
          onKeyDown={onKeyDown}
          onMouseLeave={() => setDetail('')}
        >
          {rows.map((wd, r) => (
            <div role="row" className="hm-row" key={wd}>
              <span role="rowheader" className={`hm-day ${r % 2 === 1 ? '' : 'hm-day-quiet'}`} aria-label={WEEKDAY_NAMES[wd]}>
                <span aria-hidden="true">{WEEKDAYS[wd]}</span>
              </span>
              {Array.from({ length: weeks }, (_, w) => {
                const d = addDays(firstWs, w * 7 + r);
                const c = info.get(d);
                if (!c) return <span role="gridcell" className="hm-cell hm-out" key={d} />;
                return (
                  <span
                    role="gridcell"
                    key={d}
                    data-date={d}
                    tabIndex={d === active ? 0 : -1}
                    aria-label={c.label}
                    aria-current={d === today ? 'date' : undefined}
                    className={`hm-cell hm-${c.state}${d === today ? ' hm-today' : ''}${onSelect && d <= today ? ' hm-selectable' : ''}`}
                    style={{ '--fill': c.fill ?? 0 }}
                    onMouseEnter={() => describe(d)}
                    onFocus={() => { setActive(d); describe(d); }}
                    onClick={() => { setActive(d); describe(d); if (onSelect && d <= today) onSelect(d); }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="hm-detail" aria-hidden="true">{detail || ' '}</p>
      <p id={hintId} className="hint">
        Use arrow keys to move between days{onSelect ? '; press Enter to log or edit a day' : ''}. Hover or focus a day to see its value.
      </p>
      <ul className="hm-legend" aria-label="Legend">
        {legend.map((l) => (
          <li key={l.text}>
            <span className={`hm-cell hm-${l.state}`} style={{ '--fill': l.fill }} aria-hidden="true" />
            {l.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
