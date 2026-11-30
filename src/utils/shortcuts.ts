import type { ColorShortcut, KeyCombo } from '../types/remonote';

export const IS_MAC =
  typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(navigator.platform);

export const SECONDARY_HIGHLIGHT_COMBO: KeyCombo = {
  code: 'KeyH',
  key: 'H',
  alt: true,
  ctrl: false,
  shift: false,
  meta: false,
};

export const SECONDARY_TEXT_COLOR_COMBO: KeyCombo = {
  code: 'KeyC',
  key: 'C',
  alt: true,
  ctrl: false,
  shift: false,
  meta: false,
};

export function formatKeyCombo(combo: KeyCombo): string {
  const parts: string[] = [];
  if (combo.ctrl) parts.push(IS_MAC ? 'Ctrl' : 'CTRL');
  if (combo.alt) parts.push(IS_MAC ? 'Option' : 'ALT');
  if (combo.shift) parts.push('SHIFT');
  if (combo.meta) parts.push(IS_MAC ? 'Cmd' : 'WIN');
  parts.push(combo.key.toUpperCase());
  return parts.join(' + ');
}

export function eventMatchesCombo(e: KeyboardEvent, combo: KeyCombo): boolean {
  const isAltGraph = typeof e.getModifierState === 'function' && e.getModifierState('AltGraph');
  const effectiveCtrl = isAltGraph ? false : e.ctrlKey;
  if (e.altKey !== combo.alt) return false;
  if (effectiveCtrl !== combo.ctrl) return false;
  if (e.shiftKey !== combo.shift) return false;
  if (e.metaKey !== combo.meta) return false;

  // Match by physical key code first (reliable on macOS Option+key where e.key produces special glyphs like œ, ∑, ¡)
  if (combo.code && e.code === combo.code) return true;
  if (e.key.toLowerCase() === combo.key.toLowerCase()) return true;
  return false;
}

export function comboFromKeyboardEvent(e: KeyboardEvent): KeyCombo | null {
  const modifierKeys = new Set(['Alt', 'Control', 'Shift', 'Meta', 'OS', 'CapsLock', 'Tab']);
  if (modifierKeys.has(e.key)) return null;

  let displayKey = e.key;
  if (e.code.startsWith('Key')) displayKey = e.code.slice(3);
  else if (e.code.startsWith('Digit')) displayKey = e.code.slice(5);

  return {
    code: e.code,
    key: displayKey.toUpperCase(),
    alt: e.altKey,
    ctrl: e.ctrlKey,
    shift: e.shiftKey,
    meta: e.metaKey,
  };
}

export function findShortcutConflict(
  shortcuts: ColorShortcut[],
  candidate: KeyCombo,
  excludeId?: string
): ColorShortcut | undefined {
  return shortcuts.find(
    (s) =>
      s.id !== excludeId &&
      s.keyCombo.alt === candidate.alt &&
      s.keyCombo.ctrl === candidate.ctrl &&
      s.keyCombo.shift === candidate.shift &&
      s.keyCombo.meta === candidate.meta &&
      (s.keyCombo.code === candidate.code ||
        s.keyCombo.key.toUpperCase() === candidate.key.toUpperCase())
  );
}
