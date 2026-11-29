declare module 'nspell' {
  export interface NSpellInstance {
    correct(word: string): boolean;
    suggest(word: string): string[];
    add(word: string, model?: string): NSpellInstance;
    remove(word: string): NSpellInstance;
    spell(word: string): {
      correct: boolean;
      forbidden?: boolean;
      warn?: boolean;
    };
  }

  export default function nspell(aff: string, dic: string): NSpellInstance;
}
