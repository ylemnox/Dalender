import React, { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "gym-calendar:v1";

const loadEntries = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (error) {
    return {};
  }
};

const saveEntries = (entries) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
};

const toKey = (date) => date.toISOString().slice(0, 10);

const startOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1);

const formatMonth = (date) =>
  new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric"
  }).format(date);

const formatDayLabel = (date) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric"
  }).format(date);

const getMonthKeys = (entries, monthDate) => {
  const monthPrefix = `${monthDate.getFullYear()}-${String(
    monthDate.getMonth() + 1
  ).padStart(2, "0")}`;
  return Object.keys(entries).filter((key) => key.startsWith(monthPrefix));
};

const getMonthStats = (entries, monthDate) => {
  const keys = getMonthKeys(entries, monthDate);
  const completed = keys.filter((key) => entries[key]).length;
  return { completed, total: keys.length };
};

const getStreak = (entries) => {
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i += 1) {
    const key = toKey(cursor);
    if (entries[key]) {
      streak += 1;
    } else {
      break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

const buildCalendar = (monthDate) => {
  const first = startOfMonth(monthDate);
  const daysInMonth = new Date(
    monthDate.getFullYear(),
    monthDate.getMonth() + 1,
    0
  ).getDate();
  const weekday = first.getDay();
  const mondayOffset = (weekday + 6) % 7;
  const cells = [];

  for (let i = 0; i < mondayOffset; i += 1) {
    cells.push(null);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(new Date(monthDate.getFullYear(), monthDate.getMonth(), day));
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return cells;
};

const App = () => {
  const [entries, setEntries] = useState({});
  const [monthDate, setMonthDate] = useState(() => startOfMonth(new Date()));

  useEffect(() => {
    const loaded = loadEntries();
    setEntries(loaded);
  }, []);

  useEffect(() => {
    saveEntries(entries);
  }, [entries]);

  const today = new Date();
  const todayKey = toKey(today);

  const calendarCells = useMemo(() => buildCalendar(monthDate), [monthDate]);
  const monthStats = useMemo(
    () => getMonthStats(entries, monthDate),
    [entries, monthDate]
  );
  const streak = useMemo(() => getStreak(entries), [entries]);

  const toggleDay = (date) => {
    if (!date) return;
    const key = toKey(date);
    if (date > new Date(today.getFullYear(), today.getMonth(), today.getDate())) {
      return;
    }
    setEntries((prev) => {
      const next = { ...prev };
      next[key] = !next[key];
      if (!next[key]) {
        delete next[key];
      }
      return next;
    });
  };

  const moveMonth = (delta) => {
    setMonthDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
    );
  };

  const resetMonth = () => {
    const monthKeys = getMonthKeys(entries, monthDate);
    if (monthKeys.length === 0) return;
    setEntries((prev) => {
      const next = { ...prev };
      monthKeys.forEach((key) => delete next[key]);
      return next;
    });
  };

  return (
    <section className="calendar-card">
      <div className="calendar-top">
        <div>
          <p className="eyebrow">Gym check-in</p>
          <h2>{formatMonth(monthDate)}</h2>
          <p className="subtle">Tap a day to mark a workout.</p>
        </div>
        <div className="top-actions">
          <button className="ghost" type="button" onClick={() => moveMonth(-1)}>
            Prev
          </button>
          <button className="ghost" type="button" onClick={() => moveMonth(1)}>
            Next
          </button>
          <button
            className="primary"
            type="button"
            onClick={() => setMonthDate(startOfMonth(today))}
          >
            Today
          </button>
        </div>
      </div>

      <div className="stats">
        <div>
          <span className="stat-label">This month</span>
          <span className="stat-value">{monthStats.completed} workouts</span>
        </div>
        <div>
          <span className="stat-label">Current streak</span>
          <span className="stat-value">{streak} days</span>
        </div>
        <button className="ghost" type="button" onClick={resetMonth}>
          Clear month
        </button>
      </div>

      <div className="calendar-grid">
        {[
          "Mon",
          "Tue",
          "Wed",
          "Thu",
          "Fri",
          "Sat",
          "Sun"
        ].map((label) => (
          <div key={label} className="weekday">
            {label}
          </div>
        ))}
        {calendarCells.map((date, index) => {
          if (!date) {
            return <div key={`empty-${index}`} className="day empty" />;
          }
          const key = toKey(date);
          const isChecked = Boolean(entries[key]);
          const isToday = key === todayKey;
          const isFuture = date > new Date(today.getFullYear(), today.getMonth(), today.getDate());

          return (
            <button
              key={key}
              className={`day ${isChecked ? "checked" : ""} ${
                isToday ? "today" : ""
              } ${isFuture ? "future" : ""}`}
              type="button"
              onClick={() => toggleDay(date)}
              title={formatDayLabel(date)}
              disabled={isFuture}
            >
              <span>{date.getDate()}</span>
              {isChecked ? <div className="dot" /> : null}
            </button>
          );
        })}
      </div>

      <div className="legend">
        <div className="legend-item">
          <span className="legend-swatch checked" /> Checked-in
        </div>
        <div className="legend-item">
          <span className="legend-swatch today" /> Today
        </div>
        <div className="legend-item">
          <span className="legend-swatch future" /> Future day
        </div>
      </div>
    </section>
  );
};

export default App;
