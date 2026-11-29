import type { Editor } from '@tiptap/react';
import katex from 'katex';
import { Clock, FileText, Plus, RotateCcw, Sigma, Table2, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { MedicalTemplate, Note } from '../types/remonote';

// 1. Medical Symbols & Greek Notation Popover
const SYMBOL_GROUPS = [
  {
    name: 'Greek',
    items: ['α', 'β', 'γ', 'δ', 'Δ', 'ε', 'ζ', 'η', 'θ', 'κ', 'λ', 'μ', 'ν', 'π', 'ρ', 'σ', 'Σ', 'τ', 'φ', 'ω', 'Ω'],
  },
  {
    name: 'Clinical & Math',
    items: ['±', '≥', '≤', '≈', '≠', '→', '←', '↔', '↑', '↓', '°', '°C', '°F', '×', '÷', '∞', '√', '∝', '♀', '♂'],
  },
  {
    name: 'Chemistry & Ions',
    items: ['H₂O', 'CO₂', 'O₂', 'HCO₃⁻', 'H⁺', 'Na⁺', 'K⁺', 'Cl⁻', 'Ca²⁺', 'Mg²⁺', 'Fe²⁺', 'NH₄⁺', 'PO₄³⁻', 'pH', 'PaCO₂', 'PaO₂'],
  },
  {
    name: 'Clinical Units',
    items: ['mmHg', 'mEq/L', 'mmol/L', 'mg/dL', 'g/dL', 'bpm', 'L/min', 'mL/kg', 'µg/mL', 'IU/L', 'U/L'],
  },
];

export const MedicalSymbolsPopover: React.FC<{
  onInsert: (symbol: string) => void;
  onClose: () => void;
}> = ({ onInsert, onClose }) => {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-80 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E2128] shadow-2xl p-3 z-50 space-y-3 max-h-96 overflow-y-auto"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
          Medical Symbols & Notation
        </span>
        <button type="button" onClick={onClose} className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {SYMBOL_GROUPS.map((grp) => (
        <div key={grp.name}>
          <div className="text-[11px] font-medium text-neutral-400 mb-1">{grp.name}</div>
          <div className="flex flex-wrap gap-1">
            {grp.items.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => onInsert(sym)}
                className="px-2 py-1 text-xs font-medium rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-400 transition-colors"
              >
                {sym}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

// 2. LaTeX Equation Builder Modal
const MEDICAL_EQUATIONS = [
  { label: 'Cardiac Output', latex: 'CO = HR \\times SV' },
  { label: 'Mean Arterial Pressure', latex: 'MAP = CO \\times SVR = \\frac{1}{3}SBP + \\frac{2}{3}DBP' },
  { label: 'BMI', latex: 'BMI = \\frac{\\text{Weight (kg)}}{\\text{Height (m)}^2}' },
  { label: 'Henderson-Hasselbalch', latex: 'pH = 6.1 + \\log_{10}\\left(\\frac{[HCO_3^-]}{0.03 \\times PaCO_2}\\right)' },
  { label: 'Anion Gap', latex: 'AG = [Na^+] - ([Cl^-] + [HCO_3^-])' },
  { label: 'Corrected Calcium', latex: 'Ca_{corr} = Ca_{meas} + 0.8 \\times (4.0 - \\text{Albumin})' },
  { label: 'Cockcroft-Gault CrCl', latex: 'CrCl = \\frac{(140 - \\text{Age}) \\times \\text{Weight}}{72 \\times SCr} \\times (0.85\\text{ if female})' },
];

export const EquationModal: React.FC<{
  onInsert: (latex: string) => void;
  onClose: () => void;
}> = ({ onInsert, onClose }) => {
  const [latex, setLatex] = useState('CO = HR \\times SV');
  const preview = katex.renderToString(latex || 'CO = HR \\times SV', {
    displayMode: true,
    throwOnError: false,
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sigma className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-semibold">Insert LaTeX Medical Equation</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MEDICAL_EQUATIONS.map((eq) => (
            <button
              key={eq.label}
              type="button"
              onClick={() => setLatex(eq.latex)}
              className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              {eq.label}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={latex}
          onChange={(e) => setLatex(e.target.value)}
          className="w-full font-mono text-xs p-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
          placeholder="Type LaTeX expression..."
        />

        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50 text-center overflow-x-auto">
          <div dangerouslySetInnerHTML={{ __html: preview }} />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onInsert(latex);
              onClose();
            }}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
          >
            Insert Equation
          </button>
        </div>
      </div>
    </div>
  );
};

// 3. Convert Text to Table Modal
export const ConvertTextToTableModal: React.FC<{
  editor: Editor;
  onClose: () => void;
}> = ({ editor, onClose }) => {
  const selectedText = editor.state.doc.textBetween(
    editor.state.selection.from,
    editor.state.selection.to,
    '\n'
  );
  const [raw, setRaw] = useState(
    selectedText || 'Drug,Class,Primary Indication\nMetoprolol,Beta-1 Blocker,HFrEF & Angina\nLisinopril,ACE Inhibitor,Hypertension & HFrEF'
  );
  const [delimiter, setDelimiter] = useState<'auto' | ',' | '\t' | '|'>('auto');

  const handleConvert = () => {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const sep =
      delimiter === 'auto'
        ? lines[0].includes('\t')
          ? '\t'
          : lines[0].includes('|')
            ? '|'
            : ','
        : delimiter;

    const matrix = lines.map((l) =>
      l
        .split(sep)
        .map((c) => c.trim())
        .filter((_, idx, arr) => !(sep === '|' && (idx === 0 || idx === arr.length - 1) && _ === ''))
    );

    const cols = Math.max(...matrix.map((r) => r.length), 1);
    const rowsNode = matrix.map((row, rIdx) => ({
      type: 'tableRow',
      content: Array.from({ length: cols }).map((_, cIdx) => ({
        type: rIdx === 0 ? 'tableHeader' : 'tableCell',
        content: [{ type: 'paragraph', content: row[cIdx] ? [{ type: 'text', text: row[cIdx] }] : [] }],
      })),
    }));

    editor.chain().focus().insertContent({ type: 'table', content: rowsNode }).run();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Table2 className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-semibold">Convert Text / CSV / TSV to Table</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-neutral-500">Delimiter:</span>
          {(['auto', ',', '\t', '|'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDelimiter(d)}
              className={`px-2.5 py-1 rounded border ${
                delimiter === d
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'border-neutral-200 dark:border-neutral-700'
              }`}
            >
              {d === 'auto' ? 'Auto' : d === '\t' ? 'Tab' : d}
            </button>
          ))}
        </div>

        <textarea
          rows={6}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          className="w-full font-mono text-xs p-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 outline-none focus:border-blue-500"
        />

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700">
            Cancel
          </button>
          <button type="button" onClick={handleConvert} className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700">
            Insert Table
          </button>
        </div>
      </div>
    </div>
  );
};

// 4. Medical Templates Modal
export const TemplatePickerModal: React.FC<{
  mode: 'insert' | 'create';
  currentNote?: Note;
  onSelectTemplate: (tpl: MedicalTemplate) => void;
  onClose: () => void;
}> = ({ mode, currentNote, onSelectTemplate, onClose }) => {
  const { templates, saveTemplate, deleteTemplate } = useAppStore();
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Custom');

  const handleSaveCurrentAsTemplate = () => {
    if (!currentNote || !newName.trim()) return;
    saveTemplate({
      id: `tpl-${Date.now()}`,
      name: newName.trim(),
      category: newCategory.trim() || 'Custom',
      description: currentNote.subtitle || 'Custom saved medical template',
      icon: currentNote.icon || '📄',
      isBuiltIn: false,
      contentJSON: structuredClone(currentNote.contentJSON),
    });
    setNewName('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-semibold">
              {mode === 'create' ? 'Create Note from Medical Template' : 'Insert Medical Template'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              onClick={() => {
                onSelectTemplate(tpl);
                onClose();
              }}
              className="group relative p-4 rounded-xl border border-neutral-200 dark:border-neutral-700/80 hover:border-blue-500 bg-neutral-50/50 dark:bg-neutral-900/40 cursor-pointer transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{tpl.icon}</span>
                  <div>
                    <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                      {tpl.name}
                    </div>
                    <div className="text-[11px] text-neutral-500">{tpl.category}</div>
                  </div>
                </div>
                {!tpl.isBuiltIn && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteTemplate(tpl.id);
                    }}
                    className="p-1 rounded text-neutral-400 hover:text-red-500"
                    title="Delete custom template"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {tpl.description}
              </p>
            </div>
          ))}
        </div>

        {currentNote && (
          <div className="px-5 py-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/40 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Save current note structure as template..."
              className="flex-1 min-w-[180px] text-xs px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-blue-500"
            />
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Category"
              className="w-28 text-xs px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={handleSaveCurrentAsTemplate}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Save Template
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

function extractVersionLines(json: Record<string, unknown>): string[] {
  const lines: string[] = [];
  const walk = (node: any) => {
    if (!node) return;
    if (
      node.type === 'paragraph' ||
      node.type === 'heading' ||
      node.type === 'blockquote' ||
      node.type === 'listItem' ||
      node.type === 'taskItem'
    ) {
      const collectText = (n: any): string => {
        if (!n) return '';
        if (n.type === 'text') return n.text || '';
        if (n.type === 'wikiLink') return `[[${n.attrs?.label || ''}]]`;
        if (Array.isArray(n.content)) return n.content.map(collectText).join('');
        return '';
      };
      const txt = collectText(node).trim();
      if (txt) {
        const prefix = node.type === 'heading' ? `${'#'.repeat(node.attrs?.level || 1)} ` : '';
        lines.push(`${prefix}${txt}`);
      }
      return;
    }
    if (Array.isArray(node.content)) node.content.forEach(walk);
  };
  walk(json);
  return lines;
}

// 5. Version History Modal (Enhanced with Preview & Diff Comparison)
export const VersionHistoryModal: React.FC<{
  note: Note;
  onRestore: (versionId: string) => void;
  onSaveSnapshot: () => void;
  onClose: () => void;
}> = ({ note, onRestore, onSaveSnapshot, onClose }) => {
  const [selectedVerId, setSelectedVerId] = useState<string | null>(
    note.versions[0]?.id ?? null
  );
  const [viewMode, setViewMode] = useState<'diff' | 'preview'>('diff');

  const selectedVersion =
    note.versions.find((v) => v.id === selectedVerId) || note.versions[0] || null;

  const currentLines = extractVersionLines(note.contentJSON);
  const versionLines = selectedVersion
    ? extractVersionLines(selectedVersion.contentJSON)
    : [];

  const currentSet = new Set(currentLines);
  const versionSet = new Set(versionLines);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1B1E24] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-semibold">Note Version History &amp; Diff</h3>
              <p className="text-[11px] text-neutral-500">
                Restoring always saves a snapshot of your current note first.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSaveSnapshot}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
            >
              Save Snapshot Now
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {note.versions.length === 0 ? (
          <div className="py-14 px-6 text-center text-xs text-neutral-500">
            Automatic snapshots appear every 5 minutes while editing, or click &ldquo;Save Snapshot Now&rdquo;.
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
            {/* Version List */}
            <div className="md:col-span-4 border-r border-neutral-200 dark:border-neutral-800 overflow-y-auto p-3 space-y-1.5">
              {note.versions.map((ver) => {
                const active = selectedVersion?.id === ver.id;
                return (
                  <div
                    key={ver.id}
                    onClick={() => setSelectedVerId(ver.id)}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{ver.title}</div>
                    <div className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
                      {new Date(ver.savedAt).toLocaleString()}
                    </div>
                    <div className="text-[10px] text-neutral-400 tabular-nums mt-0.5">
                      {ver.floatingImages.length} diagram(s)
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Preview & Diff Area */}
            <div className="md:col-span-8 flex flex-col min-h-0">
              {selectedVersion && (
                <>
                  <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 bg-neutral-50/70 dark:bg-neutral-900/40">
                    <div className="flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-700 p-0.5 bg-white dark:bg-[#1B1E24] text-xs">
                      <button
                        type="button"
                        onClick={() => setViewMode('diff')}
                        className={`px-2.5 py-1 rounded-md font-medium ${
                          viewMode === 'diff'
                            ? 'bg-blue-600 text-white'
                            : 'text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        Compare Diff
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('preview')}
                        className={`px-2.5 py-1 rounded-md font-medium ${
                          viewMode === 'preview'
                            ? 'bg-blue-600 text-white'
                            : 'text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        Snapshot Preview
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onRestore(selectedVersion.id);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore This Version
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-2 text-xs font-mono">
                    {viewMode === 'preview' ? (
                      versionLines.length === 0 ? (
                        <div className="text-neutral-400 italic">Empty snapshot</div>
                      ) : (
                        versionLines.map((line, i) => (
                          <div key={i} className="leading-relaxed text-neutral-700 dark:text-neutral-300">
                            {line}
                          </div>
                        ))
                      )
                    ) : (
                      <div className="space-y-1">
                        <div className="text-[11px] font-sans text-neutral-500 pb-2">
                          Comparing selected snapshot (<span className="text-emerald-600 font-semibold">+ in snapshot</span>) vs current note (<span className="text-rose-600 font-semibold">- in current only</span>)
                        </div>
                        {versionLines.map((line, i) => {
                          const inCurrent = currentSet.has(line);
                          return (
                            <div
                              key={`v-${i}`}
                              className={`px-2 py-0.5 rounded ${
                                inCurrent
                                  ? 'text-neutral-600 dark:text-neutral-400'
                                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                              }`}
                            >
                              {inCurrent ? '  ' : '+ '}
                              {line}
                            </div>
                          );
                        })}
                        {currentLines
                          .filter((line) => !versionSet.has(line))
                          .map((line, i) => (
                            <div
                              key={`c-${i}`}
                              className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300"
                            >
                              - {line}
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

