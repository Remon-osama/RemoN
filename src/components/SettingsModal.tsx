import {
  AlertTriangle,
  Database,
  Download,
  Globe,
  Keyboard,
  Monitor,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Sliders,
  SpellCheck2,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { LANGUAGE_LABELS, useTranslations, type AppLanguage } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { validateWorkspaceBackup } from '../db/storage';
import type { ColorShortcut, CommandActionId, PageWidthMode, ThemeMode } from '../types/remonote';
import { comboFromKeyboardEvent, findShortcutConflict, formatKeyCombo } from '../utils/shortcuts';

const ACCENT_SWATCHES = ['#2563EB', '#0EA5E9', '#16A34A', '#9333EA', '#DC2626', '#EA580C', '#0D9488'];

const FONT_FAMILIES = [
  { label: 'Public Sans (Clinical)', value: "'Public Sans', system-ui, sans-serif" },
  { label: 'Plus Jakarta Sans (Modern)', value: "'Plus Jakarta Sans', system-ui, sans-serif" },
  { label: 'Source Serif 4 (Editorial)', value: "'Source Serif 4', Georgia, serif" },
  { label: 'JetBrains Mono (Technical)', value: "'JetBrains Mono', monospace" },
];

export const SettingsModal: React.FC = () => {
  const {
    settingsOpen,
    setSettingsOpen,
    settingsTab,
    settings,
    updateSettings,
    updateShortcut,
    addShortcut,
    removeShortcut,
    restoreDefaultShortcuts,
    deleteEditorPreset,
    notes,
    folders,
    flashcards,
    templates,
    restoreFullWorkspace,
    addCustomWord,
    removeCustomWord,
    updateCommandShortcut,
    restoreDefaultCommandShortcuts,
    autoBackups,
    createAutoBackupNow,
    restoreAutoBackup,
    setActiveView,
  } = useAppStore();

  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [recordingCmdId, setRecordingCmdId] = useState<CommandActionId | null>(null);
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [customWordInput, setCustomWordInput] = useState('');
  const t = useTranslations(settings.language);

  useEffect(() => {
    if (!recordingId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecordingId(null);
        setConflictWarning(null);
        return;
      }
      const combo = comboFromKeyboardEvent(e);
      if (!combo) return;

      const conflict = findShortcutConflict(settings.shortcuts, combo, recordingId);
      if (conflict) {
        setConflictWarning(
          `Conflict detected: ${formatKeyCombo(combo)} is already assigned to "${conflict.label}".`
        );
      } else {
        setConflictWarning(null);
      }

      updateShortcut(recordingId, { keyCombo: combo });
      setRecordingId(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [recordingId, settings.shortcuts, updateShortcut]);

  useEffect(() => {
    if (!recordingCmdId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecordingCmdId(null);
        return;
      }
      const combo = comboFromKeyboardEvent(e);
      if (!combo) return;
      updateCommandShortcut(recordingCmdId, { keyCombo: combo });
      setRecordingCmdId(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [recordingCmdId, updateCommandShortcut]);

  if (!settingsOpen) return null;

  const handleAddShortcut = (type: 'text' | 'highlight') => {
    const id = `${type === 'text' ? 'tc' : 'hl'}-custom-${Date.now()}`;
    const newShortcut: ColorShortcut = {
      id,
      type,
      label: type === 'text' ? 'Custom Text Color' : 'Custom Highlight',
      color: type === 'text' ? '#0D9488' : '#FDE68A',
      keyCombo: {
        code: 'KeyU',
        key: 'U',
        alt: true,
        ctrl: false,
        shift: true,
        meta: false,
      },
    };
    addShortcut(newShortcut);
  };

  const handleExportWorkspaceBackup = () => {
    const payload = {
      app: 'RemoNOTE',
      exportedAt: new Date().toISOString(),
      notes,
      folders,
      flashcards,
      templates,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RemoNOTE_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupNotice('Full workspace backup downloaded.');
  };

  const handleImportWorkspaceBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupError(null);
    setBackupNotice(null);
    try {
      const parsed = JSON.parse(await file.text());
      const validation = validateWorkspaceBackup(parsed);
      if (!validation.valid) {
        setBackupError(validation.reason || 'Invalid RemoNOTE backup structure.');
        return;
      }
      await restoreFullWorkspace({
        notes: parsed.notes,
        folders: parsed.folders,
        flashcards: parsed.flashcards || [],
        templates: parsed.templates || templates,
        settings: parsed.settings,
      });
      setBackupNotice(
        `Backup validated and restored (${parsed.notes.length} notes, ${parsed.folders.length} folders). Safety snapshot created automatically.`
      );
    } catch {
      setBackupError('Could not parse backup JSON. File may be corrupted.');
    } finally {
      e.target.value = '';
    }
  };

  const textShortcuts = settings.shortcuts.filter((s) => s.type === 'text');
  const highlightShortcuts = settings.shortcuts.filter((s) => s.type === 'highlight');

  return (
    <div
      onClick={() => setSettingsOpen(false)}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-[82vh] rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl overflow-hidden flex"
      >
        {/* Left Settings Nav */}
        <div className="w-56 border-r border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17191E] p-3 flex flex-col gap-1 shrink-0">
          <div className="px-3 py-2 text-xs font-semibold text-neutral-400">{t.settingsTitle}</div>
          {(
            [
              { id: 'appearance', label: t.tabAppearance, Icon: Palette },
              { id: 'editor', label: t.tabEditor, Icon: Sliders },
              { id: 'shortcuts', label: t.tabShortcuts, Icon: Keyboard },
              { id: 'presets', label: t.tabPresets, Icon: Monitor },
              { id: 'backup', label: t.tabBackup, Icon: Database },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSettingsOpen(true, id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${
                settingsTab === id
                  ? 'bg-white dark:bg-[#232730] text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/50 dark:hover:bg-neutral-800/60'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {/* Right Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              {settingsTab === 'appearance' && t.tabAppearance}
              {settingsTab === 'editor' && t.tabEditor}
              {settingsTab === 'shortcuts' && t.tabShortcuts}
              {settingsTab === 'presets' && t.tabPresets}
              {settingsTab === 'backup' && t.tabBackup}
            </h2>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
            {settingsTab === 'appearance' && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-neutral-100">
                    <Globe className="w-3.5 h-3.5 text-blue-600" />
                    <span>{t.languageLabel}</span>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t.languageHint}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-0.5">
                    {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => updateSettings({ language: code })}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between ${
                          settings.language === code
                            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/35 text-blue-700 dark:text-blue-300 font-semibold'
                            : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <span>{LANGUAGE_LABELS[code]}</span>
                        <span className="text-[10px] font-mono opacity-65">{code.toUpperCase()}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-neutral-900 dark:text-neutral-100">{t.themeMode}</div>
                  <div className="grid grid-cols-3 gap-3">
                    {(
                      [
                        { id: 'light', label: t.lightMode, Icon: Sun },
                        { id: 'dark', label: t.darkCharcoal, Icon: Moon },
                        { id: 'system', label: t.systemDefault, Icon: Monitor },
                      ] as const
                    ).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateSettings({ theme: id as ThemeMode })}
                        className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                          settings.theme === id
                            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/35 text-blue-700 dark:text-blue-300'
                            : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="font-medium">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-neutral-900 dark:text-neutral-100">{t.accentColor}</div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {ACCENT_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateSettings({ accentColor: c })}
                        style={{ backgroundColor: c }}
                        className={`w-7 h-7 rounded-full border-2 ${
                          settings.accentColor === c
                            ? 'border-neutral-900 dark:border-white scale-110'
                            : 'border-transparent'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={settings.accentColor}
                      onChange={(e) => updateSettings({ accentColor: e.target.value })}
                      className="w-8 h-7 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-neutral-900 dark:text-neutral-100 mb-1.5">
                      {t.paperBgLight}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={settings.editorBgLight}
                        onChange={(e) => updateSettings({ editorBgLight: e.target.value })}
                        className="w-9 h-8 rounded border border-neutral-200 cursor-pointer"
                      />
                      <span className="font-mono text-neutral-500">{settings.editorBgLight}</span>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-900 dark:text-neutral-100 mb-1.5">
                      {t.paperBgDark}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={settings.editorBgDark}
                        onChange={(e) => updateSettings({ editorBgDark: e.target.value })}
                        className="w-9 h-8 rounded border border-neutral-700 cursor-pointer"
                      />
                      <span className="font-mono text-neutral-500">{settings.editorBgDark}</span>
                    </div>
                  </div>
                </div>
              </>
            )}

            {settingsTab === 'editor' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold mb-1.5">{t.defaultFontFamily}</label>
                    <select
                      value={settings.defaultFontFamily}
                      onChange={(e) => updateSettings({ defaultFontFamily: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                    >
                      {FONT_FAMILIES.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1.5">{t.defaultFontSize}</label>
                    <input
                      type="number"
                      min={8}
                      max={36}
                      value={settings.defaultFontSize}
                      onChange={(e) => {
                        const val = Math.max(8, Math.min(36, Number(e.target.value) || 8));
                        updateSettings({ defaultFontSize: val });
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1.5">{t.defaultPageWidth}</label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['narrow', 'centered', 'wide', 'full'] as PageWidthMode[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => updateSettings({ defaultPageWidth: w })}
                        className={`px-3 py-2 rounded-lg border capitalize ${
                          settings.defaultPageWidth === w
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                            : 'border-neutral-200 dark:border-neutral-700'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold">{t.toolbarVisibility}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['formatting', 'Text Formatting (B/I/U/Font)'],
                        ['colorStatus', 'Color Shortcut Indicators'],
                        ['alignment', 'Text Alignment'],
                        ['lists', 'Bullets, Numbered & Checklists'],
                        ['insert', 'Images, Tables, Equations'],
                        ['medical', 'Medical Symbols & Callouts'],
                        ['spacing', 'Spacing Controls'],
                        ['exportActions', 'Export & Templates'],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-2 p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={settings.toolbarVisibility[key]}
                          onChange={(e) =>
                            updateSettings({
                              toolbarVisibility: {
                                ...settings.toolbarVisibility,
                                [key]: e.target.checked,
                              },
                            })
                          }
                          className="accent-blue-600"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Bilingual Word Corrector (EN / ES) */}
                <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-neutral-100">
                        <SpellCheck2 className="w-4 h-4 text-blue-600" />
                        <span>{t.spellcheck}</span>
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {t.spellcheckDesc}
                      </p>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={settings.spellcheckEnabled}
                        onChange={(e) => updateSettings({ spellcheckEnabled: e.target.checked })}
                        className="accent-blue-600 w-4 h-4"
                      />
                    </label>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-neutral-500 mb-1.5">
                      {t.spellcheckMode}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { key: 'bilingual', langs: ['en', 'es'] as ('en' | 'es')[], label: t.spellcheckBilingual },
                          { key: 'es', langs: ['es'] as ('en' | 'es')[], label: t.spellcheckEsOnly },
                          { key: 'en', langs: ['en'] as ('en' | 'es')[], label: t.spellcheckEnOnly },
                        ] as const
                      ).map((opt) => {
                        const active =
                          opt.langs.length === settings.spellcheckLanguages.length &&
                          opt.langs.every((l) => settings.spellcheckLanguages.includes(l));
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => updateSettings({ spellcheckLanguages: opt.langs })}
                            className={`px-3 py-2 rounded-lg border text-center transition-colors ${
                              active
                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                                : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-neutral-500">
                      {t.spellcheckCustomDict}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!customWordInput.trim()) return;
                        addCustomWord(customWordInput);
                        setCustomWordInput('');
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={customWordInput}
                        onChange={(e) => setCustomWordInput(e.target.value)}
                        placeholder={t.spellcheckAddWordPlaceholder}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </form>
                    {(settings.customDictionary || []).length === 0 ? (
                      <div className="text-[11px] text-neutral-400">{t.spellcheckCustomDictEmpty}</div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(settings.customDictionary || []).map((word) => (
                          <span
                            key={word}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200"
                          >
                            <span>{word}</span>
                            <button
                              type="button"
                              onClick={() => removeCustomWord(word)}
                              className="text-neutral-400 hover:text-red-500"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {settingsTab === 'shortcuts' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-neutral-500 dark:text-neutral-400">
                    Click any shortcut button and press your desired key combination (e.g., ALT + R or CTRL + SHIFT + R).
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      restoreDefaultShortcuts();
                      setConflictWarning(null);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5 font-medium"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> {t.restoreDefaults}
                  </button>
                </div>

                {conflictWarning && (
                  <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700 text-amber-800 dark:text-amber-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{conflictWarning}</span>
                  </div>
                )}

                {/* Text Color Shortcuts */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      Text Color Shortcuts
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleAddShortcut('text')}
                      className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Text Shortcut
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {textShortcuts.map((sc) => {
                      const isRecording = recordingId === sc.id;
                      return (
                        <div
                          key={sc.id}
                          className="p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center gap-3"
                        >
                          <input
                            type="color"
                            value={sc.color === 'inherit' ? '#111827' : sc.color}
                            disabled={sc.color === 'inherit'}
                            onChange={(e) => updateShortcut(sc.id, { color: e.target.value })}
                            className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent shrink-0"
                          />
                          <input
                            type="text"
                            value={sc.label}
                            onChange={(e) => updateShortcut(sc.id, { label: e.target.value })}
                            className="flex-1 bg-transparent font-medium outline-none border-b border-transparent focus:border-blue-500"
                          />
                          <span
                            style={{ color: sc.color === 'inherit' ? undefined : sc.color }}
                            className="px-2 py-0.5 text-xs font-semibold"
                          >
                            Preview Aa
                          </span>
                          <button
                            type="button"
                            onClick={() => setRecordingId(isRecording ? null : sc.id)}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs border min-w-[130px] text-center transition-colors ${
                              isRecording
                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 animate-pulse'
                                : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900'
                            }`}
                          >
                            {isRecording ? 'Press keys...' : formatKeyCombo(sc.keyCombo)}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeShortcut(sc.id)}
                            className="p-1.5 rounded text-neutral-400 hover:text-red-500"
                            title="Remove shortcut"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Highlight Shortcuts */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      Highlight Color Shortcuts
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleAddShortcut('highlight')}
                      className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Highlight Shortcut
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {highlightShortcuts.map((sc) => {
                      const isRecording = recordingId === sc.id;
                      return (
                        <div
                          key={sc.id}
                          className="p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center gap-3"
                        >
                          <input
                            type="color"
                            value={sc.color}
                            onChange={(e) => updateShortcut(sc.id, { color: e.target.value })}
                            className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent shrink-0"
                          />
                          <input
                            type="text"
                            value={sc.label}
                            onChange={(e) => updateShortcut(sc.id, { label: e.target.value })}
                            className="flex-1 bg-transparent font-medium outline-none border-b border-transparent focus:border-blue-500"
                          />
                          <span
                            style={{ backgroundColor: sc.color }}
                            className="px-2 py-0.5 rounded text-xs font-semibold text-neutral-900"
                          >
                            Highlight
                          </span>
                          <button
                            type="button"
                            onClick={() => setRecordingId(isRecording ? null : sc.id)}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs border min-w-[130px] text-center transition-colors ${
                              isRecording
                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 animate-pulse'
                                : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900'
                            }`}
                          >
                            {isRecording ? 'Press keys...' : formatKeyCombo(sc.keyCombo)}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeShortcut(sc.id)}
                            className="p-1.5 rounded text-neutral-400 hover:text-red-500"
                            title="Remove shortcut"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Global Workspace & Command Shortcuts */}
                <div className="space-y-2 pt-3 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      Workspace &amp; Command Shortcuts
                    </h3>
                    <button
                      type="button"
                      onClick={restoreDefaultCommandShortcuts}
                      className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset Commands
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {(settings.commandShortcuts || []).map((cmd) => {
                      const isRec = recordingCmdId === cmd.id;
                      return (
                        <div
                          key={cmd.id}
                          className="p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3"
                        >
                          <span className="font-medium text-neutral-800 dark:text-neutral-200">
                            {cmd.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => setRecordingCmdId(isRec ? null : cmd.id)}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs border min-w-[140px] text-center transition-colors ${
                              isRec
                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 animate-pulse'
                                : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900'
                            }`}
                          >
                            {isRec ? 'Press keys...' : formatKeyCombo(cmd.keyCombo)}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {settingsTab === 'presets' && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="font-semibold">Saved Editor Presets</div>
                  <div className="space-y-2">
                    {settings.presets.map((pr) => (
                      <div
                        key={pr.id}
                        className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-semibold">{pr.name}</div>
                          <div className="text-[11px] text-neutral-500">{pr.description}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteEditorPreset(pr.id)}
                          className="p-1.5 rounded text-neutral-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="font-semibold">PDF Export Preferences</div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-neutral-500 mb-1">Page Size</label>
                      <select
                        value={settings.pdfOptions.pageSize}
                        onChange={(e) =>
                          updateSettings({
                            pdfOptions: {
                              ...settings.pdfOptions,
                              pageSize: e.target.value as 'A4' | 'Letter',
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                      >
                        <option value="A4">A4</option>
                        <option value="Letter">Letter</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-neutral-500 mb-1">Orientation</label>
                      <select
                        value={settings.pdfOptions.orientation}
                        onChange={(e) =>
                          updateSettings({
                            pdfOptions: {
                              ...settings.pdfOptions,
                              orientation: e.target.value as 'portrait' | 'landscape',
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                      >
                        <option value="portrait">Portrait</option>
                        <option value="landscape">Landscape</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-neutral-500 mb-1">Margins (mm)</label>
                      <input
                        type="number"
                        min={5}
                        max={35}
                        value={settings.pdfOptions.marginMm}
                        onChange={(e) =>
                          updateSettings({
                            pdfOptions: {
                              ...settings.pdfOptions,
                              marginMm: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-4 pt-1">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={settings.pdfOptions.includeHeader}
                        onChange={(e) =>
                          updateSettings({
                            pdfOptions: { ...settings.pdfOptions, includeHeader: e.target.checked },
                          })
                        }
                        className="accent-blue-600"
                      />
                      Header
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={settings.pdfOptions.includeFooter}
                        onChange={(e) =>
                          updateSettings({
                            pdfOptions: { ...settings.pdfOptions, includeFooter: e.target.checked },
                          })
                        }
                        className="accent-blue-600"
                      />
                      Footer
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={settings.pdfOptions.includePageNumbers}
                        onChange={(e) =>
                          updateSettings({
                            pdfOptions: {
                              ...settings.pdfOptions,
                              includePageNumbers: e.target.checked,
                            },
                          })
                        }
                        className="accent-blue-600"
                      />
                      Page numbers
                    </label>
                  </div>
                </div>
              </div>
            )}

            {settingsTab === 'backup' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 space-y-2">
                  <div className="font-semibold">Local-First IndexedDB Persistence &amp; Crash Protection</div>
                  <p className="text-neutral-500 dark:text-neutral-400 leading-relaxed">
                    All notes, nested folders, diagrams, annotations, flashcards, and shortcuts are stored locally in IndexedDB with continuous crash-recovery checkpoints while typing and automatic rolling snapshots.
                  </p>
                  <div className="text-[11px] text-neutral-500 tabular-nums pt-1 flex flex-wrap gap-3">
                    <span>{notes.filter((n) => !n.isTrashed).length} active notes</span>
                    <span>·</span>
                    <span>{folders.length} folders</span>
                    <span>·</span>
                    <span>{flashcards.length} flashcards</span>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView({ type: 'trash' });
                        setSettingsOpen(false);
                      }}
                      className="text-blue-600 hover:underline"
                    >
                      {notes.filter((n) => n.isTrashed).length} in Trash Recovery
                    </button>
                  </div>
                </div>

                {/* Automatic Rolling Backups */}
                <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold">Automatic Workspace Snapshots</div>
                      <div className="text-[11px] text-neutral-500">
                        {settings.lastAutoBackupAt
                          ? `Last auto-backup: ${new Date(settings.lastAutoBackupAt).toLocaleString()}`
                          : 'No auto-backup created in this session yet.'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={settings.autoBackupIntervalMinutes || 5}
                        onChange={(e) =>
                          updateSettings({ autoBackupIntervalMinutes: Number(e.target.value) })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                      >
                        <option value={2}>Every 2 min</option>
                        <option value={5}>Every 5 min</option>
                        <option value={15}>Every 15 min</option>
                        <option value={30}>Every 30 min</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          void createAutoBackupNow('Manual Snapshot');
                          setBackupNotice('Local snapshot created inside IndexedDB.');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium hover:opacity-90"
                      >
                        Snapshot Now
                      </button>
                    </div>
                  </div>

                  {autoBackups.length > 0 && (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pt-1">
                      {autoBackups.map((bak) => (
                        <div
                          key={bak.id}
                          className="px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium truncate">{bak.label}</div>
                            <div className="text-[11px] text-neutral-500 tabular-nums">
                              {new Date(bak.createdAt).toLocaleString()} · {bak.noteCount} notes · {bak.folderCount} folders
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void restoreAutoBackup(bak.id);
                              setBackupNotice(`Restored snapshot "${bak.label}".`);
                            }}
                            className="px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleExportWorkspaceBackup}
                    className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" /> Export Full Workspace Backup (.json)
                  </button>

                  <label className="px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium flex items-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" /> Validate &amp; Restore Backup (.json)
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportWorkspaceBackup}
                      className="hidden"
                    />
                  </label>
                </div>

                {backupNotice && (
                  <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {backupNotice}
                  </div>
                )}
                {backupError && (
                  <div className="text-xs font-medium text-red-600 dark:text-red-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{backupError}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
