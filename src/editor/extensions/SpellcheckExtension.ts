import { Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { bilingualSpellchecker, type SpellLang } from '../../utils/spellchecker';

export const spellcheckPluginKey = new PluginKey('remonoteSpellcheck');

export interface SpellcheckOptions {
  enabled: boolean;
  enabledLangs: SpellLang[];
  fallbackLang: SpellLang;
  onErrorCountChange?: (count: number) => void;
}

function buildSpellDecorations(
  doc: ProseMirrorNode,
  options: SpellcheckOptions
): { decoSet: DecorationSet; count: number } {
  if (!options.enabled || !bilingualSpellchecker.isReady() || options.enabledLangs.length === 0) {
    return { decoSet: DecorationSet.empty, count: 0 };
  }

  const decorations: Decoration[] = [];
  let errorCount = 0;

  doc.descendants((node, pos) => {
    if (node.type.name === 'codeBlock' || node.type.name === 'mathBlock') {
      return false;
    }

    if (node.isTextblock) {
      const blockText = node.textContent;
      if (!blockText.trim()) return false;

      const contextLang = bilingualSpellchecker.detectContextLanguage(
        blockText,
        options.fallbackLang
      );

      // Walk inline text children of this textblock to get accurate ProseMirror positions
      node.forEach((child, offset) => {
        if (!child.isText || !child.text) return;

        // Skip inline code or hyperlinks
        const hasSkipMark = child.marks.some(
          (m) => m.type.name === 'code' || m.type.name === 'link'
        );
        if (hasSkipMark) return;

        const text = child.text;
        const basePos = pos + 1 + offset;
        const wordRegex = /[\p{L}]+(?:[-'’][\p{L}]+)*/gu;
        let match: RegExpExecArray | null;

        while ((match = wordRegex.exec(text)) !== null) {
          const word = match[0];
          const startIdx = match.index;
          const prevChar = startIdx > 0 ? text[startIdx - 1] : '';
          // Skip slash commands, hashtags, mentions, or URL fragments
          if (prevChar === '/' || prevChar === '@' || prevChar === '#') continue;

          const res = bilingualSpellchecker.checkWord(
            word,
            contextLang,
            options.enabledLangs
          );

          if (!res.correct) {
            const from = basePos + startIdx;
            const to = from + word.length;
            errorCount += 1;
            decorations.push(
              Decoration.inline(from, to, {
                class: 'rn-spell-error',
                'data-spell-word': word,
                'data-spell-lang': res.detectedContextLang,
                'data-spell-from': String(from),
                'data-spell-to': String(to),
              })
            );
          }
        }
      });

      return false;
    }

    return true;
  });

  return {
    decoSet: DecorationSet.create(doc, decorations),
    count: errorCount,
  };
}

export const SpellcheckExtension = Extension.create<SpellcheckOptions>({
  name: 'bilingualSpellcheck',

  addOptions() {
    return {
      enabled: true,
      enabledLangs: ['en', 'es'],
      fallbackLang: 'en',
      onErrorCountChange: undefined,
    };
  },

  addProseMirrorPlugins() {
    const extension = this;

    return [
      new Plugin({
        key: spellcheckPluginKey,
        state: {
          init(_, state) {
            const { decoSet, count } = buildSpellDecorations(state.doc, extension.options);
            extension.options.onErrorCountChange?.(count);
            return decoSet;
          },
          apply(tr, oldDecos, _oldState, newState) {
            if (tr.docChanged || tr.getMeta('spellcheck-refresh')) {
              const { decoSet, count } = buildSpellDecorations(newState.doc, extension.options);
              extension.options.onErrorCountChange?.(count);
              return decoSet;
            }
            return oldDecos.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});
