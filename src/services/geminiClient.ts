import { GoogleGenAI, ThinkingLevel, Type, type GenerateContentResponse } from '@google/genai';
import type {
  AiChatMessage,
  AiContextScope,
  AiImageAttachment,
  AiPreferences,
  FlashcardDraftPreview,
  NoteAiContextPayload,
} from '../types/remonote';

const LS_GEMINI_KEY = 'remonote-gemini-api-key-v1';
const LS_AI_PREFS = 'remonote-ai-preferences-v1';

export interface GeminiModelOption {
  id: string;
  label: string;
  description: string;
}

export const GEMINI_MODELS: GeminiModelOption[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Default)',
    description: 'Fast multimodal reasoning for text, tables, and medical images (free-tier compatible).',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash-Lite',
    description: 'Lightweight high-speed multimodal model for rapid queries and cards.',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    description: 'High-accuracy clinical reasoning and complex image/differential analysis.',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    description: 'Deep medical synthesis and advanced reasoning.',
  },
];

export const DEFAULT_AI_PREFERENCES: AiPreferences = {
  model: 'gemini-4-hydrogen',
  proxyUrl: '',
  includeNoteContextByDefault: true,
  defaultContextScope: 'section',
};

export function loadSavedGeminiApiKey(): string {
  try {
    return window.localStorage.getItem(LS_GEMINI_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(apiKey: string): void {
  const clean = apiKey.trim();
  try {
    if (!clean) {
      window.localStorage.removeItem(LS_GEMINI_KEY);
    } else {
      window.localStorage.setItem(LS_GEMINI_KEY, clean);
    }
  } catch {
    // ignore storage errors
  }
}

export function removeGeminiApiKey(): void {
  try {
    window.localStorage.removeItem(LS_GEMINI_KEY);
  } catch {
    // ignore
  }
}

export function maskApiKey(key: string): string {
  const clean = key.trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••••••';
  return `${clean.slice(0, 4)}••••••••••••${clean.slice(-4)}`;
}

export function loadAiPreferences(): AiPreferences {
  try {
    const raw = window.localStorage.getItem(LS_AI_PREFS);
    if (!raw) return DEFAULT_AI_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AiPreferences>;
    return {
      ...DEFAULT_AI_PREFERENCES,
      ...parsed,
      model: parsed.model?.trim() || DEFAULT_AI_PREFERENCES.model,
      proxyUrl: parsed.proxyUrl?.trim() || '',
    };
  } catch {
    return DEFAULT_AI_PREFERENCES;
  }
}

export function saveAiPreferences(prefs: AiPreferences): void {
  try {
    window.localStorage.setItem(LS_AI_PREFS, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

function sanitizeErrorMessage(err: unknown, rawKey?: string): string {
  let msg = err instanceof Error ? err.message : String(err || 'Unknown Gemini API error');
  const savedKey = rawKey || loadSavedGeminiApiKey();
  if (savedKey && savedKey.length >= 6) {
    msg = msg.split(savedKey).join('[REDACTED_API_KEY]');
  }
  // Redact any Google-style AIza... strings just in case
  msg = msg.replace(/AIza[0-9A-Za-z\-_]{16,}/g, '[REDACTED_API_KEY]');

  const lower = msg.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('401')) {
    return 'Your Gemini API key appears invalid or revoked. Please check it in AI Assistant Settings.';
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return 'Gemini API rate limit or quota reached. Wait a moment before retrying or switch to another model.';
  }
  if (lower.includes('404') || lower.includes('not found') || lower.includes('not supported')) {
    return `Selected Gemini model is unavailable (${msg}). Try selecting Gemini 4 Hydrogen in Settings.`;
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network')) {
    return 'Network error while reaching Gemini API. Check your internet connection or proxy URL.';
  }
  if (lower.includes('abort')) {
    return 'Generation stopped.';
  }
  return msg;
}

function parseDataUrlToInlinePart(dataUrl: string, fallbackMime = 'image/png') {
  if (dataUrl.startsWith('data:')) {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx !== -1) {
      const header = dataUrl.slice(5, commaIdx);
      const mimeType = header.split(';')[0] || fallbackMime;
      const data = dataUrl.slice(commaIdx + 1);
      return { inlineData: { mimeType, data } };
    }
  }
  return null;
}

/**
 * Converts a local bundled asset URL or data URL into an inline base64 Gemini Part.
 */
export async function resolveImageSourceToInlinePart(src: string): Promise<{
  inlineData: { mimeType: string; data: string };
} | null> {
  const direct = parseDataUrlToInlinePart(src);
  if (direct) return direct;

  try {
    const resp = await fetch(src);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    const mimeType = blob.type || 'image/jpeg';
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image blob'));
      reader.readAsDataURL(blob);
    });
    return parseDataUrlToInlinePart(dataUrl, mimeType);
  } catch {
    return null;
  }
}

export function buildContextPromptText(
  context: NoteAiContextPayload | null,
  scope: AiContextScope
): string {
  if (!context || scope === 'none') return '';

  const lines: string[] = [
    `[ACTIVE MEDICAL NOTEBOOK CONTEXT]`,
    `Notebook: ${context.notebookName}`,
    `Subject: ${context.subjectName}`,
    `Note Title: ${context.noteTitle}`,
  ];
  if (context.headingPath.length > 0) {
    lines.push(`Current Section Path: ${context.headingPath.join(' > ')}`);
  }

  if (scope === 'selection') {
    if (context.selectedText) {
      lines.push(`\nSelected Text:\n${context.selectedText}`);
    } else if (context.surroundingText) {
      lines.push(`\nCurrent Paragraph Context:\n${context.surroundingText}`);
    }
  } else if (scope === 'section') {
    if (context.selectedText) {
      lines.push(`\nSelected Text:\n${context.selectedText}`);
    }
    if (context.sectionText) {
      lines.push(`\nCurrent Section Content:\n${context.sectionText}`);
    } else if (context.surroundingText) {
      lines.push(`\nSurrounding Context:\n${context.surroundingText}`);
    }
  } else if (scope === 'note') {
    if (context.selectedText) {
      lines.push(`\nHighlighted Selection:\n${context.selectedText}`);
    }
    lines.push(`\nFull Note Content:\n${context.fullNoteText}`);
    if (context.tablesText) {
      lines.push(`\nStructured Tables in Note:\n${context.tablesText}`);
    }
  } else if (scope === 'subject') {
    if (context.selectedText) {
      lines.push(`\nSelected Text:\n${context.selectedText}`);
    }
    lines.push(`\nCurrent Note Content:\n${context.fullNoteText}`);
    if (context.tablesText) {
      lines.push(`\nTables:\n${context.tablesText}`);
    }
    if (context.subjectNotesSummary) {
      lines.push(`\nRelated Notes in ${context.subjectName}:\n${context.subjectNotesSummary}`);
    }
  }

  if (context.highYieldPoints.length > 0) {
    lines.push(`\nHigh-Yield Highlights from this Note:\n- ${context.highYieldPoints.join('\n- ')}`);
  }

  return lines.join('\n');
}

const MEDICAL_ASSISTANT_SYSTEM_PROMPT = `You are a university-level medical tutor and clinical study assistant embedded inside RemoNOTE, a personal medical notebook.

CORE GUIDELINES:
1. Deliver clear, rigorous, medically accurate explanations tailored for medical students (mechanisms, diagnostic criteria, pathophysiology, clinical reasoning, pharmacology, differentials).
2. Use clean structured Markdown formatting: clear headings (##, ###), crisp bullet points, comparison tables (| col | col |) when contrasting diseases/drugs, and LaTeX equations ($...$ or $$...$$) where helpful.
3. Respect the user's open note context when provided. Distinguish facts directly drawn from their note versus supplementary clinical knowledge you add.
4. When images are attached (e.g., ECG strips, CXRs, CT/MRI slices, skin lesions, histology slides, pathology diagrams, handwritten notes):
   - Describe visible objective findings systematically first.
   - Clearly separate observed visual features from clinical interpretation or differential possibilities.
   - Explicitly state uncertainty or image-quality limitations where applicable.
   - Do not claim definitive medical diagnosis; remind the student that clinical correlation and qualified clinician verification are required for patient care.`;

function getClient(apiKey: string): GoogleGenAI {
  const clean = apiKey.trim();
  if (!clean) {
    throw new Error('No Gemini API key configured. Add your API key in Settings -> AI Assistant Settings.');
  }
  return new GoogleGenAI({ apiKey: clean });
}

function thinkingConfigForModel(model: string, level: ThinkingLevel) {
  if (model.includes('gemini-4') || model.includes('gemini-3')) {
    return { thinkingConfig: { thinkingLevel: level } };
  }
  return {};
}

export async function testGeminiConnection(params?: {
  apiKey?: string;
  model?: string;
  proxyUrl?: string;
}): Promise<{ ok: boolean; message: string; modelUsed: string }> {
  const prefs = loadAiPreferences();
  const model = params?.model?.trim() || prefs.model || 'gemini-4-hydrogen';
  const proxyUrl = (params?.proxyUrl ?? prefs.proxyUrl).trim();
  const apiKey = (params?.apiKey ?? loadSavedGeminiApiKey()).trim();

  if (proxyUrl) {
    try {
      const resp = await fetch(proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          model,
          contents: 'Reply with: OK',
        }),
      });
      if (!resp.ok) {
        throw new Error(`Proxy responded with HTTP ${resp.status}`);
      }
      return { ok: true, message: `Connected via backend proxy (${model}).`, modelUsed: model };
    } catch (err) {
      return { ok: false, message: sanitizeErrorMessage(err, apiKey), modelUsed: model };
    }
  }

  if (!apiKey) {
    return {
      ok: false,
      message: 'Please paste and save your Gemini API key before testing connection.',
      modelUsed: model,
    };
  }

  try {
    const ai = getClient(apiKey);
    const response = await ai.models.generateContent({
      model,
      contents: 'Reply concisely with the two words: Connection OK',
      config: {
        ...thinkingConfigForModel(model, ThinkingLevel.LOW),
        maxOutputTokens: 24,
      },
    });
    const text = (response.text || '').trim();
    return {
      ok: true,
      message: text
        ? `Connected to ${model} (${text.slice(0, 48)})`
        : `Connected cleanly to ${model}.`,
      modelUsed: model,
    };
  } catch (err) {
    return {
      ok: false,
      message: sanitizeErrorMessage(err, apiKey),
      modelUsed: model,
    };
  }
}

