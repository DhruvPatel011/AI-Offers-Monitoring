export function readPreference(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writePreference(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const settingsPreferenceKey = 'aow-display-preferences';
export const localeOptions = {'en-IN': 'English (India)', 'en-GB': 'English (UK)', 'en-US': 'English (US)'};
export const timeOptions = {india: 'India Standard Time', local: 'Device time zone', utc: 'Coordinated Universal Time'};
export const startOptions = {dashboard: 'Dashboard', news: 'News', tools: 'Tools', apis: 'APIs',
  models: 'Models', offers: 'Offers', developer: 'Developer', 'my-hub': 'My Hub'};

const defaults = { locale: 'en-IN', timeZone: 'india', start: 'dashboard', density: 'comfortable',
  reduceMotion: false, reminders: true, followed: true };

export function settingsPreferences() {
  const data = readPreference(settingsPreferenceKey, {});
  return {
    locale: Object.hasOwn(localeOptions, data.locale) ? data.locale : defaults.locale,
    timeZone: Object.hasOwn(timeOptions, data.timeZone) ? data.timeZone : defaults.timeZone,
    start: Object.hasOwn(startOptions, data.start) ? data.start : defaults.start,
    density: data.density === 'compact' ? 'compact' : defaults.density,
    reduceMotion: data.reduceMotion === true,
    reminders: data.reminders !== false,
    followed: data.followed !== false
  };
}

export function saveSetting(key, value) {
  const saved = writePreference(settingsPreferenceKey, {...settingsPreferences(), [key]: value});
  if (saved) window.dispatchEvent(new Event('settings-preferences'));
  return saved;
}

export function themePreference() {
  try {
    const value = localStorage.getItem('aow-theme');
    if (['light', 'dark', 'system'].includes(value)) return value;
  } catch {}
  return 'light';
}
