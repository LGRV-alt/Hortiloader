export function getCurrentWeek(d) {
  // Copy date so don't modify original
  d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  // Set to nearest Thursday: current date + 4 - current day number
  // Make Sunday's day number 7
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  // Get first day of year
  var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  // Calculate full weeks to nearest Thursday
  var weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  // Return array of year and week number
  return weekNo;
  // return [d.getUTCFullYear(), weekNo];
}

// The ISO week-numbering year for a date. Differs from the calendar year
// around New Year, e.g. Jan 1-3 2027 belong to week 53 of 2026.
export function getCurrentWeekYear(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return t.getUTCFullYear();
}

// Number of ISO weeks (52 or 53) in a year. Dec 28 is always in the last
// ISO week of its year. Year 0 is the app's legacy key for 2024.
export function getWeeksInYear(year) {
  const y = Number(year) === 0 ? 2024 : Number(year);
  return getCurrentWeek(new Date(y, 11, 28));
}

const WEEKDAY_NAMES = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

// True if the board column for `dayName` in `week`/`year` is today.
export function isToday(dayName, week, year, now = new Date()) {
  return (
    Number(week) === getCurrentWeek(now) &&
    Number(year) === getCurrentWeekYear(now) &&
    String(dayName).toLowerCase() === WEEKDAY_NAMES[now.getDay()]
  );
}
