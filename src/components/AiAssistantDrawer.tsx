import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  Copy,
  CornerDownLeft,
  Edit3,
  FileText,
  History,
  ImagePlus,
  Loader2,
  Paperclip,
  Plus,
  RefreshCw,
  Replace,
  Send,
  Settings,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildContextPromptText,
  streamGeminiChat,
} from '../services/geminiClient';
import { useAppStore } from '../store/useAppStore';
import type { AiChatMessage, AiContextScope, AiImageAttachment } from '../types/remonote';
import { renderChatMarkdownToHtml } from '../utils/markdownRichText';

export const AiAssistantDrawer: React.FC = () => {
  const {
    aiDrawerOpen,
    closeAiAssistant,
    aiConversations,
    activeAiConversationId,
    aiActiveContext,
    aiPrefs,
    aiHasApiKey,
    activeNoteId,
    notes,
    createAiConversation,
    selectAiConversation,
    renameAiConversation,
    deleteAiConversation,
    appendAiMessage,
    updateAiMessage,
    requestLiveAiContextCapture,
    insertAiResponseIntoNote,
    setSettingsOpen,
    updateAiPreferences,
  } = useAppStore();

  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<AiImageAttachment[]>([]);
  const [contextScope, setContextScope] = useState<AiContextScope>(
    aiPrefs.defaultContextScope || 'section'
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmReplaceMsgId, setConfirmReplaceMsgId] = useState<string | null>(null);
  const [insertNotice, setInsertNotice] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeConv = useMemo(
    () => aiConversations.find((c) => c.id === activeAiConversationId) || aiConversations[0] || null,
    [aiConversations, activeAiConversationId]
  );

  const openNoteObj = useMemo(
    () => (activeNoteId ? notes.find((n) => n.id === activeNoteId && !n.isTrashed) : null),
    [activeNoteId, notes]
  );

  // When context updates with an explicit text selection, default scope nicely to 'selection'
  useEffect(() => {
    if (aiDrawerOpen && aiActiveContext?.hasSelectionRange && aiActiveContext.selectedText) {
      setContextScope('selection');
    } else if (aiDrawerOpen && aiPrefs.includeNoteContextByDefault) {
      setContextScope((prev) => (prev === 'selection' && !aiActiveContext?.selectedText ? 'section' : prev));
    }
  }, [aiDrawerOpen, aiActiveContext?.capturedAt]);

  useEffect(() => {
    if (aiDrawerOpen) {
      setTimeout(() => textareaRef.current?.focus(), 60);
    }
  }, [aiDrawerOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages.length, isStreaming]);

  if (!aiDrawerOpen) return null;

  const isConfigured = aiHasApiKey || Boolean(aiPrefs.proxyUrl.trim());

  const addImageFiles = (files: File[]) => {
    files.forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        setAttachments((prev) => [
          ...prev,
          {
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name || 'medical-image.png',
            mimeType: file.type || 'image/png',
            dataUrl,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgs: File[] = [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) imgs.push(f);
      }
    }
    if (imgs.length > 0) {
      e.preventDefault();
      addImageFiles(imgs);
    }
  };

  const handleSendMessage = async (overrideText?: string, overrideHistory?: AiChatMessage[]) => {
    const prompt = (overrideText ?? inputText).trim();
    if ((!prompt && attachments.length === 0) || isStreaming) return;

    let conv = activeConv;
    if (!conv) {
      conv = createAiConversation({
        noteId: aiActiveContext?.noteId ?? activeNoteId ?? null,
        noteTitle: aiActiveContext?.noteTitle ?? openNoteObj?.title,
      });
    }

    const effectiveAttachments = overrideText !== undefined ? [] : [...attachments];
    const effectiveScope: AiContextScope = aiActiveContext ? contextScope : 'none';
    const contextBadge =
      effectiveScope !== 'none' && aiActiveContext
        ? `${aiActiveContext.subjectName} · ${aiActiveContext.noteTitle} (${effectiveScope})`
        : undefined;

    if (overrideText === undefined) {
      setInputText('');
      setAttachments([]);
    }

    const userMsg: AiChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: prompt || 'Analyze the attached image(s) in detail.',
      createdAt: Date.now(),
      attachments: effectiveAttachments.length > 0 ? effectiveAttachments : undefined,
      contextLabel: contextBadge,
    };

    const assistantMsgId = `msg-a-${Date.now() + 1}`;
    const assistantPlaceholder: AiChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      createdAt: Date.now() + 1,
    };

    const priorHistory = overrideHistory ?? conv.messages;
    appendAiMessage(conv.id, userMsg);
    appendAiMessage(conv.id, assistantPlaceholder);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    try {
      const fullText = await streamGeminiChat({
        history: priorHistory,
        userText: userMsg.text,
        attachments: effectiveAttachments,
        noteContext: aiActiveContext,
        contextScope: effectiveScope,
        signal: controller.signal,
        onChunk: (partial) => {
          updateAiMessage(conv!.id, assistantMsgId, { text: partial });
        },
      });
      updateAiMessage(conv.id, assistantMsgId, {
        text: fullText || '(Empty response returned by model)',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to receive Gemini response.';
      updateAiMessage(conv.id, assistantMsgId, {
        text: conv.messages.find((m) => m.id === assistantMsgId)?.text || '',
        error: msg,
      });
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleRegenerate = async (assistantIdx: number) => {
    if (!activeConv || isStreaming) return;
    // Find nearest preceding user message
    let userIdx = assistantIdx - 1;
    while (userIdx >= 0 && activeConv.messages[userIdx].role !== 'user') {
      userIdx -= 1;
    }
    if (userIdx < 0) return;
    const userMsg = activeConv.messages[userIdx];
    const targetAssistant = activeConv.messages[assistantIdx];
    const priorHistory = activeConv.messages.slice(0, userIdx);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    updateAiMessage(activeConv.id, targetAssistant.id, { text: '', error: undefined });

    try {
      const fullText = await streamGeminiChat({
        history: priorHistory,
        userText: userMsg.text,
        attachments: userMsg.attachments,
        noteContext: aiActiveContext,
        contextScope: aiActiveContext ? contextScope : 'none',
        signal: controller.signal,
        onChunk: (partial) => {
          updateAiMessage(activeConv.id, targetAssistant.id, { text: partial });
        },
      });
      updateAiMessage(activeConv.id, targetAssistant.id, { text: fullText });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Regeneration error.';
      updateAiMessage(activeConv.id, targetAssistant.id, { error: msg });
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const triggerInsert = (
    mode: 'append' | 'cursor' | 'replace-selection' | 'new-section',
    markdown: string
  ) => {
    const targetId = activeNoteId || aiActiveContext?.noteId;
    if (!targetId) {
      setInsertNotice('Open a note first to insert AI content.');
      setTimeout(() => setInsertNotice(null), 2600);
      return;
    }
    insertAiResponseIntoNote({
      targetNoteId: targetId,
      mode,
      markdown,
      sectionTitle:
        mode === 'new-section'
          ? `AI Clinical Summary · ${new Date().toLocaleDateString()}`
          : undefined,
    });
    setConfirmReplaceMsgId(null);
    setInsertNotice(
      mode === 'append'
        ? 'Inserted at end of note'
        : mode === 'cursor'
          ? 'Inserted at cursor'
          : mode === 'replace-selection'
            ? 'Replaced selected text'
            : 'Inserted as new section'
    );
    setTimeout(() => setInsertNotice(null), 2400);
  };

  const quickSuggestions = aiActiveContext?.selectedText
    ? [
        'Explain the clinical mechanism & reasoning clearly',
        'List top differential diagnoses & distinguishing features',
        'Create a concise high-yield summary table',
      ]
    : [
        'Summarize the high-yield points of this note',
        'Quiz me with a clinical vignette from this topic',
        'Explain any difficult pathophysiologic mechanisms here',
      ];

  const contextPreviewSnippet = buildContextPromptText(aiActiveContext, contextScope);

  return (
    <aside
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        const files = Array.from(e.dataTransfer.files || []).filter((f) =>
          f.type.startsWith('image/')
        );
        if (files.length > 0) addImageFiles(files);
      }}
      className={`no-print w-[410px] max-w-[92vw] shrink-0 h-full border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17191E] flex flex-col relative shadow-xl z-30 ${
        isDraggingOver ? 'ring-2 ring-inset ring-blue-500' : ''
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
              {activeConv?.title || 'Gemini Medical AI'}
            </div>
            <div className="text-[10px] text-neutral-400 truncate font-mono">
              {aiPrefs.model}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            title="Conversation history"
            className={`p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
              historyOpen ? 'bg-neutral-100 dark:bg-neutral-800 text-blue-600' : ''
            }`}
          >
            <History className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              createAiConversation({
                noteId: aiActiveContext?.noteId ?? activeNoteId ?? null,
                noteTitle: aiActiveContext?.noteTitle ?? openNoteObj?.title,
              })
            }
            title="New conversation"
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true, 'ai')}
            title="AI Assistant Settings"
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={closeAiAssistant}
            title="Close AI Assistant"
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* History Popover / Drawer */}
      {historyOpen && (
        <div className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 max-h-60 overflow-y-auto p-2 space-y-1">
          <div className="px-2 py-1 flex items-center justify-between text-[11px] font-semibold text-neutral-400">
            <span>Saved Conversations ({aiConversations.length})</span>
            <button
              type="button"
              onClick={() => {
                createAiConversation({
                  noteId: aiActiveContext?.noteId ?? activeNoteId ?? null,
                  noteTitle: aiActiveContext?.noteTitle ?? openNoteObj?.title,
                });
                setHistoryOpen(false);
              }}
              className="text-blue-600 hover:underline flex items-center gap-0.5"
            >
              <Plus className="w-3 h-3" /> New
            </button>
          </div>
          {aiConversations.map((c) => {
            const isActive = c.id === activeConv?.id;
            return (
              <div
                key={c.id}
                className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-[#232730] text-neutral-900 dark:text-neutral-100 font-medium shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-neutral-800/60'
                }`}
                onClick={() => {
                  selectAiConversation(c.id);
                  setHistoryOpen(false);
                }}
              >
                {renamingId === c.id ? (
                  <input
                    autoFocus
                    value={renameVal}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setRenameVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        renameAiConversation(c.id, renameVal);
                        setRenamingId(null);
                      } else if (e.key === 'Escape') {
                        setRenamingId(null);
                      }
                    }}
                    onBlur={() => {
                      renameAiConversation(c.id, renameVal);
                      setRenamingId(null);
                    }}
                    className="flex-1 bg-white dark:bg-neutral-900 px-1.5 py-0.5 rounded border border-blue-500 outline-none text-xs"
                  />
                ) : (
                  <span className="flex-1 truncate">{c.title}</span>
                )}
                <span className="text-[10px] text-neutral-400 tabular-nums shrink-0">
                  {c.messages.length}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRenamingId(c.id);
                    setRenameVal(c.title);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 text-neutral-400 hover:text-neutral-700"
                  title="Rename chat"
                >
                  <Edit3 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteAiConversation(c.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 text-neutral-400 hover:text-red-500"
                  title="Delete chat"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Note Context Bar */}
      <div className="px-3.5 py-2 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/30 flex items-center justify-between gap-2 text-[11px] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span className="truncate font-medium text-neutral-700 dark:text-neutral-300">
            {aiActiveContext
              ? `${aiActiveContext.subjectName} · ${aiActiveContext.noteTitle}`
              : openNoteObj
                ? openNoteObj.title
                : 'General Medical Chat'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <select
            value={contextScope}
            onChange={(e) => setContextScope(e.target.value as AiContextScope)}
            title={
              contextPreviewSnippet
                ? `Sharing: ${contextPreviewSnippet.slice(0, 140)}...`
                : 'Choose how much note context to share'
            }
            className="px-1.5 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-[11px] outline-none cursor-pointer"
          >
            <option value="selection">Selection</option>
            <option value="section">Section</option>
            <option value="note">Full Note</option>
            <option value="subject">Subject</option>
            <option value="none">No Context</option>
          </select>
          {activeNoteId && (
            <button
              type="button"
              onClick={() => requestLiveAiContextCapture('ai')}
              title="Refresh context from open note"
              className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-500"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Missing API Key Banner */}
      {!isConfigured && (
        <div className="mx-3 mt-3 p-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 space-y-2 shrink-0">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Add your Gemini API key in <strong>AI Assistant Settings</strong> to chat, analyze medical images, and generate flashcards.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(true, 'ai')}
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-medium hover:bg-amber-700 inline-flex items-center gap-1"
          >
            Open AI Settings <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {insertNotice && (
        <div className="mx-3 mt-2 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 shrink-0">
          <Check className="w-3.5 h-3.5" /> {insertNotice}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-4">
        {(!activeConv || activeConv.messages.length === 0) && (
          <div className="space-y-3 py-4">
            <div className="text-center space-y-1">
              <Sparkles className="w-6 h-6 text-blue-600 mx-auto" />
              <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Ask Gemini anything about your notes
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Paste screenshots/ECGs/scans (<kbd className="font-mono">Ctrl+V</kbd>), drop images, or select text and press <kbd className="font-mono">ALT+G</kbd>.
              </p>
            </div>
            {aiActiveContext?.selectedText && (
              <div className="p-2.5 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 text-[11px] text-neutral-700 dark:text-neutral-300">
                <div className="font-semibold text-blue-700 dark:text-blue-400 mb-0.5">
                  Selected Excerpt
                </div>
                <div className="line-clamp-3 italic">&ldquo;{aiActiveContext.selectedText}&rdquo;</div>
              </div>
            )}
            <div className="space-y-1.5 pt-1">
              {quickSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void handleSendMessage(s)}
                  className="w-full text-left px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-blue-400 dark:hover:border-blue-700 text-xs text-neutral-700 dark:text-neutral-300 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeConv?.messages.map((msg, idx) => (
          <div
            key={msg.id}
            className={`space-y-1.5 ${
              msg.role === 'user' ? 'flex flex-col items-end' : 'flex flex-col items-start'
            }`}
          >
            {msg.role === 'user' ? (
              <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-blue-600 text-white px-3.5 py-2.5 text-xs leading-relaxed space-y-2 shadow-xs">
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.attachments.map((att) =>
                      att.dataUrl ? (
                        <img
                          key={att.id}
                          src={att.dataUrl}
                          alt={att.name}
                          className="max-h-36 rounded-lg border border-white/20 object-contain bg-black/20"
                        />
                      ) : null
                    )}
                  </div>
                )}
                <div className="whitespace-pre-wrap">{msg.text}</div>
                {msg.contextLabel && (
                  <div className="text-[10px] text-blue-100/90 border-t border-white/15 pt-1 truncate">
                    Context: {msg.contextLabel}
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#1E2128] px-3.5 py-3 text-xs leading-relaxed text-neutral-800 dark:text-neutral-200 space-y-2.5">
                {msg.text ? (
                  <div
                    className="remonote-editor text-[13px] leading-relaxed space-y-2 [&>h1]:text-base [&>h2]:text-sm [&>h3]:text-[13px] [&>p]:my-1.5 [&>ul]:my-1.5 [&>ol]:my-1.5 [&>table]:text-[11px]"
                    dangerouslySetInnerHTML={{ __html: renderChatMarkdownToHtml(msg.text) }}
                  />
                ) : !msg.error ? (
                  <div className="flex items-center gap-2 text-neutral-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Thinking...</span>
                  </div>
                ) : null}

                {msg.error && (
                  <div className="p-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 text-[11px] text-red-700 dark:text-red-300 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{msg.error}</span>
                  </div>
                )}

                {/* Confirm Overwrite Selected Text Prompt */}
                {confirmReplaceMsgId === msg.id && (
                  <div className="p-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-[11px] text-amber-900 dark:text-amber-200 space-y-2">
                    <div>
                      Replace the currently selected text in your note with this AI response? This keeps undo history in the editor.
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => triggerInsert('replace-selection', msg.text)}
                        className="px-2.5 py-1 rounded bg-amber-600 text-white font-medium hover:bg-amber-700"
                      >
                        Confirm Replace
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReplaceMsgId(null)}
                        className="px-2.5 py-1 rounded border border-amber-300 dark:border-amber-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Response Action Bar */}
                {msg.text && (
                  <div className="pt-2 border-t border-neutral-200/70 dark:border-neutral-700/60 flex flex-wrap items-center gap-1 text-[11px] text-neutral-500">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(msg.text);
                        setCopiedId(msg.id);
                        setTimeout(() => setCopiedId(null), 1600);
                      }}
                      className="px-2 py-1 rounded hover:bg-neutral-200/70 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap"
                    >
                      {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerInsert('append', msg.text)}
                      className="px-2 py-1 rounded hover:bg-neutral-200/70 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap text-blue-600 dark:text-blue-400"
                    >
                      <Plus className="w-3 h-3" /> Insert into note
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerInsert('cursor', msg.text)}
                      className="px-2 py-1 rounded hover:bg-neutral-200/70 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap"
                    >
                      <CornerDownLeft className="w-3 h-3" /> At cursor
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReplaceMsgId(msg.id)}
                      className="px-2 py-1 rounded hover:bg-neutral-200/70 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap"
                    >
                      <Replace className="w-3 h-3" /> Replace selection
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerInsert('new-section', msg.text)}
                      className="px-2 py-1 rounded hover:bg-neutral-200/70 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap"
                    >
                      New section
                    </button>
                    <button
                      type="button"
                      disabled={isStreaming}
                      onClick={() => void handleRegenerate(idx)}
                      className="px-2 py-1 rounded hover:bg-neutral-200/70 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap disabled:opacity-40"
                    >
                      <RefreshCw className="w-3 h-3" /> Regenerate
                    </button>
                    <button
                      type="button"
                      disabled={isStreaming}
                      onClick={() =>
                        void handleSendMessage('Continue and expand this explanation with additional clinical details.')
                      }
                      className="px-2 py-1 rounded hover:bg-neutral-200/70 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap disabled:opacity-40"
                    >
                      Continue
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17191E] space-y-2 shrink-0">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative w-16 h-16 rounded-lg border border-neutral-200 dark:border-neutral-700 overflow-hidden bg-neutral-100 dark:bg-neutral-900"
              >
                <img src={att.dataUrl} alt={att.name} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                  className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 p-2 focus-within:border-blue-500 transition-colors">
          <textarea
            ref={textareaRef}
            rows={2}
            value={inputText}
            onPaste={handlePaste}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSendMessage();
              }
            }}
            placeholder="Ask a medical question, paste an image (Ctrl+V), or summarize..."
            className="w-full bg-transparent text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 outline-none resize-none leading-relaxed"
          />

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Upload image(s)"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
              {aiActiveContext?.selectedImage && (
                <button
                  type="button"
                  onClick={() => {
                    const img = aiActiveContext.selectedImage!;
                    setAttachments((prev) =>
                      prev.some((a) => a.dataUrl === img.src)
                        ? prev
                        : [
                            ...prev,
                            {
                              id: `ctx-img-${Date.now()}`,
                              name: img.caption || 'Selected diagram',
                              mimeType: 'image/jpeg',
                              dataUrl: img.src,
                            },
                          ]
                    );
                  }}
                  title="Attach selected diagram from note"
                  className="px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-[11px] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1"
                >
                  <Paperclip className="w-3 h-3" /> Diagram
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length > 0) addImageFiles(files);
                  e.target.value = '';
                }}
              />
            </div>

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStopStreaming}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 flex items-center gap-1 whitespace-nowrap"
              >
                <Square className="w-3 h-3 fill-current" /> Stop
              </button>
            ) : (
              <button
                type="button"
                disabled={!inputText.trim() && attachments.length === 0}
                onClick={() => void handleSendMessage()}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-40 flex items-center gap-1 whitespace-nowrap"
              >
                <Send className="w-3 h-3" /> Send
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
