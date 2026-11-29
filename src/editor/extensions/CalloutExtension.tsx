import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import {
  AlertTriangle,
  BookmarkCheck,
  Brain,
  FlaskConical,
  GitBranch,
  Lightbulb,
  Sparkles,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import React from 'react';
import type { CalloutType } from '../../types/remonote';

export const CALLOUT_META: Record<
  CalloutType,
  { label: string; bg: string; border: string; text: string; icon: React.ComponentType<{ className?: string }> }
> = {
  important: {
    label: 'Important',
    bg: 'bg-blue-50/75 dark:bg-blue-950/35',
    border: 'border-blue-200 dark:border-blue-800/70',
    text: 'text-blue-700 dark:text-blue-300',
    icon: BookmarkCheck,
  },
  'clinical-pearl': {
    label: 'Clinical Pearl',
    bg: 'bg-emerald-50/75 dark:bg-emerald-950/35',
    border: 'border-emerald-200 dark:border-emerald-800/70',
    text: 'text-emerald-700 dark:text-emerald-300',
    icon: Stethoscope,
  },
  'exam-tip': {
    label: 'Exam Tip',
    bg: 'bg-violet-50/75 dark:bg-violet-950/35',
    border: 'border-violet-200 dark:border-violet-800/70',
    text: 'text-violet-700 dark:text-violet-300',
    icon: Lightbulb,
  },
  remember: {
    label: 'Remember',
    bg: 'bg-amber-50/75 dark:bg-amber-950/35',
    border: 'border-amber-200 dark:border-amber-800/70',
    text: 'text-amber-700 dark:text-amber-300',
    icon: Brain,
  },
  warning: {
    label: 'Warning',
    bg: 'bg-red-50/75 dark:bg-red-950/35',
    border: 'border-red-200 dark:border-red-800/70',
    text: 'text-red-700 dark:text-red-300',
    icon: AlertTriangle,
  },
  ddx: {
    label: 'Differential Diagnosis',
    bg: 'bg-cyan-50/75 dark:bg-cyan-950/35',
    border: 'border-cyan-200 dark:border-cyan-800/70',
    text: 'text-cyan-700 dark:text-cyan-300',
    icon: GitBranch,
  },
  pathophys: {
    label: 'Pathophysiology',
    bg: 'bg-orange-50/75 dark:bg-orange-950/35',
    border: 'border-orange-200 dark:border-orange-800/70',
    text: 'text-orange-700 dark:text-orange-300',
    icon: Sparkles,
  },
  moa: {
    label: 'Mechanism of Action',
    bg: 'bg-purple-50/75 dark:bg-purple-950/35',
    border: 'border-purple-200 dark:border-purple-800/70',
    text: 'text-purple-700 dark:text-purple-300',
    icon: FlaskConical,
  },
};

const CalloutNodeView: React.FC<NodeViewProps> = ({ node, updateAttributes, deleteNode }) => {
  const calloutType = ((node.attrs.calloutType as CalloutType) || 'clinical-pearl') in CALLOUT_META
    ? (node.attrs.calloutType as CalloutType)
    : 'clinical-pearl';
  const meta = CALLOUT_META[calloutType];
  const Icon = meta.icon;
  const customColor = node.attrs.customColor as string | null;

  return (
    <NodeViewWrapper
      className={`my-3 rounded-lg border px-4 py-3 transition-colors ${meta.bg} ${meta.border}`}
      style={
        customColor
          ? {
              backgroundColor: `${customColor}14`,
              borderColor: `${customColor}44`,
            }
          : undefined
      }
    >
      <div
        contentEditable={false}
        className="mb-1.5 flex items-center justify-between gap-2 select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 ${meta.text}`} />
          <select
            value={calloutType}
            onChange={(e) => {
              const nextType = e.target.value as CalloutType;
              updateAttributes({
                calloutType: nextType,
                title: CALLOUT_META[nextType].label,
              });
            }}
            className={`text-xs font-semibold bg-transparent outline-none cursor-pointer ${meta.text}`}
          >
            {(Object.keys(CALLOUT_META) as CalloutType[]).map((key) => (
              <option key={key} value={key} className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
                {CALLOUT_META[key].label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={(node.attrs.title as string) ?? meta.label}
            onChange={(e) => updateAttributes({ title: e.target.value })}
            placeholder="Callout title..."
            className="text-xs font-semibold bg-transparent border-b border-transparent focus:border-current outline-none text-neutral-800 dark:text-neutral-100 min-w-[120px]"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="color"
            title="Custom callout accent"
            value={customColor || '#2563EB'}
            onChange={(e) => updateAttributes({ customColor: e.target.value })}
            className="w-4 h-4 rounded border-0 bg-transparent cursor-pointer opacity-60 hover:opacity-100"
          />
          <button
            type="button"
            onClick={deleteNode}
            title="Delete callout"
            className="p-1 rounded text-neutral-400 hover:text-red-500 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <NodeViewContent className="text-[0.95em] leading-relaxed [&>p:last-child]:mb-0" />
    </NodeViewWrapper>
  );
};

export const CalloutExtension = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      calloutType: { default: 'clinical-pearl' },
      title: { default: 'Clinical Pearl' },
      customColor: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'callout' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutNodeView);
  },
});
