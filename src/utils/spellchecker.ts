import nspell, { type NSpellInstance } from 'nspell';

export type SpellLang = 'en' | 'es';

export interface SpellCheckResult {
  correct: boolean;
  detectedContextLang: SpellLang;
}

export interface SpellSuggestionItem {
  word: string;
  lang: SpellLang;
}

// Common Spanish & English medical/clinical words & abbreviations that Hunspell base dicts may omit
const MEDICAL_TERMS = [
  // Shared / International abbreviations
  'remonote', 'ecg', 'ekg', 'eeg', 'emg', 'mri', 'ct', 'pet', 'bmp', 'cmp', 'cbc',
  'bun', 'gfr', 'egfr', 'tfg', 'hba1c', 'bnp', 'nt-probnp', 'ldh', 'tsh', 'ast', 'alt',
  'inr', 'aptt', 'ttp', 'spo2', 'fio2', 'pao2', 'paco2', 'hco3', 'ph', 'bpm', 'lpm',
  'mmhg', 'meq', 'mcg', 'nsaid', 'nsaids', 'aine', 'aines', 'ieca', 'ara', 'hta',
  'epoc', 'copd', 'chf', 'icc', 'stemi', 'nstemi', 'scacest', 'scasest', 'osce', 'ecoe',
  'qrs', 'qtc', 'pr', 'av', 'sa', 'iv', 'im', 'sc', 'vo', 'po', 'bid', 'tid', 'qid', 'prn',
  'icu', 'uci', 'acv', 'tac', 'rmn', 'pcr', 'vsg', 'crp', 'esr', 'ldl', 'hdl', 'vldl',
  // English clinical terms
  'tachycardia', 'bradycardia', 'arrhythmia', 'arrhythmias', 'fibrillation', 'cardiomyopathy',
  'myocarditis', 'pericarditis', 'endocarditis', 'ischemia', 'ischemic', 'infarction',
  'hypoxia', 'hypoxemia', 'hypercapnia', 'dyspnea', 'orthopnea', 'hemoptysis', 'cyanosis',
  'hypertension', 'hypotension', 'hyperkalemia', 'hypokalemia', 'hyponatremia', 'hypernatremia',
  'hypercalcemia', 'hypocalcemia', 'acidosis', 'alkalosis', 'ketoacidosis', 'sepsis', 'septic',
  'pneumonia', 'pneumothorax', 'atelectasis', 'bronchospasm', 'bronchiectasis', 'emphysema',
  'nephritis', 'nephrotic', 'nephritic', 'glomerulonephritis', 'pyelonephritis', 'azotemia',
  'uremia', 'hematuria', 'proteinuria', 'oliguria', 'anuria', 'polyuria', 'hepatomegaly',
  'splenomegaly', 'cirrhosis', 'ascites', 'jaundice', 'cholestasis', 'cholecystitis',
  'pancreatitis', 'appendicitis', 'peritonitis', 'diverticulitis', 'melena', 'hematemesis',
  'hematochezia', 'paresthesia', 'paresthesias', 'hemiparesis', 'aphasia', 'dysarthria',
  'ataxia', 'nystagmus', 'meningitis', 'encephalitis', 'neuropathy', 'radiculopathy',
  'amiodarone', 'furosemide', 'metoprolol', 'carvedilol', 'lisinopril', 'losartan',
  'enalapril', 'amlodipine', 'atorvastatin', 'heparin', 'enoxaparin', 'warfarin', 'apixaban',
  'rivaroxaban', 'clopidogrel', 'metformin', 'insulin', 'vancomycin', 'ceftriaxone',
  'piperacillin', 'tazobactam', 'azithromycin', 'norepinephrine', 'epinephrine', 'dopamine',
  'dobutamine', 'auscultation', 'percussion', 'palpation', 'stent', 'angioplasty', 'pacemaker',
  // Spanish clinical terms
  'taquicardia', 'bradicardia', 'arritmia', 'arritmias', 'fibrilación', 'cardiomiopatía',
  'miocardiopatía', 'miocarditis', 'pericarditis', 'endocarditis', 'isquemia', 'isquémico',
  'isquémica', 'infarto', 'hipoxia', 'hipoxemia', 'hipercapnia', 'disnea', 'ortopnea',
  'hemoptisis', 'cianosis', 'hipertensión', 'hipotensión', 'hiperpotasemia', 'hiperkalemia',
  'hipopotasemia', 'hipokalemia', 'hiponatremia', 'hipernatremia', 'hipercalcemia',
  'hipocalcemia', 'acidosis', 'alcalosis', 'cetoacidosis', 'sepsis', 'séptico', 'séptica',
  'neumonía', 'neumotórax', 'atelectasia', 'broncoespasmo', 'bronquiectasias', 'enfisema',
  'nefritis', 'nefrótico', 'nefrítico', 'glomerulonefritis', 'pielonefritis', 'azoemia',
  'uremia', 'hematuria', 'proteinuria', 'oliguria', 'anuria', 'poliuria', 'hepatomegalia',
  'esplenomegalia', 'cirrosis', 'ascitis', 'ictericia', 'colestasis', 'colecistitis',
  'pancreatitis', 'apendicitis', 'peritonitis', 'diverticulitis', 'melena', 'hematemesis',
  'hematoquecia', 'parestesia', 'parestesias', 'hemiparesia', 'afasia', 'disartria',
  'ataxia', 'nistagmo', 'meningitis', 'encefalitis', 'neuropatía', 'radiculopatía',
  'amiodarona', 'furosemida', 'metoprolol', 'carvedilol', 'lisinopril', 'losartán',
  'enalapril', 'amlodipino', 'atorvastatina', 'heparina', 'enoxaparina', 'warfarina',
  'apixabán', 'rivaroxabán', 'clopidogrel', 'metformina', 'insulina', 'vancomicina',
  'ceftriaxona', 'piperacilina', 'tazobactam', 'azitromicina', 'noradrenalina', 'norepinefrina',
  'adrenalina', 'epinefrina', 'dopamina', 'dobutamina', 'auscultación', 'percusión',
  'palpación', 'angioplastia', 'marcapasos', 'electrocardiograma', 'fisiopatología',
  'semiología', 'anamnesis', 'diagnóstico', 'tratamiento', 'pronóstico', 'etiología',
  'patogenia', 'clínica', 'síntoma', 'síntomas', 'signo', 'signos', 'fármaco', 'fármacos',
  'posología', 'contraindicación', 'contraindicaciones', 'cardiopatía', 'valvulopatía',
  'despolarización', 'repolarización', 'auriculoventricular', 'sinoauricular', 'ventrículo',
  'aurícula', 'miocardio', 'endocardio', 'pericardio', 'electrolitos', 'creatinina',
];