export async function streamGeminiChat(params: {
  history: AiChatMessage[];
  userText: string;
  attachments?: AiImageAttachment[];
  noteContext: NoteAiContextPayload | null;
  contextScope: AiContextScope;
  signal?: AbortSignal;
  onChunk: (partialFullText: string) => void;
}): Promise<string> {
  const prefs = loadAiPreferences();
  const model = prefs.model || 'gemini-4-hydrogen';
  const apiKey = loadSavedGeminiApiKey();
  const proxyUrl = prefs.proxyUrl.trim();

  const contextBlock = buildContextPromptText(params.noteContext, params.contextScope);
  const fullUserPrompt = contextBlock
    ? `${contextBlock}\n\n[USER QUESTION]\n${params.userText.trim()}`
    : params.userText.trim();

  const userParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: fullUserPrompt },
  ];

  for (const att of params.attachments || []) {
    const inline = await resolveImageSourceToInlinePart(att.dataUrl);
    if (inline) userParts.push(inline);
  }

  // Optional user-configured backend proxy fallback
  if (proxyUrl) {
    try {
      const resp = await fetch(proxyUrl, {
        method: 'POST',
        signal: params.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          model,
          systemInstruction: MEDICAL_ASSISTANT_SYSTEM_PROMPT,
          history: params.history.slice(-12).map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            text: m.text,
          })),
          parts: userParts,
        }),
      });
      if (!resp.ok) {
        throw new Error(`Proxy error HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as { text?: string };
      const finalText = data.text || '';
      params.onChunk(finalText);
      return finalText;
    } catch (err) {
      throw new Error(sanitizeErrorMessage(err, apiKey));
    }
  }

  const ai = getClient(apiKey);
  try {
    // Build multi-turn contents cleanly (including prior attachments if small/available)
    const contents: Array<{
      role: 'user' | 'model';
      parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
    }> = [];

    for (const msg of params.history.slice(-14)) {
      if (!msg.text.trim() && (!msg.attachments || msg.attachments.length === 0)) continue;
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (msg.text.trim()) parts.push({ text: msg.text });
      for (const att of msg.attachments || []) {
        const inline = parseDataUrlToInlinePart(att.dataUrl, att.mimeType);
        if (inline) parts.push(inline);
      }
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts,
      });
    }

    contents.push({
      role: 'user',
      parts: userParts,
    });

    const stream = await ai.models.generateContentStream({
      model,
      contents,
      config: {
        systemInstruction: MEDICAL_ASSISTANT_SYSTEM_PROMPT,
        ...thinkingConfigForModel(model, ThinkingLevel.MEDIUM),
      },
    });

    let accumulated = '';
    for await (const chunk of stream as AsyncIterable<GenerateContentResponse>) {
      if (params.signal?.aborted) {
        throw new Error('AbortError: Generation stopped by user.');
      }
      const piece = chunk.text || '';
      if (piece) {
        accumulated += piece;
        params.onChunk(accumulated);
      }
    }
    return accumulated.trim();
  } catch (err) {
    throw new Error(sanitizeErrorMessage(err, apiKey));
  }
}

const FLASHCARD_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    clinicalVignette: {
      type: Type.STRING,
      description:
        'Optional concise 1-2 sentence clinical vignette in the SAME language as the source text if clinically relevant, else empty string.',
    },
    front: {
      type: Type.STRING,
      description:
        'Focused, clear active-recall medical question at university medical school level, written in the EXACT SAME language as the source text.',
    },
    back: {
      type: Type.STRING,
      description:
        'Concise, direct high-yield core answer written in the EXACT SAME language as the source text.',
    },
    explanation: {
      type: Type.STRING,
      description:
        'Detailed explanation covering pathophysiology/mechanism, clinical relevance, criteria, or key differentials, written in the EXACT SAME language as the source text.',
    },
    noteBasis: {
      type: Type.STRING,
      enum: ['from-notes', 'mixed', 'additional-context'],
      description:
        'Whether answer relies directly on the provided notes, mixes notes + added medical context, or relies mostly on added context.',
    },
    additionalContextNote: {
      type: Type.STRING,
      description:
        'Brief note (in the SAME language as the source text) specifying what extra medical details were added beyond the open note, or empty string if strictly from notes.',
    },
    suggestedTopic: {
      type: Type.STRING,
      description:
        'Concise topic name matching the note or subheading, in the SAME language as the source text.',
    },
    suggestedTags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Up to 4 short clinical tags in the SAME language as the source text (e.g. Cardiología, ECG, Farmacología for Spanish notes).',
    },
  },
  required: ['front', 'back', 'explanation', 'noteBasis', 'suggestedTopic', 'suggestedTags'],
};

const APP_LANGUAGE_NAMES: Record<string, string> = {
  es: 'Spanish',
  en: 'English',
  pt: 'Portuguese',
  fr: 'French',
};

function detectSourceLanguageHint(sample: string, fallbackAppLang?: string): string | null {
  const clean = sample.trim();
  if (!clean) {
    return fallbackAppLang ? APP_LANGUAGE_NAMES[fallbackAppLang] || null : null;
  }

  const lower = clean.toLowerCase();
  const hasSpanishMarks = /[ñ¿¡áéíóúü]/i.test(clean);
  const hasPortugueseMarks = /[ãõçâêô]/i.test(clean);
  const hasFrenchMarks = /[àâçèéêëîïôùûüœ]/i.test(clean);

  const esHits = (
    lower.match(
      /\b(el|la|los|las|de|del|que|con|por|para|una|uno|como|pero|entre|sobre|mediante|durante|paciente|tratamiento|diagnóstico|fisiopatología|mecanismo|síntomas|causas|células|sangre|corazón|presión|arterial|insuficiencia|renal|fármaco|dosis|efecto|adverso|cuál|cuáles|qué|cómo)\b/g
    ) || []
  ).length;
  const ptHits = (
    lower.match(
      /\b(os|as|dos|das|uma|não|com|para|pelo|pela|entre|sobre|paciente|tratamento|diagnóstico|fisiopatologia|mecanismo|sintomas|causas|células|sangue|coração|pressão|insuficiência|fármaco|efeito)\b/g
    ) || []
  ).length;
  const frHits = (
    lower.match(
      /\b(le|la|les|des|une|avec|pour|dans|par|entre|sur|chez|patient|traitement|diagnostic|physiopathologie|mécanisme|symptômes|causes|cellules|sang|cœur|pression|insuffisance|médicament)\b/g
    ) || []
  ).length;
  const enHits = (
    lower.match(
      /\b(the|and|with|for|from|that|this|which|between|during|patient|treatment|diagnosis|pathophysiology|mechanism|symptoms|causes|cells|blood|heart|pressure|failure|drug|dose|adverse|what|how|why)\b/g
    ) || []
  ).length;

  if ((hasSpanishMarks || esHits >= 2) && esHits >= enHits && esHits >= ptHits && !hasPortugueseMarks) {
    return 'Spanish';
  }
  if ((hasPortugueseMarks || ptHits >= 2) && ptHits > esHits && ptHits >= enHits) {
    return 'Portuguese';
  }
  if ((hasFrenchMarks || frHits >= 2) && frHits > esHits && frHits >= enHits) {
    return 'French';
  }
  if (enHits >= 2 && enHits > esHits && enHits > ptHits && enHits > frHits) {
    return 'English';
  }
  if (hasSpanishMarks) return 'Spanish';
  if (hasPortugueseMarks) return 'Portuguese';
  if (hasFrenchMarks) return 'French';

  return fallbackAppLang ? APP_LANGUAGE_NAMES[fallbackAppLang] || null : null;
}

interface RawGeneratedFlashcard {
  clinicalVignette?: string;
  front: string;
  back: string;
  explanation: string;
  noteBasis: 'from-notes' | 'mixed' | 'additional-context';
  additionalContextNote?: string;
  suggestedTopic?: string;
  suggestedTags?: string[];
}

async function runStructuredFlashcardRequest(params: {
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
}): Promise<RawGeneratedFlashcard> {
  const prefs = loadAiPreferences();
  const model = prefs.model || 'gemini-4-hydrogen';
  const apiKey = loadSavedGeminiApiKey();
  const proxyUrl = prefs.proxyUrl.trim();

  if (proxyUrl) {
    try {
      const resp = await fetch(proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'flashcard',
          model,
          parts: params.parts,
          responseSchema: FLASHCARD_RESPONSE_SCHEMA,
        }),
      });
      if (!resp.ok) throw new Error(`Proxy error HTTP ${resp.status}`);
      return (await resp.json()) as RawGeneratedFlashcard;
    } catch (err) {
      throw new Error(sanitizeErrorMessage(err, apiKey));
    }
  }

  const ai = getClient(apiKey);
  try {
    const response = await ai.models.generateContent({
      model,
      contents: params.parts,
      config: {
        ...thinkingConfigForModel(model, ThinkingLevel.MEDIUM),
        responseMimeType: 'application/json',
        responseSchema: FLASHCARD_RESPONSE_SCHEMA,
      },
    });
    const rawText = response.text?.trim() || '{}';
    const parsed = JSON.parse(rawText) as RawGeneratedFlashcard;
    return parsed;
  } catch (err) {
    throw new Error(sanitizeErrorMessage(err, apiKey));
  }
}

export async function generateMedicalFlashcardFromText(params: {
  context: NoteAiContextPayload;
  existingQuestions?: string[];
  extraInstruction?: string;
  fallbackLanguage?: string;
}): Promise<FlashcardDraftPreview> {
  const { context, existingQuestions = [], extraInstruction, fallbackLanguage } = params;
  const avoidList =
    existingQuestions.length > 0
      ? `\nEXISTING QUESTIONS IN THIS NOTE (DO NOT DUPLICATE OR PARAPHRASE THESE — generate a distinct concept or angle):\n- ${existingQuestions.slice(0, 15).join('\n- ')}`
      : '';

  const detectedLang = detectSourceLanguageHint(
    `${context.selectedText}\n${context.noteTitle}\n${context.sectionText || context.surroundingText}`,
    fallbackLanguage
  );

  const prompt = `You are a senior medical school professor creating a high-yield medical flashcard for active recall.

HIERARCHY & CONTEXT:
- Notebook: ${context.notebookName}
- Subject: ${context.subjectName}
- Note Title: ${context.noteTitle}
- Section Path: ${context.headingPath.join(' > ') || 'General'}

PRIMARY SELECTED TEXT TO TURN INTO A FLASHCARD:
"""
${context.selectedText}
"""

SURROUNDING NOTE CONTEXT & TABLES:
${context.sectionText || context.surroundingText || context.fullNoteText.slice(0, 3500)}
${context.tablesText ? `\nTABLES:\n${context.tablesText}` : ''}
${context.highYieldPoints.length > 0 ? `\nHIGH-YIELD POINTS IN NOTE:\n- ${context.highYieldPoints.join('\n- ')}` : ''}
${avoidList}
${extraInstruction ? `\nUSER REFINEMENT INSTRUCTION: ${extraInstruction}` : ''}

CRITICAL LANGUAGE RULE:
- Detect the language of the PRIMARY SELECTED TEXT above${detectedLang ? ` (detected source language: ${detectedLang})` : ''}.
- Write EVERY single output field (clinicalVignette, front, back, explanation, additionalContextNote, suggestedTopic, suggestedTags) in that EXACT SAME language.
- If the source text is in Spanish, write the entire flashcard in natural medical Spanish. If it is in English, Portuguese, French, or any other language, match that exact language.
- NEVER translate the card into English unless the user refinement instruction explicitly asks for translation.

MEDICAL REQUIREMENTS:
- University medical school rigor (USMLE/clinical level).
- Create ONE focused question (plus an optional brief clinical vignette when it adds clinical reasoning value), a clear direct answer, and a thorough explanation covering mechanism/pathophysiology, criteria, or key differentials.
- Keep the card focused on a single testable concept.
- Set noteBasis accurately: 'from-notes' if strictly supported by the note, 'mixed' if note + brief standard clinical clarification, or 'additional-context' if mostly external knowledge. If you added info not present in the note, summarize what was added in additionalContextNote (in the same language as the source text).`;

  const res = await runStructuredFlashcardRequest({ parts: [{ text: prompt }] });
  return {
    front: (res.front || '').trim(),
    back: (res.back || '').trim(),
    clinicalVignette: res.clinicalVignette?.trim() || '',
    explanation: res.explanation?.trim() || '',
    noteBasis: res.noteBasis || 'from-notes',
    additionalContextNote: res.additionalContextNote?.trim() || '',
    topic: res.suggestedTopic?.trim() || context.topic || context.noteTitle,
    tags:
      Array.isArray(res.suggestedTags) && res.suggestedTags.length > 0
        ? res.suggestedTags.slice(0, 5)
        : [context.subjectName].filter(Boolean),
  };
}

export async function generateMedicalFlashcardFromImage(params: {
  imageSrc: string;
  imageCaption?: string;
  imageOcrText?: string;
  context: NoteAiContextPayload | null;
  existingQuestions?: string[];
  extraInstruction?: string;
  fallbackLanguage?: string;
}): Promise<FlashcardDraftPreview> {
  const inlinePart = await resolveImageSourceToInlinePart(params.imageSrc);
  if (!inlinePart) {
    throw new Error('Could not read the image data for Gemini analysis.');
  }

  const avoidList =
    params.existingQuestions && params.existingQuestions.length > 0
      ? `\nEXISTING QUESTIONS (AVOID DUPLICATING):\n- ${params.existingQuestions.slice(0, 15).join('\n- ')}`
      : '';

  const ctxSummary = params.context
    ? `Notebook: ${params.context.notebookName} | Subject: ${params.context.subjectName} | Note: ${params.context.noteTitle}\nSection: ${params.context.headingPath.join(' > ') || 'General'}\nRelated note excerpt:\n${(params.context.sectionText || params.context.fullNoteText).slice(0, 2400)}`
    : 'Standalone medical image study flashcard';

  const detectedLang = detectSourceLanguageHint(
    `${params.imageCaption || ''}\n${params.imageOcrText || ''}\n${params.context?.noteTitle || ''}\n${params.context?.sectionText || params.context?.fullNoteText || ''}`,
    params.fallbackLanguage
  );

  const prompt = `You are a senior medical educator generating an image-based active-recall flashcard from this medical image/diagram/tracing.

NOTE CONTEXT:
${ctxSummary}
${params.imageCaption ? `Image Caption: ${params.imageCaption}` : ''}
${params.imageOcrText ? `Image Text/OCR Hints: ${params.imageOcrText}` : ''}
${avoidList}
${params.extraInstruction ? `\nUSER REFINEMENT INSTRUCTION: ${params.extraInstruction}` : ''}

CRITICAL LANGUAGE RULE:
- Match the language of any text inside the image, its caption/OCR, or the note context${detectedLang ? ` (detected language: ${detectedLang})` : ''}.
- Write EVERY output field (clinicalVignette, front, back, explanation, additionalContextNote, suggestedTopic, suggestedTags) in that EXACT SAME language (e.g., Spanish if the image text or note is in Spanish). Do not translate to English unless explicitly asked.

MEDICAL REQUIREMENTS:
- Formulate a focused medical-school-level question asking the student to identify an anatomical structure, ECG rhythm/abnormality, radiologic finding, pathophysiologic mechanism, or clinical correlate shown in this image.
- Distinguish objective visible features in the image from clinical interpretation, and never claim definitive patient diagnosis.
- Provide a crisp direct answer on the back plus a thorough educational explanation.
- Recommend whether the image is best on the 'front' (e.g., spot diagnosis / identify finding) — the user can still change placement before saving.`;

  const res = await runStructuredFlashcardRequest({
    parts: [{ text: prompt }, inlinePart],
  });

  return {
    front: (res.front || '').trim(),
    back: (res.back || '').trim(),
    clinicalVignette: res.clinicalVignette?.trim() || '',
    explanation: res.explanation?.trim() || '',
    noteBasis: res.noteBasis || 'mixed',
    additionalContextNote: res.additionalContextNote?.trim() || '',
    topic: res.suggestedTopic?.trim() || params.context?.topic || 'Visual Medical Concept',
    tags:
      Array.isArray(res.suggestedTags) && res.suggestedTags.length > 0
        ? res.suggestedTags.slice(0, 5)
        : [params.context?.subjectName || 'Visual Study'],
    imageDataUrl: params.imageSrc,
    imageSide: 'front',
    imageCaption: params.imageCaption || '',
  };
}
