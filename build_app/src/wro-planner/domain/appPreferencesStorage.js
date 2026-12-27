/**
 * @fileoverview App preferences storage for WRO Planner
 * Persists UI preferences like font scale in localStorage
 */

const STORAGE_KEY = 'wro-planner-preferences';

/** Líneas que siguen al cursor: finas y suaves de entrada. */
export const CURSOR_DEFAULTS = { cursorColor: '#ff0000ff', cursorWidth: 1, cursorAlpha: 0.35 };

const DEFAULT_PREFERENCES = {
  fontScale: 1, // Normal
  ...CURSOR_DEFAULTS
};

/**
 * Load app preferences from localStorage
 * @returns {Object} Preferences object with fontScale
 */
export function loadAppPreferences() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(stored);
    return Object.fromEntries(
      Object.entries(DEFAULT_PREFERENCES).map(([key, value]) => [key, parsed[key] ?? value])
    );
  } catch (err) {
    console.warn('Failed to load app preferences:', err);
    return { ...DEFAULT_PREFERENCES };
  }
}

/**
 * Save app preferences to localStorage
 * @param {Object} preferences - Preferences to save
 */
export function saveAppPreferences(preferences) {
  try {
    // Se mezcla con lo guardado para que cambiar una preferencia no borre las otras.
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadAppPreferences(), ...preferences }));
  } catch (err) {
    console.error('Failed to save app preferences:', err);
  }
}
