import { Check, Star, X, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

export function QuickCaptureModal() {
  const {
    quickCaptureOpen,
    setQuickCaptureOpen,
    folders,
    activeView,
    settings,
    createNote,
  } = useAppStore();
  const { t } = useTranslation(settings.language);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [folderId, setFolderId] = useState<string>('');
  const [tagsInput, setTagsInput] = useState('');
  const [isHighYield, setIsHighYield] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (quickCaptureOpen) {
      setTitle('');
      setBody('');
      setTagsInput('');
      setIsHighYield(false);
      setSavedToast(false);
      setFolderId(activeView.type === 'folder' ? activeView.folderId : '');
      setTimeout(() => titleRef.current?.focus(), 20);
    }
  }, [quickCaptureOpen, activeView]);

  if (!quickCaptureOpen) return null;

  const handleSave = (openImmediately: boolean) => {
    const cleanTitle = title.trim() || `Quick Note — ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const lines = body
      .split(/\r?\n/)
      .map((l) => l.trimEnd());
    const contentNodes =
      lines.some((l) => l.length > 0)
        ? lines.map((line) =>
            line
              ? { type: 'paragraph', content: [{ type: 'text', text: line }] }
              : { type: 'paragraph' }
          )
        : [{ type: 'paragraph' }];

    const tags = tagsInput
      .split(',')
      .map((s) => s.trim().replace(/^#/, ''))
      .filter(Boolean);

    createNote({
      title: cleanTitle,
      folderId: folderId || null,
      tags,
      isHighYield,
      isUnfinished: true,
      contentJSON: { type: 'doc', content: contentNodes },
      openImmediately,
    });

    if (openImmediately) {
      setQuickCaptureOpen(false);
    } else {
      setSavedToast(true);
      setTitle('');
      setBody('');
      setTimeout(() => {
        setSavedToast(false);
        setQuickCaptureOpen(false);
      }, 600);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => setQuickCaptureOpen(false)}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#1B1E25] border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setQuickCaptureOpen(false);
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            handleSave(false);
          }
        }}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            <Zap className="w-4 h-4 text-amber-500" />
            <span>{t('quickCapture')}</span>
          </div>
          <button
            type="button"
            onClick={() => setQuickCaptureOpen(false)}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Topic, clinical pearl, or differential..."
            className="w-full px-3 py-2 text-sm font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#14161A] focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={5}
            placeholder="Type rapid notes here... (Ctrl/Cmd + Enter to save without leaving current note)"
            className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#14161A] focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                Destination Folder
              </label>
              <select
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14161A]"
              >
                <option value="">Unfiled / Workspace Root</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.icon} {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                Tags (comma separated)
              </label>
              <input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="cardio, high-yield, rounds"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14161A]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setIsHighYield((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-colors ${
                isHighYield
                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400'
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              <span>High-Yield</span>
            </button>

            <div className="flex items-center gap-2">
              {savedToast && (
                <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  <Check className="w-3.5 h-3.5" /> Saved
                </span>
              )}
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 whitespace-nowrap"
              >
                Save &amp; Stay
              </button>
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap"
              >
                Save &amp; Open Note
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
