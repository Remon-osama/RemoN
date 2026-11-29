import type { Editor } from '@tiptap/react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Highlighter,
  Link2,
  List,
  ListChecks,
  Mic,
  Sparkles,
  Star,
  Wand2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { Note } from '../types/remonote';

interface Props {
  note: Note;
  editor: Editor | null;
  onExitLectureMode: () => void;
}

export function LectureModeBar({ note, editor, onExitLectureMode }: Props) {
  const { folders, updateNote, addFlashcard, addFloatingImage } = useAppStore();
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const [questionDraft, setQuestionDraft] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const meta = note.lectureMeta || {
    isLecture: true,
    subject: 'Medical Lecture',
    lectureDate: new Date(note.createdAt).toISOString().slice(0, 10),
    questions: [],
  };

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2200);
  };

  const pasteClipboardImage = async () => {
    try {
      if (navigator.clipboard && 'read' in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((tp) => tp.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                const src = reader.result;
                const probe = new Image();
                probe.onload = () => {
                  const maxW = 360;
                  const scale = probe.width > maxW ? maxW / probe.width : 1;
                  const maxZ = note.floatingImages.reduce((m, i) => Math.max(m, i.zIndex), 1);
                  addFloatingImage(note.id, {
                    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    src,
                    x: 420,
                    y: 120 + (note.floatingImages.length % 4) * 32,
                    width: Math.max(120, Math.round(probe.width * scale)),
                    height: Math.max(80, Math.round(probe.height * scale)),
                    rotation: 0,
                    opacity: 1,
                    zIndex: maxZ + 1,
                    locked: false,
                    borderStyle: 'subtle',
                    shadowStyle: 'soft',
                    caption: `Lecture slide (${meta.lectureDate})`,
                    ocrText: '',
                    wrapText: true,
                    wrapMode: 'auto',
                    annotations: [],
                  });
                  showStatus('Slide screenshot added');
                };
                probe.src = src;
              }
            };
            reader.readAsDataURL(blob);
            return;
          }
        }
      }
      showStatus('Press Ctrl+V directly inside the page to paste a screenshot');
    } catch {
      showStatus('Press Ctrl+V directly inside the page to paste a screenshot');
    }
  };

  const insertQuestionMarker = () => {
    const qText = questionDraft.trim() || 'Follow-up question to clarify';
    if (editor) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'paragraph',
          content: [
            { type: 'text', marks: [{ type: 'bold' }, { type: 'textStyle', attrs: { color: '#D97706' } }], text: '? Question: ' },
            { type: 'text', text: qText },
          ],
        })
        .run();
    }
    const nextQuestions = [
      ...(meta.questions || []),
      { id: `lq_${Date.now().toString(36)}`, text: qText, resolved: false },
    ];
    updateNote(note.id, { lectureMeta: { ...meta, questions: nextQuestions } });
    setQuestionDraft('');
    showStatus('Question tracked');
  };

  const createFlashcardFromSelection = () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const sel = editor.state.doc.textBetween(from, to, ' ').trim();
    if (!sel) {
      showStatus('Select text first to turn it into a flashcard');
      return;
    }
    addFlashcard({
      front: `${note.title}: Explain / recall —`,
      back: sel,
      tags: note.tags,
      noteId: note.id,
      noteTitle: note.title,
    });
    showStatus('Flashcard created');
  };

  const insertStructuredMedicalSections = () => {
    if (!editor) return;
    editor
      .chain()
      .focus('end')
      .insertContent([
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Pathophysiology & Etiology' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Clinical Presentation & Labs' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Diagnosis & Management' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] },
      ])
      .run();
    updateNote(note.id, { isUnfinished: false });
    showStatus('Structured medical sections appended');
  };

  const extractHighYieldSummary = () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const sel = editor.state.doc.textBetween(from, to, ' ').trim();
    editor
      .chain()
      .focus('start')
      .insertContent({
        type: 'callout',
        attrs: { type: 'clinical-pearl', title: 'High-Yield Lecture Summary' },
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: sel || 'Key clinical pearls and exam takeaways from this lecture...',
              },
            ],
          },
        ],
      })
      .run();
    updateNote(note.id, { isHighYield: true });
    showStatus('High-yield summary box added at top');
  };

  const unresolvedCount = (meta.questions || []).filter((q) => !q.resolved).length;

  return (
    <div className="no-print border-b border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/75 dark:bg-emerald-950/25 px-4 py-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
            <Mic className="w-3.5 h-3.5" />
            <span>Lecture Mode</span>
          </span>

          <select
            value={note.folderId || ''}
            onChange={(e) => {
              const fid = e.target.value || null;
              const fld = fid ? folders.find((f) => f.id === fid) : null;
              updateNote(note.id, {
                folderId: fid,
                lectureMeta: { ...meta, subject: fld?.name || meta.subject },
              });
            }}
            className="px-2 py-1 rounded border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-[#181B22] text-xs"
            title="Subject folder"
          >
            <option value="">No Folder</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.icon} {f.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={meta.lectureDate}
            onChange={(e) =>
              updateNote(note.id, {
                lectureMeta: { ...meta, lectureDate: e.target.value },
              })
            }
            className="px-2 py-1 rounded border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-[#181B22] text-xs tabular-nums"
          />

          <div className="flex items-center gap-1 border-l border-emerald-200 dark:border-emerald-800 pl-2">
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              className="flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-[#181B22] border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100/60"
              title="Bullet list"
            >
              <List className="w-3.5 h-3.5" />
              <span>Bullets</span>
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().setHighlight({ color: '#FEF08A' }).run()}
              className="flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-[#181B22] border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100/60"
              title="Quick yellow highlight"
            >
              <Highlighter className="w-3.5 h-3.5 text-amber-500" />
              <span>Highlight</span>
            </button>
            <button
              type="button"
              onClick={pasteClipboardImage}
              className="flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-[#181B22] border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100/60"
              title="Paste screenshot from clipboard"
            >
              <Camera className="w-3.5 h-3.5 text-blue-600" />
              <span>Paste Slide</span>
            </button>
            <button
              type="button"
              onClick={insertQuestionMarker}
              className="flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-[#181B22] border border-emerald-200 dark:border-emerald-800 hover:bg-amber-50 dark:hover:bg-amber-950/30"
              title="Mark unanswered question to research later"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
              <span>? Question</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {statusMsg && (
            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              {statusMsg}
            </span>
          )}
          <button
            type="button"
            onClick={() => setOrganizerOpen((v) => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 font-medium whitespace-nowrap"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Post-Lecture Tools ({unresolvedCount} ?)</span>
            {organizerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onExitLectureMode}
            className="p-1 rounded text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
            title="Exit Lecture Mode bar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {organizerOpen && (
        <div className="mt-2.5 pt-2.5 border-t border-emerald-200 dark:border-emerald-800/70 grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="space-y-2">
            <div className="font-medium text-neutral-700 dark:text-neutral-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Post-Lecture Conversion &amp; Study Actions</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={insertStructuredMedicalSections}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-white dark:bg-[#181B22] border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50"
              >
                <ListChecks className="w-3.5 h-3.5 text-blue-600" />
                <span>Convert to Structured Medical Note</span>
              </button>
              <button
                type="button"
                onClick={extractHighYieldSummary}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-white dark:bg-[#181B22] border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50"
              >
                <Star className="w-3.5 h-3.5 text-amber-500" />
                <span>Extract High-Yield Summary</span>
              </button>
              <button
                type="button"
                onClick={createFlashcardFromSelection}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-white dark:bg-[#181B22] border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50"
              >
                <span>Selection → Flashcard</span>
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().insertContent('[[').run()}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-white dark:bg-[#181B22] border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50"
              >
                <Link2 className="w-3.5 h-3.5 text-teal-600" />
                <span>Insert [[Note Link]]</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-medium text-neutral-700 dark:text-neutral-200">
              Unanswered Questions &amp; Follow-ups
            </div>
            <form
              className="flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                insertQuestionMarker();
              }}
            >
              <input
                value={questionDraft}
                onChange={(e) => setQuestionDraft(e.target.value)}
                placeholder="Log a question to verify after lecture..."
                className="flex-1 px-2.5 py-1 rounded border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-[#181B22]"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded bg-amber-600 text-white hover:bg-amber-700 font-medium"
              >
                Add
              </button>
            </form>
            {(meta.questions || []).length > 0 && (
              <div className="max-h-24 overflow-y-auto space-y-1">
                {meta.questions.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white/80 dark:bg-[#181B22] border border-neutral-200 dark:border-neutral-800"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        updateNote(note.id, {
                          lectureMeta: {
                            ...meta,
                            questions: meta.questions.map((x) =>
                              x.id === q.id ? { ...x, resolved: !x.resolved } : x
                            ),
                          },
                        })
                      }
                      className={`flex items-center gap-1.5 text-left flex-1 min-w-0 ${
                        q.resolved ? 'line-through text-neutral-400' : 'text-neutral-800 dark:text-neutral-200'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          q.resolved ? 'text-emerald-600' : 'text-neutral-300'
                        }`}
                      />
                      <span className="truncate">{q.text}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