const SPANISH_STOPWORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'y', 'o', 'u',
  'en', 'con', 'por', 'para', 'sin', 'sobre', 'entre', 'hacia', 'hasta', 'desde', 'según',
  'que', 'qué', 'cual', 'quien', 'como', 'cómo', 'cuando', 'donde', 'dónde', 'porque',
  'es', 'son', 'era', 'fue', 'ser', 'está', 'están', 'estaba', 'hay', 'tiene', 'tienen',
  'se', 'su', 'sus', 'le', 'les', 'lo', 'me', 'te', 'nos', 'muy', 'más', 'menos', 'pero',
  'sino', 'aunque', 'también', 'tampoco', 'no', 'sí', 'este', 'esta', 'estos', 'estas',
  'ese', 'esa', 'esos', 'esas', 'paciente', 'pacientes', 'clínico', 'clínica', 'dolor',
  'fiebre', 'tratamiento', 'diagnóstico', 'antecedentes', 'exploración', 'frecuencia',
  'presión', 'arterial', 'dosis', 'cada', 'horas', 'día', 'días', 'años', 'presenta',
]);

const ENGLISH_STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'of', 'to', 'in', 'on', 'at', 'by', 'for',
  'with', 'from', 'into', 'during', 'including', 'until', 'against', 'among', 'throughout',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does',
  'did', 'will', 'would', 'should', 'can', 'could', 'may', 'might', 'must', 'this', 'that',
  'these', 'those', 'it', 'its', 'they', 'their', 'we', 'our', 'you', 'your', 'which',
  'who', 'whom', 'what', 'when', 'where', 'why', 'how', 'not', 'no', 'yes', 'very', 'more',
  'most', 'less', 'also', 'however', 'therefore', 'patient', 'patients', 'clinical', 'pain',
  'fever', 'treatment', 'diagnosis', 'history', 'exam', 'examination', 'rate', 'pressure',
  'blood', 'dose', 'every', 'hours', 'days', 'years', 'presents', 'with',
]);

