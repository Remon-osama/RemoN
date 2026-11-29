import { BookmarkPlus, Check, RotateCcw } from 'lucide-react';
import React, { useState } from 'react';
import { DEFAULT_SPACING, SPACING_QUICK_PRESETS } from '../data/seedData';
import { useTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { Note, SpacingConfig } from '../types/remonote';

interface SpacingPanelProps {
  note: Note;
  onUpdateSpacing: (spacing: SpacingConfig) => void;
  onApplyPreset: (presetId: string) => void;
  onClose: () => void;
}

export const SpacingPanel: React.FC<SpacingPanelProps> = ({
  note,
  onUpdateSpacing,
  onApplyPreset,
  onClose,
}) => {
  const { settings, addEditorPreset } = useAppStore();
  const t = useTranslations(settings.language);
  const [presetName, setPresetName] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const s = note.spacing;

  const setField = (key: keyof SpacingConfig, val: number) => {
    onUpdateSpacing({
      ...s,
      [key]: val,
    });
  };

  const handleSaveCustomPreset = () => {
    if (!presetName.trim()) return;
    addEditorPreset({
      id: `preset-${Date.now()}`,
      name: presetName.trim(),
      description: `Line ${s.lineHeight}, Para ${s.spaceBefore}/${s.spaceAfter}px, ${note.fontSize}px`,
      fontFamily: note.fontFamily,
      fontSize: note.fontSize,
      pageWidth: note.pageWidth,
      spacing: { ...s },
    });
    setPresetName('');
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const clampField = (key: keyof SpacingConfig, raw: number, min: number, max: number) => {
    if (Number.isNaN(raw)) return;
    const clamped = Math.min(max, Math.max(min, raw));
    setField(key, key === 'lineHeight' ? Math.round(clamped * 100) / 100 : Math.round(clamped));
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="w-88 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-4 z-50 text-xs space-y-4 max-h-[80vh] overflow-y-auto"
    >
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t.spacingTitle}
          </h3>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            {t.spacingSubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onUpdateSpacing({ ...DEFAULT_SPACING })}
          className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          title="Reset"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Quick Density Presets */}
      <div>
        <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
          {t.densityPresets}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {SPACING_QUICK_PRESETS.map((p) => {
            const isMatch =
              Math.abs(s.lineHeight - p.spacing.lineHeight) < 0.02 &&
              s.spaceAfter === p.spacing.spaceAfter;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onUpdateSpacing({ ...p.spacing })}
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${
                  isMatch
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Independent Controls */}
      <div className="space-y-3 pt-1 border-t border-neutral-200 dark:border-neutral-800">
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="font-medium text-neutral-700 dark:text-neutral-200">{t.lineHeight}</span>
            <input
              type="number"
              min={0.8}
              max={3.0}
              step={0.05}
              value={s.lineHeight}
              onChange={(e) => clampField('lineHeight', Number(e.target.value), 0.8, 3.0)}
              className="w-16 px-1.5 py-0.5 text-right tabular-nums font-mono text-[11px] rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 outline-none focus:border-blue-500"
            />
          </div>
          <input
            type="range"
            min={0.9}
            max={2.6}
            step={0.05}
            value={s.lineHeight}
            onChange={(e) => clampField('lineHeight', Number(e.target.value), 0.8, 3.0)}
            className="w-full accent-blue-600"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-200">{t.beforePara}</span>
              <div className="flex items-center gap-0.5">
                <input
                  type="number"
                  min={0}
                  max={48}
                  step={1}
                  value={s.spaceBefore}
                  onChange={(e) => clampField('spaceBefore', Number(e.target.value), 0, 48)}
                  className="w-12 px-1 py-0.5 text-right tabular-nums font-mono text-[11px] rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 outline-none focus:border-blue-500"
                />
                <span className="text-[10px] text-neutral-400">px</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <input
                type="range"
                min={0}
                max={32}
                step={1}
                value={Math.min(32, s.spaceBefore)}
                onChange={(e) => clampField('spaceBefore', Number(e.target.value), 0, 48)}
                className="w-full accent-blue-600"
              />
              <button
                type="button"
                onClick={() => setField('spaceBefore', 0)}
                className="px-1.5 py-0.5 text-[10px] rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                0
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-200">{t.afterPara}</span>
              <div className="flex items-center gap-0.5">
                <input
                  type="number"
                  min={0}
                  max={48}
                  step={1}
                  value={s.spaceAfter}
                  onChange={(e) => clampField('spaceAfter', Number(e.target.value), 0, 48)}
                  className="w-12 px-1 py-0.5 text-right tabular-nums font-mono text-[11px] rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 outline-none focus:border-blue-500"
                />
                <span className="text-[10px] text-neutral-400">px</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <input
                type="range"
                min={0}
                max={36}
                step={1}
                value={Math.min(36, s.spaceAfter)}
                onChange={(e) => clampField('spaceAfter', Number(e.target.value), 0, 48)}
                className="w-full accent-blue-600"
              />
              <button
                type="button"
                onClick={() => setField('spaceAfter', 0)}
                className="px-1.5 py-0.5 text-[10px] rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                0
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-200">{t.headingGap}</span>
              <div className="flex items-center gap-0.5">
                <input
                  type="number"
                  min={0}
                  max={48}
                  step={1}
                  value={s.headingGap}
                  onChange={(e) => clampField('headingGap', Number(e.target.value), 0, 48)}
                  className="w-12 px-1 py-0.5 text-right tabular-nums font-mono text-[11px] rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 outline-none focus:border-blue-500"
                />
                <span className="text-[10px] text-neutral-400">px</span>
              </div>
            </div>
            <input
              type="range"
              min={2}
              max={36}
              step={1}
              value={Math.min(36, s.headingGap)}
              onChange={(e) => clampField('headingGap', Number(e.target.value), 0, 48)}
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-200">{t.listGap}</span>
              <div className="flex items-center gap-0.5">
                <input
                  type="number"
                  min={0}
                  max={32}
                  step={1}
                  value={s.listGap}
                  onChange={(e) => clampField('listGap', Number(e.target.value), 0, 32)}
                  className="w-12 px-1 py-0.5 text-right tabular-nums font-mono text-[11px] rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 outline-none focus:border-blue-500"
                />
                <span className="text-[10px] text-neutral-400">px</span>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={Math.min(20, s.listGap)}
              onChange={(e) => clampField('listGap', Number(e.target.value), 0, 32)}
              className="w-full accent-blue-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-200">{t.paraIndent}</span>
              <div className="flex items-center gap-0.5">
                <input
                  type="number"
                  min={0}
                  max={72}
                  step={2}
                  value={s.textIndent}
                  onChange={(e) => clampField('textIndent', Number(e.target.value), 0, 72)}
                  className="w-12 px-1 py-0.5 text-right tabular-nums font-mono text-[11px] rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 outline-none focus:border-blue-500"
                />
                <span className="text-[10px] text-neutral-400">px</span>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={48}
              step={2}
              value={Math.min(48, s.textIndent)}
              onChange={(e) => clampField('textIndent', Number(e.target.value), 0, 72)}
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-200">{t.sideMargins}</span>
              <div className="flex items-center gap-0.5">
                <input
                  type="number"
                  min={12}
                  max={120}
                  step={4}
                  value={s.pageMarginX}
                  onChange={(e) => clampField('pageMarginX', Number(e.target.value), 12, 120)}
                  className="w-12 px-1 py-0.5 text-right tabular-nums font-mono text-[11px] rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 outline-none focus:border-blue-500"
                />
                <span className="text-[10px] text-neutral-400">px</span>
              </div>
            </div>
            <input
              type="range"
              min={16}
              max={96}
              step={4}
              value={Math.min(96, Math.max(16, s.pageMarginX))}
              onChange={(e) => clampField('pageMarginX', Number(e.target.value), 12, 120)}
              className="w-full accent-blue-600"
            />
          </div>
        </div>
      </div>

      {/* Saved Editor Presets */}
      <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
        <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
          {t.savedPresets}
        </div>
        <div className="space-y-1">
          {settings.presets.map((pr) => (
            <button
              key={pr.id}
              type="button"
              onClick={() => {
                onApplyPreset(pr.id);
                onClose();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center justify-between gap-2"
            >
              <span className="font-medium text-neutral-800 dark:text-neutral-200">{pr.name}</span>
              <span className="text-[10px] text-neutral-400 truncate max-w-[150px]">
                {pr.description}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 pt-1">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder={t.savePresetPlaceholder}
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={handleSaveCustomPreset}
            className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-medium flex items-center gap-1 hover:bg-blue-700"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
            {t.save}
          </button>
        </div>
      </div>
    </div>
  );
};
