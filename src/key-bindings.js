export const DEFAULT_KEY_BINDINGS = Object.freeze({
  shoot:'Space',drive:'KeyE',steal:'KeyF',block:'KeyG',
  signature:'KeyQ',assist:'KeyR',pass:'KeyP',sprint:'ControlLeft',pause:'KeyL'
});

const RESERVED_CODES = new Set([
  'KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
  'KeyZ','KeyX','KeyC','KeyL','ShiftLeft','ShiftRight','Escape'
]);
const VALID_CODES = /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|Space|ControlLeft|ControlRight|AltLeft|AltRight|F(?:[1-9]|1[0-2]))$/;

/**
 * Discard stale/unsafe persisted bindings. In particular, pause is always L,
 * and movement/dribble keys can never be reassigned to an action by old saves.
 */
export function normalizeKeyBindings(saved) {
  const normalized = { ...DEFAULT_KEY_BINDINGS };
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return normalized;

  const used = new Set([
    ...RESERVED_CODES,
    ...Object.entries(DEFAULT_KEY_BINDINGS)
      .filter(([name]) => name !== 'pause')
      .map(([, code]) => code)
  ]);

  for (const name of Object.keys(DEFAULT_KEY_BINDINGS)) {
    if (name === 'pause') continue;
    const candidate = saved[name];
    if (candidate === DEFAULT_KEY_BINDINGS[name]) continue;
    if (typeof candidate !== 'string' || !VALID_CODES.test(candidate)) continue;
    if (used.has(candidate)) continue;
    normalized[name] = candidate;
    used.add(candidate);
  }

  normalized.pause = 'KeyL';
  return normalized;
}
const PAUSE_FOCUS_BLOCKER = 'button,a,input,select,textarea,[role="button"],[contenteditable]:not([contenteditable="false"])';

/**
 * Only treat an unmodified physical L press on the game surface as a pause
 * shortcut. Keys sent while a UI control is focused must not activate pause.
 */
export function isPauseShortcut(event) {
  if (!event || event.code !== 'KeyL' || event.repeat) return false;
  if (event.ctrlKey || event.altKey || event.metaKey) return false;
  const target = event.target;
  if (target?.isContentEditable) return false;
  if (typeof target?.closest === 'function' && target.closest(PAUSE_FOCUS_BLOCKER)) return false;
  return true;
}