class BilingualSpellChecker {
  private enSpell: NSpellInstance | null = null;
  private esSpell: NSpellInstance | null = null;
  private loadingPromise: Promise<void> | null = null;
  private ready = false;
  private listeners = new Set<() => void>();
  private medicalSet = new Set<string>(MEDICAL_TERMS);
  private customWords = new Set<string>();
  private ignoredWords = new Set<string>();
  private validCache = new Map<string, boolean>();

  isReady(): boolean {
    return this.ready;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    this.validCache.clear();
    this.listeners.forEach((fn) => fn());
  }

  async init(): Promise<void> {
    if (this.ready) return;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        let enAff = '';
        let enDic = '';
        let esAff = '';
        let esDic = '';

        try {
          const [enAffMod, enDicMod, esAffMod, esDicMod] = await Promise.all([
            import('../../node_modules/dictionary-en/index.aff?raw'),
            import('../../node_modules/dictionary-en/index.dic?raw'),
            import('../../node_modules/dictionary-es/index.aff?raw'),
            import('../../node_modules/dictionary-es/index.dic?raw'),
          ]);
          enAff = enAffMod.default;
          enDic = enDicMod.default;
          esAff = esAffMod.default;
          esDic = esDicMod.default;
        } catch {
          [enAff, enDic, esAff, esDic] = await Promise.all([
            fetch('/dicts/en/index.aff').then((r) => (r.ok ? r.text() : '')),
            fetch('/dicts/en/index.dic').then((r) => (r.ok ? r.text() : '')),
            fetch('/dicts/es/index.aff').then((r) => (r.ok ? r.text() : '')),
            fetch('/dicts/es/index.dic').then((r) => (r.ok ? r.text() : '')),
          ]);
        }

        if (enAff && enDic) {
          this.enSpell = nspell(enAff, enDic);
        }
        if (esAff && esDic) {
          this.esSpell = nspell(esAff, esDic);
        }
        this.ready = Boolean(this.enSpell || this.esSpell);
        this.notify();
      } catch (err) {
        console.warn('Spellcheck dictionaries failed to load:', err);
      }
    })();

    return this.loadingPromise;
  }

  syncCustomDictionary(words: string[]) {
    const next = new Set(words.map((w) => w.trim().toLowerCase()).filter(Boolean));
    if (next.size === this.customWords.size && [...next].every((w) => this.customWords.has(w))) {
      return;
    }
    this.customWords = next;
    this.validCache.clear();
    this.notify();
  }

  ignoreWord(word: string) {
    this.ignoredWords.add(word.toLowerCase());
    this.validCache.clear();
    this.notify();
  }

  /**
   * Detect whether a paragraph/sentence is primarily Spanish or English
   * using function-word cues, Spanish diacritics, and dictionary hits.
   */
  detectContextLanguage(contextText: string, fallbackLang: SpellLang = 'en'): SpellLang {
    if (!contextText || !contextText.trim()) return fallbackLang;

    let esScore = 0;
    let enScore = 0;

    // Strong orthographic cues
    if (/[áéíóúüñÁÉÍÓÚÜÑ¿¡]/.test(contextText)) {
      esScore += 3;
    }
    if (/\b(?:don't|doesn't|didn't|won't|can't|isn't|aren't|it's|patient's|i'm|we're|they're)\b/i.test(contextText)) {
      enScore += 3;
    }

    const tokens = contextText.match(/\p{L}+/gu) || [];
    for (const raw of tokens) {
      const w = raw.toLowerCase();
      if (SPANISH_STOPWORDS.has(w)) esScore += 2;
      if (ENGLISH_STOPWORDS.has(w)) enScore += 2;

      if (this.esSpell && this.enSpell && w.length >= 3) {
        const inEs = this.esSpell.correct(w);
        const inEn = this.enSpell.correct(w);
        if (inEs && !inEn) esScore += 1;
        else if (inEn && !inEs) enScore += 1;
      }
    }

    if (esScore > enScore) return 'es';
    if (enScore > esScore) return 'en';
    return fallbackLang;
  }

  shouldSkipToken(word: string): boolean {
    if (!word || word.length < 2) return true;
    // Skip numbers or tokens containing digits
    if (/\d/.test(word)) return true;
    // Skip ALL-CAPS abbreviations/acronyms of 2+ letters (e.g., ECG, HTA, EPOC, QRS)
    if (word.length >= 2 && word === word.toUpperCase() && /\p{Lu}/u.test(word)) return true;
    // Skip Roman numerals
    if (/^[IVXLCDM]+$/i.test(word) && word.length <= 5 && word === word.toUpperCase()) return true;
    return false;
  }

  private isSingleWordValidIn(word: string, lang: SpellLang): boolean {
    const spell = lang === 'es' ? this.esSpell : this.enSpell;
    if (!spell) return true;
    if (spell.correct(word)) return true;

    const lower = word.toLowerCase();
    if (lower !== word && spell.correct(lower)) return true;

    // Handle capitalized first letter (e.g. Title Case)
    const capitalized = lower.charAt(0).toUpperCase() + lower.slice(1);
    if (capitalized !== word && spell.correct(capitalized)) return true;

    return false;
  }

  /**
   * Check whether a word is spelled correctly in either Spanish or English
   * (checking the active/detected language first, then the other enabled language)
   * so valid words in Spanish or English are never flagged with a red underline.
   */
  checkWord(
    word: string,
    contextLang: SpellLang,
    enabledLangs: SpellLang[] = ['en', 'es']
  ): SpellCheckResult {
    if (!this.ready || this.shouldSkipToken(word)) {
      return { correct: true, detectedContextLang: contextLang };
    }

    const lower = word.toLowerCase();
    if (
      this.medicalSet.has(lower) ||
      this.customWords.has(lower) ||
      this.ignoredWords.has(lower)
    ) {
      return { correct: true, detectedContextLang: contextLang };
    }

    const cacheKey = `${enabledLangs.join(',')}:${word}`;
    const cached = this.validCache.get(cacheKey);
    if (cached !== undefined) {
      return { correct: cached, detectedContextLang: contextLang };
    }

    // Order languages so the detected context language is checked first
    const orderedLangs: SpellLang[] =
      contextLang === 'es'
        ? (['es', 'en'] as SpellLang[]).filter((l) => enabledLangs.includes(l))
        : (['en', 'es'] as SpellLang[]).filter((l) => enabledLangs.includes(l));

    if (orderedLangs.length === 0) {
      return { correct: true, detectedContextLang: contextLang };
    }

    // Handle hyphenated words (e.g. "beta-bloqueante", "anti-inflammatory")
    if (word.includes('-')) {
      const parts = word.split('-').filter(Boolean);
      if (parts.length > 1) {
        const allPartsValid = parts.every(
          (p) =>
            this.shouldSkipToken(p) ||
            this.medicalSet.has(p.toLowerCase()) ||
            this.customWords.has(p.toLowerCase()) ||
            orderedLangs.some((l) => this.isSingleWordValidIn(p, l))
        );
        if (allPartsValid) {
          this.validCache.set(cacheKey, true);
          return { correct: true, detectedContextLang: contextLang };
        }
      }
    }

    // Check full word against the detected language first, then the second enabled language
    let isValid = false;
    for (const lang of orderedLangs) {
      if (this.isSingleWordValidIn(word, lang)) {
        isValid = true;
        break;
      }
    }

    this.validCache.set(cacheKey, isValid);
    return { correct: isValid, detectedContextLang: contextLang };
  }

  /**
   * Generate ranked suggestions for a misspelled word, prioritizing the detected
   * language (Spanish or English) and preserving initial capitalization.
   */
  getSuggestions(
    word: string,
    preferredLang: SpellLang,
    enabledLangs: SpellLang[] = ['en', 'es'],
    limit = 6
  ): SpellSuggestionItem[] {
    if (!this.ready || !word) return [];

    const orderedLangs: SpellLang[] =
      preferredLang === 'es'
        ? (['es', 'en'] as SpellLang[]).filter((l) => enabledLangs.includes(l))
        : (['en', 'es'] as SpellLang[]).filter((l) => enabledLangs.includes(l));

    const results: SpellSuggestionItem[] = [];
    const seen = new Set<string>();
    const isAllCaps = word === word.toUpperCase() && word !== word.toLowerCase();
    const isCapitalized =
      !isAllCaps && word.charAt(0) === word.charAt(0).toUpperCase() && word.charAt(0) !== word.charAt(0).toLowerCase();

    const formatCase = (s: string) => {
      if (isAllCaps) return s.toUpperCase();
      if (isCapitalized) return s.charAt(0).toUpperCase() + s.slice(1);
      return s;
    };

    const lower = word.toLowerCase();

    // First, check medical glossary for near matches (Levenshtein <= 2)
    for (const term of this.medicalSet) {
      if (Math.abs(term.length - lower.length) <= 2 && editDistance(lower, term) <= 2) {
        const formatted = formatCase(term);
        if (!seen.has(formatted.toLowerCase())) {
          seen.add(formatted.toLowerCase());
          results.push({ word: formatted, lang: preferredLang });
        }
      }
    }

    // Primary language suggestions first, then secondary language suggestions
    for (let i = 0; i < orderedLangs.length; i++) {
      const lang = orderedLangs[i];
      const spell = lang === 'es' ? this.esSpell : this.enSpell;
      if (!spell) continue;
      const raw = spell.suggest(word);
      const takeCount = i === 0 ? limit : Math.max(2, Math.floor(limit / 2));
      for (const candidate of raw.slice(0, takeCount)) {
        const formatted = formatCase(candidate);
        const key = formatted.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          results.push({ word: formatted, lang });
        }
      }
    }

    return results.slice(0, limit);
  }

  /**
   * Scan arbitrary plain text (for FloatingTextBoxes) and return token spans with spelling errors.
   */
  findErrorsInText(
    text: string,
    fallbackLang: SpellLang,
    enabledLangs: SpellLang[] = ['en', 'es']
  ): Array<{ word: string; start: number; end: number; contextLang: SpellLang }> {
    if (!this.ready || !text) return [];
    const contextLang = this.detectContextLanguage(text, fallbackLang);
    const errors: Array<{ word: string; start: number; end: number; contextLang: SpellLang }> = [];
    const regex = /[\p{L}]+(?:[-'’][\p{L}]+)*/gu;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const word = match[0];
      const res = this.checkWord(word, contextLang, enabledLangs);
      if (!res.correct) {
        errors.push({
          word,
          start: match.index,
          end: match.index + word.length,
          contextLang,
        });
      }
    }
    return errors;
  }
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export const bilingualSpellchecker = new BilingualSpellChecker();
