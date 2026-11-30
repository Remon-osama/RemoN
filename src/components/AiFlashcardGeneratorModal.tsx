import {
  AlertTriangle,
  ArrowRight,
  Check,
  Crop,
  ImagePlus,
  Layers,
  Loader2,
  Maximize2,
  Pencil,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  generateMedicalFlashcardFromImage,
  generateMedicalFlashcardFromText,
  loadSavedGeminiApiKey,
} from '../services/geminiClient';
import { useAppStore } from '../store/useAppStore';
import type { FlashcardDraftPreview, FloatingImage } from '../types/remonote';
import { ImageAnnotatorModal } from './ImageAnnotatorModal';

export const AiFlashcardGeneratorModal: React.FC = () => {
  const {
    flashcardGeneratorRequest,
    closeFlashcardGenerator,
    flashcards,
    aiPrefs,
    settings,
    addFlashcard,
    setSettingsOpen,
  } = useAppStore();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<FlashcardDraftPreview | null>(null);
  const [tagsText, setTagsText] = useState('');
  const [extraInstruction, setExtraInstruction] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [annotating, setAnnotating] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [generatedSessionQuestions, setGeneratedSessionQuestions] = useState<string[]>([]);

  const replaceImageInputRef = useRef<HTMLInputElement>(null);

  const req = flashcardGeneratorRequest;
  const ctx = req?.context || null;

  const existingNoteQuestions = useMemo(() => {
    const noteId = ctx?.noteId;
    const fromStore = flashcards
      .filter((c) => !noteId || c.sourceNoteId === noteId || c.noteId === noteId)
      .map((c) => c.front);
    return [...fromStore, ...generatedSessionQuestions];
  }, [flashcards, ctx?.noteId, generatedSessionQuestions]);

  const runGeneration = async (opts?: {
    overrideImageSrc?: string;
    extra?: string;
    avoidList?: string[];
  }) => {
    if (!req) return;
    if (!loadSavedGeminiApiKey() && !aiPrefs.proxyUrl.trim()) {
      setError('Gemini API key is not configured yet. Open AI Assistant Settings to paste your key.');
      return;
    }

    setLoading(true);
    setError(null);
    setSavedNotice(null);

    try {
      const avoid = opts?.avoidList ?? existingNoteQuestions;
      if (opts?.overrideImageSrc || req.mode === 'image') {
        const imgSrc = opts?.overrideImageSrc || ctx?.selectedImage?.src || '';
        if (!imgSrc) {
          setError('No image selected. Upload or select a diagram first.');
          setLoading(false);
          return;
        }
        const generated = await generateMedicalFlashcardFromImage({
          imageSrc: imgSrc,
          imageCaption: ctx?.selectedImage?.caption,
          imageOcrText: ctx?.selectedImage?.ocrText,
          context: ctx,
          existingQuestions: avoid,
          extraInstruction: opts?.extra,
          fallbackLanguage: settings.language,
        });
        // Preserve existing annotations & crop if came from a note FloatingImage
        if (!opts?.overrideImageSrc && ctx?.selectedImage) {
          generated.imageAnnotations = ctx.selectedImage.annotations;
          generated.imageCropRect = ctx.selectedImage.cropRect;
        }
        setDraft(generated);
        setTagsText(generated.tags.join(', '));
      } else if (req.mode === 'text' && ctx) {
        const generated = await generateMedicalFlashcardFromText({
          context: ctx,
          existingQuestions: avoid,
          extraInstruction: opts?.extra,
          fallbackLanguage: settings.language,
        });
        setDraft(generated);
        setTagsText(generated.tags.join(', '));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Flashcard generation failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!req) {
      setDraft(null);
      setError(null);
      setLoading(false);
      setSavedNotice(null);
      setExtraInstruction('');
      setGeneratedSessionQuestions([]);
      return;
    }

    if (req.mode === 'empty-guide') {
      setDraft(null);
      setError(null);
      setLoading(false);
      return;
    }

    void runGeneration();
  }, [req?.seq]);

  if (!req) return null;

  const commitDraftToDeck = (): boolean => {
    if (!draft || !draft.front.trim() || !draft.back.trim()) return false;
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    addFlashcard({
      front: draft.front.trim(),
      back: draft.back.trim(),
      clinicalVignette: draft.clinicalVignette?.trim() || '',
      explanation: draft.explanation?.trim() || '',
      noteBasis: draft.noteBasis,
      additionalContextNote: draft.additionalContextNote?.trim() || '',
      tags,
      noteId: ctx?.noteId ?? null,
      noteTitle: ctx?.noteTitle || 'Standalone Card',
      sourceNoteId: ctx?.noteId ?? null,
      sourceNoteTitle: ctx?.noteTitle || 'Standalone Card',
      sourceBlockId: ctx?.sourceBlockId ?? null,
      notebookId: ctx?.notebookId ?? null,
      notebookName: ctx?.notebookName || 'Personal Notebook',
      subjectId: ctx?.subjectId ?? null,
      subjectName: ctx?.subjectName || 'General Medicine',
      topic: draft.topic.trim() || ctx?.topic || ctx?.noteTitle || 'Core Clinical Concepts',
      isAiGenerated: true,
      imageDataUrl: draft.imageDataUrl ?? null,
      imageSide: draft.imageSide || 'front',
      imageAnnotations: draft.imageAnnotations,
      imageCropRect: draft.imageCropRect,
      imageCaption: draft.imageCaption,
    });
    setGeneratedSessionQuestions((prev) => [...prev, draft.front.trim()]);
    return true;
  };

  const handleUploadOrReplaceImage = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      if (req.mode === 'empty-guide' && !draft) {
        void runGeneration({ overrideImageSrc: dataUrl });
      } else if (draft) {
        setDraft({
          ...draft,
          imageDataUrl: dataUrl,
          imageAnnotations: [],
          imageCropRect: undefined,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const renderAnnotatorImageObj = (): FloatingImage | null => {
    if (!draft?.imageDataUrl) return null;
    return {
      id: 'draft-fc-img',
      src: draft.imageDataUrl,
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      rotation: 0,
      opacity: 1,
      zIndex: 1,
      locked: false,
      borderStyle: 'none',
      shadowStyle: 'none',
      caption: draft.imageCaption || '',
      ocrText: '',
      wrapText: false,
      annotations: draft.imageAnnotations || [],
      cropRect: draft.imageCropRect,
    };
  };

  return (
    <div
      onClick={closeFlashcardGenerator}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                AI Medical Flashcard Preview
              </h2>
              {ctx && (
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                  {ctx.notebookName} · {ctx.subjectName} · {ctx.noteTitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={closeFlashcardGenerator}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {req.mode === 'empty-guide' && !draft && !loading && !error && (
            <div className="py-6 text-center space-y-4 max-w-md mx-auto">
              <Layers className="w-8 h-8 text-blue-600 mx-auto" />
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  Select Text or an Image First
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  Highlight any concept, clinical pearl, or paragraph inside your note—or click any diagram/photo—then press <kbd className="px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 font-mono">ALT + F</kbd> to generate a focused flashcard with Gemini.
                </p>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => replaceImageInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 flex items-center gap-1.5"
                >
                  <ImagePlus className="w-3.5 h-3.5" /> Generate from Uploaded Image
                </button>
                <button
                  type="button"
                  onClick={closeFlashcardGenerator}
                  className="px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  Back to Note
                </button>
              </div>
            </div>
          )}

          {loading && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-neutral-500">
              <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
              <div className="font-medium text-neutral-700 dark:text-neutral-300">
                Synthesizing university-level medical flashcard...
              </div>
              <div className="text-[11px] text-neutral-400">
                Checking note context &amp; avoiding duplicate questions
              </div>
            </div>
          )}

          {error && !loading && (
            <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 space-y-2.5 text-red-800 dark:text-red-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>{error}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    closeFlashcardGenerator();
                    setSettingsOpen(true, 'ai');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 inline-flex items-center gap-1"
                >
                  Open AI Settings <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => void runGeneration()}
                  className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/40"
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {savedNotice && (
            <div className="px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" /> {savedNotice}
            </div>
          )}

          {draft && !loading && (
            <div className="space-y-4">
              {/* Source basis indicator */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/40 text-[11px]">
                <span className="font-medium text-neutral-700 dark:text-neutral-300">
                  {draft.noteBasis === 'from-notes'
                    ? 'Source: Strictly from your notes'
                    : draft.noteBasis === 'mixed'
                      ? 'Source: Your notes + clinical context'
                      : 'Source: Additional clinical context'}
                </span>
                {draft.additionalContextNote && (
                  <span className="text-neutral-500 truncate max-w-md" title={draft.additionalContextNote}>
                    {draft.additionalContextNote}
                  </span>
                )}
              </div>

              {/* Image section (if present or attachable) */}
              {draft.imageDataUrl ? (
                <div className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                      Flashcard Image
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={draft.imageSide || 'front'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            imageSide: e.target.value as 'front' | 'back' | 'both',
                          })
                        }
                        className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-[11px]"
                      >
                        <option value="front">Show on Front</option>
                        <option value="back">Show on Back</option>
                        <option value="both">Show on Front &amp; Back</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setZoomOpen(true)}
                        className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1"
                      >
                        <Maximize2 className="w-3 h-3" /> Zoom
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnnotating(true)}
                        className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" /> Crop &amp; Annotate
                      </button>
                      <button
                        type="button"
                        onClick={() => replaceImageInputRef.current?.click()}
                        className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1"
                      >
                        <Upload className="w-3 h-3" /> Replace
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            imageDataUrl: null,
                            imageAnnotations: undefined,
                            imageCropRect: undefined,
                          })
                        }
                        className="p-1 rounded text-neutral-400 hover:text-red-500"
                        title="Remove image from flashcard"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-center bg-white dark:bg-neutral-950 rounded-lg border border-neutral-200/80 dark:border-neutral-800 p-2">
                    <img
                      src={draft.imageDataUrl}
                      alt={draft.imageCaption || 'Flashcard medical visual'}
                      onClick={() => setZoomOpen(true)}
                      style={
                        draft.imageCropRect
                          ? {
                              clipPath: `inset(${draft.imageCropRect.y}% ${Math.max(0, 100 - draft.imageCropRect.x - draft.imageCropRect.w)}% ${Math.max(0, 100 - draft.imageCropRect.y - draft.imageCropRect.h)}% ${draft.imageCropRect.x}%)`,
                            }
                          : undefined
                      }
                      className="max-h-44 object-contain rounded cursor-zoom-in"
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => replaceImageInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 flex items-center gap-1.5"
                >
                  <ImagePlus className="w-3.5 h-3.5" /> Attach optional image to this flashcard
                </button>
              )}

              {/* Clinical Vignette (Optional) */}
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Clinical Vignette / Context (Optional)
                </label>
                <textarea
                  rows={2}
                  value={draft.clinicalVignette || ''}
                  onChange={(e) => setDraft({ ...draft, clinicalVignette: e.target.value })}
                  placeholder="Optional concise clinical stem..."
                  className="w-full p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500 leading-relaxed"
                />
              </div>

              {/* Front */}
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Front — Question
                </label>
                <textarea
                  rows={2}
                  value={draft.front}
                  onChange={(e) => setDraft({ ...draft, front: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500 text-[13px] font-medium leading-relaxed"
                />
              </div>

              {/* Back */}
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Back — Direct Answer
                </label>
                <textarea
                  rows={2}
                  value={draft.back}
                  onChange={(e) => setDraft({ ...draft, back: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500 text-[13px] leading-relaxed"
                />
              </div>

              {/* Detailed Explanation */}
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Medical Explanation (Mechanism, Criteria, Differentials)
                </label>
                <textarea
                  rows={3}
                  value={draft.explanation || ''}
                  onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500 leading-relaxed"
                />
              </div>

              {/* Topic & Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                    Topic
                  </label>
                  <input
                    type="text"
                    value={draft.topic}
                    onChange={(e) => setDraft({ ...draft, topic: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Optional refinement prompt */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={extraInstruction}
                  onChange={(e) => setExtraInstruction(e.target.value)}
                  placeholder="Optional refinement (e.g., 'Make it harder USMLE Step 2 style' or 'Focus on pharmacology')..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
                />
              </div>
            </div>
          )}

          <input
            ref={replaceImageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadOrReplaceImage(f);
              e.target.value = '';
            }}
          />
        </div>

        {/* Footer */}
        {draft && !loading && (
          <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 bg-neutral-50/70 dark:bg-neutral-900/40">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeFlashcardGenerator}
                className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void runGeneration({ extra: extraInstruction })}
                className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Regenerate
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const ok = commitDraftToDeck();
                  if (ok) {
                    const nextAvoid = [...existingNoteQuestions, draft.front.trim()];
                    void runGeneration({
                      extra: extraInstruction || 'Cover a different complementary concept from this excerpt.',
                      avoidList: nextAvoid,
                    });
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-xs font-medium flex items-center gap-1 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" /> Save &amp; Generate Another
              </button>
              <button
                type="button"
                disabled={!draft.front.trim() || !draft.back.trim()}
                onClick={() => {
                  if (commitDraftToDeck()) {
                    closeFlashcardGenerator();
                  }
                }}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 text-xs font-medium flex items-center gap-1 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" /> Save Flashcard
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inline Crop & Annotate Modal */}
      {annotating && renderAnnotatorImageObj() && (
        <ImageAnnotatorModal
          image={renderAnnotatorImageObj()!}
          onSave={(patch) => {
            if (draft) {
              setDraft({
                ...draft,
                imageAnnotations: patch.annotations ?? draft.imageAnnotations,
                imageCropRect: patch.cropRect ?? draft.imageCropRect,
              });
            }
          }}
          onClose={() => setAnnotating(false)}
        />
      )}

      {/* Lightbox Image Zoom */}
      {zoomOpen && draft?.imageDataUrl && (
        <div
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-6 cursor-zoom-out"
        >
          <img
            src={draft.imageDataUrl}
            alt="Zoomed flashcard visual"
            className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
