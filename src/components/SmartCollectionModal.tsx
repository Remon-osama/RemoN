import { Filter, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

export function SmartCollectionModal() {
  const {
    smartCollectionModalOpen,
    setSmartCollectionModalOpen,
    folders,
    notes,
    settings,
    addSmartCollection,
    setActiveView,
  } = useAppStore();
  const { t } = useTranslation(settings.language);

  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🗂️');
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [modifiedWithinDays, setModifiedWithinDays] = useState<string>('any');
  const [onlyHighYield, setOnlyHighYield] = useState(false);
  const [onlyUnfinished, setOnlyUnfinished] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  useEffect(() => {
    if (smartCollectionModalOpen) {
      setName('');
      setIcon('🗂️');
      setSelectedFolderIds([]);
      setSelectedTags([]);
      setCustomTagInput('');
      setModifiedWithinDays('any');
      setOnlyHighYield(false);
      setOnlyUnfinished(false);
      setOnlyFavorites(false);
    }
  }, [smartCollectionModalOpen]);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const n of notes) {
      if (n.isTrashed) continue;
      for (const tg of n.tags) s.add(tg);
    }
    return Array.from(s).sort();
  }, [notes]);

  if (!smartCollectionModalOpen) return null;

  const toggleFolder = (id: string) => {
    setSelectedFolderIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleTag = (tg: string) => {
    setSelectedTags((prev) =>
      prev.includes(tg) ? prev.filter((x) => x !== tg) : [...prev, tg]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const extraTags = customTagInput
      .split(',')
      .map((s) => s.trim().replace(/^#/, ''))
      .filter(Boolean);
    const mergedTags = Array.from(new Set([...selectedTags, ...extraTags]));
    const id = `sc_${Date.now().toString(36)}`;
    addSmartCollection({
      id,
      name: name.trim(),
      icon: icon.trim() || '🗂️',
      folderIds: selectedFolderIds,
      tags: mergedTags,
      modifiedWithinDays: modifiedWithinDays === 'any' ? null : Number(modifiedWithinDays),
      onlyHighYield,
      onlyUnfinished,
      onlyFavorites,
    });
    setActiveView({ type: 'smart-collection', collectionId: id });
    setSmartCollectionModalOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => setSmartCollectionModalOpen(false)}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-white dark:bg-[#1B1E25] border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Filter className="w-4 h-4 text-blue-600" />
            <span>{t('newCollection')}</span>
          </div>
          <button
            type="button"
            onClick={() => setSmartCollectionModalOpen(false)}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto text-xs">
          <div className="flex gap-2">
            <input
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className="w-12 text-center px-2 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#14161A]"
              maxLength={4}
            />
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Cardiology High-Yield, Exam Review..."
              className="flex-1 px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#14161A] focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <div className="font-medium text-neutral-600 dark:text-neutral-300 mb-1.5">
              Filter by Folders (leave empty for all folders)
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#14161A]">
              {folders.map((f) => {
                const active = selectedFolderIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => toggleFolder(f.id)}
                    className={`px-2 py-1 rounded-md border text-[11px] transition-colors ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-[#1E2128] border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {f.icon} {f.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="font-medium text-neutral-600 dark:text-neutral-300 mb-1.5">
              Filter by Tags
            </div>
            {allTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {allTags.map((tg) => {
                  const active = selectedTags.includes(tg);
                  return (
                    <button
                      key={tg}
                      type="button"
                      onClick={() => toggleTag(tg)}
                      className={`px-2 py-0.5 rounded-md border text-[11px] ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-neutral-50 dark:bg-[#14161A] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      #{tg}
                    </button>
                  );
                })}
              </div>
            )}
            <input
              value={customTagInput}
              onChange={(e) => setCustomTagInput(e.target.value)}
              placeholder="Or type additional tags (comma separated, e.g. NeedsReview, cardio)"
              className="w-full px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#14161A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                Modification Date
              </label>
              <select
                value={modifiedWithinDays}
                onChange={(e) => setModifiedWithinDays(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#14161A]"
              >
                <option value="any">Any time</option>
                <option value="1">Modified today (24h)</option>
                <option value="7">Modified this week (7 days)</option>
                <option value="30">Modified last 30 days</option>
              </select>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyHighYield}
                  onChange={(e) => setOnlyHighYield(e.target.checked)}
                />
                <span>Only High-Yield notes</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyUnfinished}
                  onChange={(e) => setOnlyUnfinished(e.target.checked)}
                />
                <span>Only Unfinished notes</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyFavorites}
                  onChange={(e) => setOnlyFavorites(e.target.checked)}
                />
                <span>Only Favorite notes</span>
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-4 py-3 border-t border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => setSmartCollectionModalOpen(false)}
            className="px-3 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
          >
            Save Smart Collection
          </button>
        </div>
      </form>
    </div>
  );
}
