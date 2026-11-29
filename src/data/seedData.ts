import type {
  AppSettings,
  ColorShortcut,
  CommandShortcut,
  EditorPreset,
  Flashcard,
  Folder,
  MedicalTemplate,
  Note,
  SmartCollection,
  SpacingConfig,
} from '../types/remonote';
import cardiacConductionDiagram from '../assets/images/cardiac_conduction_diagram_1795796347637.jpg';
import ecgRhythmStrip from '../assets/images/ecg_rhythm_strip_1795796348705.jpg';

export const DEFAULT_SPACING: SpacingConfig = {
  lineHeight: 1.5,
  spaceBefore: 0,
  spaceAfter: 8,
  headingGap: 14,
  listGap: 3,
  textIndent: 0,
  pageMarginX: 48,
  pageMarginY: 40,
};

export const DEFAULT_PAGE_LAYOUT = {
  orientation: 'portrait' as const,
  columns: 1 as const,
  columnGap: 28,
};

export const SPACING_QUICK_PRESETS: Array<{
  id: string;
  name: string;
  spacing: SpacingConfig;
}> = [
  {
    id: 'very-compact',
    name: 'Very Compact',
    spacing: {
      lineHeight: 1.18,
      spaceBefore: 0,
      spaceAfter: 2,
      headingGap: 6,
      listGap: 1,
      textIndent: 0,
      pageMarginX: 28,
      pageMarginY: 24,
    },
  },
  {
    id: 'compact',
    name: 'Compact',
    spacing: {
      lineHeight: 1.32,
      spaceBefore: 0,
      spaceAfter: 5,
      headingGap: 10,
      listGap: 2,
      textIndent: 0,
      pageMarginX: 36,
      pageMarginY: 30,
    },
  },
  {
    id: 'normal',
    name: 'Normal',
    spacing: DEFAULT_SPACING,
  },
  {
    id: 'comfortable',
    name: 'Comfortable',
    spacing: {
      lineHeight: 1.65,
      spaceBefore: 2,
      spaceAfter: 12,
      headingGap: 18,
      listGap: 5,
      textIndent: 0,
      pageMarginX: 56,
      pageMarginY: 48,
    },
  },
  {
    id: 'spacious',
    name: 'Spacious',
    spacing: {
      lineHeight: 1.85,
      spaceBefore: 4,
      spaceAfter: 16,
      headingGap: 24,
      listGap: 8,
      textIndent: 0,
      pageMarginX: 68,
      pageMarginY: 56,
    },
  },
];

export const DEFAULT_EDITOR_PRESETS: EditorPreset[] = [
  {
    id: 'preset-medical-notes',
    name: 'Medical Notes',
    description: 'High-density compact spacing, crisp 14px body, centered focus.',
    fontFamily: "'Public Sans', system-ui, sans-serif",
    fontSize: 14,
    pageWidth: 'centered',
    spacing: SPACING_QUICK_PRESETS[1].spacing,
  },
  {
    id: 'preset-lecture-notes',
    name: 'Lecture Notes',
    description: 'Balanced spacing for rapid live lecture transcription.',
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    fontSize: 15,
    pageWidth: 'wide',
    spacing: DEFAULT_SPACING,
  },
  {
    id: 'preset-clinical-cases',
    name: 'Clinical Cases',
    description: 'Academic serif prose with comfortable margins for case write-ups.',
    fontFamily: "'Source Serif 4', Georgia, serif",
    fontSize: 16,
    pageWidth: 'centered',
    spacing: SPACING_QUICK_PRESETS[3].spacing,
  },
];

export const DEFAULT_COLOR_SHORTCUTS: ColorShortcut[] = [
  // Text Color Shortcuts (ALT + Q/W/E/R/T/Y)
  {
    id: 'tc-default',
    type: 'text',
    label: 'Default / Black',
    color: 'inherit',
    keyCombo: { code: 'KeyQ', key: 'Q', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'tc-blue',
    type: 'text',
    label: 'Clinical Blue',
    color: '#2563EB',
    keyCombo: { code: 'KeyW', key: 'W', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'tc-green',
    type: 'text',
    label: 'Physiology Green',
    color: '#16A34A',
    keyCombo: { code: 'KeyE', key: 'E', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'tc-red',
    type: 'text',
    label: 'Pathology Red',
    color: '#DC2626',
    keyCombo: { code: 'KeyR', key: 'R', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'tc-purple',
    type: 'text',
    label: 'Pharmacology Purple',
    color: '#9333EA',
    keyCombo: { code: 'KeyT', key: 'T', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'tc-orange',
    type: 'text',
    label: 'Alert Orange',
    color: '#EA580C',
    keyCombo: { code: 'KeyY', key: 'Y', alt: true, ctrl: false, shift: false, meta: false },
  },
  // Highlight Shortcuts (ALT + 1..6)
  {
    id: 'hl-yellow',
    type: 'highlight',
    label: 'Yellow Highlight',
    color: '#FEF08A',
    keyCombo: { code: 'Digit1', key: '1', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'hl-green',
    type: 'highlight',
    label: 'Green Highlight',
    color: '#BBF7D0',
    keyCombo: { code: 'Digit2', key: '2', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'hl-blue',
    type: 'highlight',
    label: 'Blue Highlight',
    color: '#BFDBFE',
    keyCombo: { code: 'Digit3', key: '3', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'hl-pink',
    type: 'highlight',
    label: 'Pink Highlight',
    color: '#FBCFE8',
    keyCombo: { code: 'Digit4', key: '4', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'hl-orange',
    type: 'highlight',
    label: 'Orange Highlight',
    color: '#FED7AA',
    keyCombo: { code: 'Digit5', key: '5', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'hl-purple',
    type: 'highlight',
    label: 'Purple Highlight',
    color: '#E9D5FF',
    keyCombo: { code: 'Digit6', key: '6', alt: true, ctrl: false, shift: false, meta: false },
  },
];

export const DEFAULT_COMMAND_SHORTCUTS: CommandShortcut[] = [
  {
    id: 'commandPalette',
    label: 'Command Palette',
    keyCombo: { code: 'KeyK', key: 'K', alt: false, ctrl: true, shift: false, meta: false },
  },
  {
    id: 'quickCapture',
    label: 'Quick Capture Note',
    keyCombo: { code: 'KeyN', key: 'N', alt: true, ctrl: false, shift: false, meta: false },
  },
  {
    id: 'focusMode',
    label: 'Toggle Focus Mode',
    keyCombo: { code: 'KeyF', key: 'F', alt: false, ctrl: true, shift: true, meta: false },
  },
  {
    id: 'lectureMode',
    label: 'Toggle Lecture Mode',
    keyCombo: { code: 'KeyL', key: 'L', alt: false, ctrl: true, shift: true, meta: false },
  },
  {
    id: 'knowledgeGraph',
    label: 'Open Knowledge Graph',
    keyCombo: { code: 'KeyG', key: 'G', alt: false, ctrl: true, shift: true, meta: false },
  },
  {
    id: 'reopenClosedTab',
    label: 'Reopen Closed Tab',
    keyCombo: { code: 'KeyT', key: 'T', alt: true, ctrl: false, shift: true, meta: false },
  },
];

export const DEFAULT_SMART_COLLECTIONS: SmartCollection[] = [
  {
    id: 'sc-cardiology',
    name: 'Cardiology Notes',
    icon: '🫀',
    folderIds: ['fld-cardio', 'fld-arrhythmias'],
    tags: [],
    modifiedWithinDays: null,
  },
  {
    id: 'sc-high-yield',
    name: 'High-Yield Notes',
    icon: '⚡',
    folderIds: [],
    tags: ['high-yield', 'exam'],
    modifiedWithinDays: null,
    onlyHighYield: true,
  },
  {
    id: 'sc-week',
    name: 'Modified This Week',
    icon: '🗓️',
    folderIds: [],
    tags: [],
    modifiedWithinDays: 7,
  },
  {
    id: 'sc-pharma',
    name: 'Pharmacology Notes',
    icon: '💊',
    folderIds: ['fld-pharma'],
    tags: ['pharmacology'],
    modifiedWithinDays: null,
  },
  {
    id: 'sc-unfinished',
    name: 'Unfinished Notes',
    icon: '✍️',
    folderIds: [],
    tags: [],
    modifiedWithinDays: null,
    onlyUnfinished: true,
  },
  {
    id: 'sc-needs-review',
    name: 'NeedsReview',
    icon: '🔍',
    folderIds: [],
    tags: ['NeedsReview'],
    modifiedWithinDays: null,
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'singleton',
  language: 'en',
  theme: 'light',
  accentColor: '#2563EB',
  editorBgLight: '#FFFFFF',
  editorBgDark: '#1B1E24',
  defaultFontFamily: "'Public Sans', system-ui, sans-serif",
  defaultFontSize: 15,
  defaultPageWidth: 'centered',
  defaultSpacing: DEFAULT_SPACING,
  defaultTemplateId: null,
  sidebarCollapsed: false,
  toolbarVisibility: {
    formatting: true,
    colorStatus: true,
    alignment: true,
    lists: true,
    insert: true,
    medical: true,
    spacing: true,
    exportActions: true,
  },
  shortcuts: DEFAULT_COLOR_SHORTCUTS,
  commandShortcuts: DEFAULT_COMMAND_SHORTCUTS,
  presets: DEFAULT_EDITOR_PRESETS,
  pdfOptions: {
    pageSize: 'A4',
    orientation: 'portrait',
    marginMm: 14,
    includeHeader: true,
    includeFooter: true,
    includePageNumbers: true,
  },
  lastOpenedNoteId: 'note-cardiac-conduction',
  openTabs: [
    { noteId: 'note-cardiac-conduction', isPinned: true },
    { noteId: 'note-afib-management', isPinned: false },
  ],
  closedTabHistory: [],
  smartCollections: DEFAULT_SMART_COLLECTIONS,
  autoBackupIntervalMinutes: 5,
  lastAutoBackupAt: null,
  spellcheckEnabled: true,
  spellcheckLanguages: ['en', 'es'],
  customDictionary: [],
  recentTableColors: [],
};

function makeHeading(level: number, text: string, id: string, collapsed = false) {
  return {
    type: 'heading',
    attrs: { level, id, collapsed },
    content: [{ type: 'text', text }],
  };
}

function makeParagraph(text: string) {
  if (!text) return { type: 'paragraph' };
  return {
    type: 'paragraph',
    content: [{ type: 'text', text }],
  };
}

function makeBulletList(items: string[]) {
  return {
    type: 'bulletList',
    content: items.map((item) => ({
      type: 'listItem',
      content: [makeParagraph(item)],
    })),
  };
}

export const BUILTIN_TEMPLATES: MedicalTemplate[] = [
  {
    id: 'tpl-disease',
    name: 'Disease & Pathology',
    category: 'Pathology',
    description: 'Structured clinical monograph from etiology to prognosis.',
    icon: '🫀',
    isBuiltIn: true,
    contentJSON: {
      type: 'doc',
      content: [
        makeHeading(2, 'Definition', 'def'),
        makeParagraph('Concise clinical definition and hallmark pathophysiology.'),
        makeHeading(2, 'Epidemiology', 'epi'),
        makeBulletList(['Incidence / prevalence', 'Age & sex distribution', 'Key geographic or demographic patterns']),
        makeHeading(2, 'Etiology & Risk Factors', 'etio'),
        makeBulletList(['Primary causes', 'Modifiable vs. non-modifiable risk factors']),
        makeHeading(2, 'Pathophysiology', 'patho'),
        {
          type: 'callout',
          attrs: { calloutType: 'pathophys', title: 'Core Mechanism' },
          content: [makeParagraph('Outline cellular and hemodynamic cascade here.')],
        },
        makeHeading(2, 'Clinical Manifestations', 'clin'),
        makeBulletList(['Cardinal symptoms', 'Systemic features']),
        makeHeading(2, 'Physical Examination', 'pe'),
        makeBulletList(['Vital signs', 'Inspection, palpation, percussion, auscultation']),
        makeHeading(2, 'Diagnosis & Differential', 'dx'),
        makeBulletList(['Gold-standard diagnostic test', 'Laboratory & imaging findings', 'Top differentials to exclude']),
        makeHeading(2, 'Treatment & Complications', 'tx'),
        makeBulletList(['First-line acute management', 'Long-term maintenance', 'Major complications & prognosis']),
      ],
    },
  },
  {
    id: 'tpl-pharmacology',
    name: 'Pharmacology Monograph',
    category: 'Pharmacology',
    description: 'Drug class, MOA, PK/PD, adverse effects, and interactions.',
    icon: '💊',
    isBuiltIn: true,
    contentJSON: {
      type: 'doc',
      content: [
        makeHeading(2, 'Drug & Class', 'drug-class'),
        makeParagraph('Generic name, class, prototype agent.'),
        makeHeading(2, 'Mechanism of Action', 'moa'),
        {
          type: 'callout',
          attrs: { calloutType: 'moa', title: 'Receptor & Pathway Target' },
          content: [makeParagraph('Target receptor/enzyme, downstream signaling, physiological effect.')],
        },
        makeHeading(2, 'Clinical Indications', 'indications'),
        makeBulletList(['Primary FDA-approved indications', 'High-yield off-label uses']),
        makeHeading(2, 'Pharmacokinetics (ADME)', 'pk'),
        makeBulletList(['Absorption & bioavailability', 'Distribution & protein binding', 'Metabolism (CYP450) & Elimination (t1/2)']),
        makeHeading(2, 'Contraindications & Warnings', 'contra'),
        makeBulletList(['Absolute contraindications', 'Black-box warnings']),
        makeHeading(2, 'Adverse Effects & Interactions', 'ade'),
        makeBulletList(['Common side effects', 'Severe/idiosyncratic toxicity', 'Major drug-drug interactions & typical dosing']),
      ],
    },
  },
  {
    id: 'tpl-clinical-case',
    name: 'Clinical Case Presentation',
    category: 'Clinical',
    description: 'Complete patient workup from HPI to final management plan.',
    icon: '🩺',
    isBuiltIn: true,
    contentJSON: {
      type: 'doc',
      content: [
        makeHeading(2, 'Patient Demographics & Chief Complaint', 'cc'),
        makeParagraph('Age, sex, setting, chief complaint & duration.'),
        makeHeading(2, 'History of Present Illness (HPI)', 'hpi'),
        makeParagraph('OPQRST characterization, pertinent positives and negatives.'),
        makeHeading(2, 'Past Medical History & Medications', 'pmh'),
        makeBulletList(['PMH / PSH', 'Medications & allergies', 'Social & family history']),
        makeHeading(2, 'Physical Examination', 'pe'),
        makeParagraph('Vitals (T, HR, BP, RR, SpO2) and focused organ-system exam.'),
        makeHeading(2, 'Labs & Imaging', 'labs'),
        makeBulletList(['CBC / CMP / Cardiac markers', 'ECG / CXR / CT / Echo findings']),
        makeHeading(2, 'Assessment, Differential & Management', 'plan'),
        makeBulletList(['Leading diagnosis', 'Differential diagnosis list', 'Diagnostic & therapeutic plan']),
      ],
    },
  },
  {
    id: 'tpl-anatomy',
    name: 'Anatomy Structure Sheet',
    category: 'Anatomy',
    description: 'Location, anatomical relations, neurovascular supply, clinical correlates.',
    icon: '🦴',
    isBuiltIn: true,
    contentJSON: {
      type: 'doc',
      content: [
        makeHeading(2, 'Structure & Location', 'loc'),
        makeParagraph('Anatomical region, borders, surface landmarks.'),
        makeHeading(2, 'Anatomical Relations', 'rel'),
        makeBulletList(['Anterior / Posterior', 'Medial / Lateral', 'Superior / Inferior']),
        makeHeading(2, 'Neurovascular Supply & Lymphatics', 'nv'),
        makeBulletList(['Arterial supply', 'Venous drainage', 'Innervation (motor/sensory/autonomic)', 'Lymphatic drainage']),
        makeHeading(2, 'Function & Clinical Relevance', 'clin-rel'),
        {
          type: 'callout',
          attrs: { calloutType: 'clinical-pearl', title: 'Surgical / Clinical Pearl' },
          content: [makeParagraph('Common injury patterns, nerve entrapments, or surgical landmarks.')],
        },
      ],
    },
  },
  {
    id: 'tpl-guidelines',
    name: 'Clinical Guidelines',
    category: 'Guidelines',
    description: 'Diagnostic criteria, risk stratification, and treatment algorithm.',
    icon: '📋',
    isBuiltIn: true,
    contentJSON: {
      type: 'doc',
      content: [
        makeHeading(2, 'Diagnostic Criteria & Classification', 'criteria'),
        makeBulletList(['Major vs. minor criteria', 'Severity staging / grading']),
        makeHeading(2, 'Initial Workup', 'workup'),
        makeBulletList(['Immediate bedside tests', 'Risk stratification scores']),
        makeHeading(2, 'Treatment Algorithm', 'algo'),
        {
          type: 'orderedList',
          content: [
            { type: 'listItem', content: [makeParagraph('Step 1: Stabilization & initial therapy')] },
            { type: 'listItem', content: [makeParagraph('Step 2: Escalation if refractory')] },
            { type: 'listItem', content: [makeParagraph('Step 3: Long-term secondary prevention & follow-up')] },
          ],
        },
      ],
    },
  },
];

const now = Date.now();
const hour = 3600 * 1000;

export const SEED_FOLDERS: Folder[] = [
  {
    id: 'fld-med-school',
    name: 'Medical School',
    description: 'Core preclinical and clinical rotation notebooks.',
    parentId: null,
    color: '#2563EB',
    icon: '🏥',
    order: 0,
    isExpanded: true,
    createdAt: now - 72 * hour,
    updatedAt: now - 2 * hour,
  },
  {
    id: 'fld-cardiology',
    name: 'Cardiology',
    description: 'Cardiac physiology, conduction, ECG interpretation, and valvular disease.',
    parentId: 'fld-med-school',
    color: '#DC2626',
    icon: '🫀',
    order: 0,
    isExpanded: true,
    createdAt: now - 70 * hour,
    updatedAt: now - 1 * hour,
  },
  {
    id: 'fld-cardiac-phys',
    name: 'Cardiac Physiology',
    description: 'Hemodynamics, Frank-Starling curves, and pressure-volume loops.',
    parentId: 'fld-cardiology',
    color: '#EA580C',
    icon: '📈',
    order: 0,
    isExpanded: false,
    createdAt: now - 68 * hour,
    updatedAt: now - 5 * hour,
  },
  {
    id: 'fld-arrhythmias',
    name: 'ECG & Arrhythmias',
    description: 'Conduction pathways, tachyarrhythmias, and heart blocks.',
    parentId: 'fld-cardiology',
    color: '#DC2626',
    icon: '⚡',
    order: 1,
    isExpanded: false,
    createdAt: now - 65 * hour,
    updatedAt: now - 1 * hour,
  },
  {
    id: 'fld-neurology',
    name: 'Neurology',
    description: 'Neuroanatomy, stroke syndromes, epilepsy, and movement disorders.',
    parentId: 'fld-med-school',
    color: '#7C3AED',
    icon: '🧠',
    order: 1,
    isExpanded: false,
    createdAt: now - 60 * hour,
    updatedAt: now - 14 * hour,
  },
  {
    id: 'fld-pharmacology',
    name: 'Pharmacology',
    description: 'Autonomic, cardiovascular, antimicrobial, and endocrine therapeutics.',
    parentId: 'fld-med-school',
    color: '#16A34A',
    icon: '💊',
    order: 2,
    isExpanded: false,
    createdAt: now - 58 * hour,
    updatedAt: now - 10 * hour,
  },
  {
    id: 'fld-clinical-cases',
    name: 'Clinical Cases',
    description: 'Ward round cases, SOAP presentations, and OSCE prep.',
    parentId: 'fld-med-school',
    color: '#0891B2',
    icon: '🩺',
    order: 3,
    isExpanded: false,
    createdAt: now - 50 * hour,
    updatedAt: now - 20 * hour,
  },
];

export const SEED_NOTES: Note[] = [
  {
    id: 'note-cardiac-conduction',
    title: 'Cardiac Conduction System & ECG Correlation',
    subtitle: 'Pacemaker hierarchy, nodal delay, and normal sinus waveform intervals',
    icon: '⚡',
    folderId: 'fld-arrhythmias',
    tags: ['Cardiology', 'ECG', 'High-Yield'],
    isFavorite: true,
    isPinned: true,
    isArchived: false,
    isTrashed: false,
    trashedAt: null,
    fontFamily: "'Public Sans', system-ui, sans-serif",
    fontSize: 15,
    pageWidth: 'wide',
    customBg: null,
    spacing: DEFAULT_SPACING,
    order: 0,
    createdAt: now - 48 * hour,
    updatedAt: now - 0.5 * hour,
    lastOpenedAt: now - 0.2 * hour,
    versions: [],
    floatingImages: [
      {
        id: 'img-heart-conduction',
        src: cardiacConductionDiagram,
        x: 560,
        y: 36,
        width: 310,
        height: 235,
        rotation: 0,
        opacity: 1,
        zIndex: 2,
        locked: false,
        borderStyle: 'subtle',
        shadowStyle: 'soft',
        caption: 'Fig 1. Anatomical cardiac conduction pathway (drag or resize freely)',
        ocrText: 'SA Node AV Node Internodal Pathways Bundle of His Left Bundle Branch Right Bundle Branch Purkinje Fibers',
        wrapText: true,
        annotations: [],
      },
      {
        id: 'img-ecg-strip',
        src: ecgRhythmStrip,
        x: 560,
        y: 315,
        width: 310,
        height: 175,
        rotation: 0,
        opacity: 1,
        zIndex: 3,
        locked: false,
        borderStyle: 'subtle',
        shadowStyle: 'soft',
        caption: 'Fig 2. Normal sinus rhythm intervals (PR 0.12–0.20s, QRS < 0.12s)',
        ocrText: 'Normal Sinus Rhythm NSR P Wave QRS Complex ST Segment T Wave 2.5mm 0.08s 15mm 0.16s 5mm',
        wrapText: true,
        annotations: [],
      },
    ],
    contentText:
      'Conduction Pathway & Pacemaker Hierarchy SA Node AV Node Bundle of His Purkinje Fibers ECG Intervals Cardiac Output',
    contentJSON: {
      type: 'doc',
      content: [
        makeHeading(1, '1. Conduction Pathway & Pacemaker Hierarchy', 'h-conduction', false),
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Electrical impulses originate in the ' },
            { type: 'text', marks: [{ type: 'bold' }, { type: 'textStyle', color: '#2563EB' }], text: 'sinoatrial (SA) node' },
            { type: 'text', text: ' (intrinsic rate 60–100 bpm) located at the junction of the SVC and right atrium.' },
          ],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    { type: 'text', marks: [{ type: 'bold' }], text: 'AV Node (40–60 bpm): ' },
                    { type: 'text', text: 'Provides a physiological ~100 ms delay so ventricular filling completes before systole. Slowest conduction velocity (~0.05 m/s).' },
                  ],
                },
              ],
            },
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    { type: 'text', marks: [{ type: 'bold' }], text: 'Bundle of His & Purkinje Network (20–40 bpm): ' },
                    { type: 'text', text: 'Fastest conduction (~4 m/s) enabling synchronized apex-to-base ventricular contraction.' },
                  ],
                },
              ],
            },
          ],
        },
        {
          type: 'callout',
          attrs: { calloutType: 'clinical-pearl', title: 'Clinical Pearl — AV Nodal Blockade' },
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'In ' },
                { type: 'text', marks: [{ type: 'highlight', color: '#FEF08A' }], text: 'atrial fibrillation with RVR' },
                { type: 'text', text: ', AV nodal blockers (β-blockers, diltiazem, verapamil) prolong AV nodal refractoriness and reduce ventricular rate. Avoid in WPW pre-excitation!' },
              ],
            },
          ],
        },
        makeHeading(2, '2. Core Hemodynamic Equations', 'h-equations', false),
        {
          type: 'mathBlock',
          attrs: { latex: 'CO = HR \\times SV \\qquad MAP = CO \\times SVR = \\frac{1}{3}SBP + \\frac{2}{3}DBP' },
        },
        makeHeading(2, '3. ECG Interval Reference Table', 'h-ecg-table', false),
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                { type: 'tableHeader', content: [makeParagraph('Wave / Interval')] },
                { type: 'tableHeader', content: [makeParagraph('Normal Duration')] },
                { type: 'tableHeader', content: [makeParagraph('Physiological Event')] },
              ],
            },
            {
              type: 'tableRow',
              content: [
                { type: 'tableCell', content: [makeParagraph('P wave')] },
                { type: 'tableCell', content: [makeParagraph('< 120 ms (< 3 small boxes)')] },
                { type: 'tableCell', content: [makeParagraph('Atrial depolarization')] },
              ],
            },
            {
              type: 'tableRow',
              content: [
                { type: 'tableCell', content: [makeParagraph('PR interval')] },
                { type: 'tableCell', content: [makeParagraph('120–200 ms (3–5 boxes)')] },
                { type: 'tableCell', content: [makeParagraph('AV nodal conduction delay')] },
              ],
            },
            {
              type: 'tableRow',
              content: [
                { type: 'tableCell', content: [makeParagraph('QRS complex')] },
                { type: 'tableCell', content: [makeParagraph('< 120 ms (< 3 boxes)')] },
                { type: 'tableCell', content: [makeParagraph('Ventricular depolarization')] },
              ],
            },
          ],
        },
        makeHeading(2, '4. High-Yield Study Checklist', 'h-checklist', false),
        {
          type: 'taskList',
          content: [
            { type: 'taskItem', attrs: { checked: true }, content: [makeParagraph('Trace pacemaker rates: SA (60–100) > AV (40–60) > Purkinje (20–40)')] },
            { type: 'taskItem', attrs: { checked: false }, content: [makeParagraph('Compare Mobitz Type I (Wenckebach) vs Mobitz Type II PR progression')] },
            { type: 'taskItem', attrs: { checked: false }, content: [makeParagraph('Practice calculating QTc using Bazett formula')] },
          ],
        },
      ],
    },
  },
  {
    id: 'note-beta-blockers',
    title: 'Cardiovascular Pharmacology: Beta-Blockers',
    subtitle: 'Receptor selectivity, ISA, lipophilicity, and clinical indications',
    icon: '💊',
    folderId: 'fld-pharmacology',
    tags: ['Pharmacology', 'Cardiology', 'Exam-Tip'],
    isFavorite: true,
    isPinned: false,
    isArchived: false,
    isTrashed: false,
    trashedAt: null,
    fontFamily: "'Public Sans', system-ui, sans-serif",
    fontSize: 15,
    pageWidth: 'centered',
    customBg: null,
    spacing: DEFAULT_SPACING,
    order: 0,
    createdAt: now - 36 * hour,
    updatedAt: now - 3 * hour,
    lastOpenedAt: now - 3 * hour,
    versions: [],
    floatingImages: [],
    contentText: 'Beta-Blockers β1 selective Metoprolol Atenolol Propranolol Carvedilol Labetalol HFrEF',
    contentJSON: {
      type: 'doc',
      content: [
        makeHeading(1, 'Receptor Selectivity & Classification', 'bb-selectivity', false),
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Use ' },
            { type: 'text', marks: [{ type: 'bold' }, { type: 'textStyle', color: '#9333EA' }], text: 'ALT+T' },
            { type: 'text', text: ' for pharmacology purple or ' },
            { type: 'text', marks: [{ type: 'highlight', color: '#BBF7D0' }], text: 'ALT+2' },
            { type: 'text', text: ' to highlight high-yield drug mechanisms instantly while reviewing.' },
          ],
        },
        makeBulletList([
          'β1-Selective (Cardioselective, A–M): Atenolol, Bisoprolol, Esmolol, Metoprolol.',
          'Non-Selective (β1 + β2, N–Z): Propranolol, Nadolol, Timolol — caution in asthma/COPD.',
          'Mixed α1 + β Antagonists: Carvedilol, Labetalol (mortality benefit in HFrEF / hypertensive emergencies).',
        ]),
        {
          type: 'callout',
          attrs: { calloutType: 'exam-tip', title: 'Exam Tip — HFrEF Mortality Benefit' },
          content: [
            makeParagraph('Only three β-blockers have proven mortality reduction in HFrEF: Carvedilol, Metoprolol succinate, and Bisoprolol.'),
          ],
        },
      ],
    },
  },
  {
    id: 'note-cardiac-cycle',
    title: 'Cardiac Cycle & Wiggers Diagram Phases',
    subtitle: 'Pressure-volume relationships, heart sounds S1–S4, and valve events',
    icon: '📈',
    folderId: 'fld-cardiac-phys',
    tags: ['Physiology', 'Cardiology'],
    isFavorite: false,
    isPinned: false,
    isArchived: false,
    isTrashed: false,
    trashedAt: null,
    fontFamily: "'Public Sans', system-ui, sans-serif",
    fontSize: 15,
    pageWidth: 'centered',
    customBg: null,
    spacing: SPACING_QUICK_PRESETS[1].spacing,
    order: 0,
    createdAt: now - 24 * hour,
    updatedAt: now - 6 * hour,
    lastOpenedAt: now - 5 * hour,
    versions: [],
    floatingImages: [],
    contentText: 'Stages of the Cardiac Cycle Atrial systole Isovolumetric contraction Ventricular ejection Isovolumetric relaxation',
    contentJSON: {
      type: 'doc',
      content: [
        makeHeading(1, 'Stages of the Cardiac Cycle', 'cc-stages', false),
        {
          type: 'orderedList',
          content: [
            { type: 'listItem', content: [makeParagraph('Atrial systole — A wave on JVP; S4 if stiff ventricle (LVH).')] },
            { type: 'listItem', content: [makeParagraph('Isovolumetric ventricular contraction — Mitral & tricuspid valves close (S1).')] },
            { type: 'listItem', content: [makeParagraph('Ventricular ejection — Aortic & pulmonic valves open when LV pressure > aortic pressure.')] },
            { type: 'listItem', content: [makeParagraph('Isovolumetric relaxation — Aortic & pulmonic valves close (S2); dicrotic notch.')] },
            { type: 'listItem', content: [makeParagraph('Rapid & reduced ventricular filling — S3 during rapid filling in volume overload or dilated HF.')] },
          ],
        },
        makeHeading(2, 'Henderson-Hasselbalch Reference (Acid-Base)', 'hh-ref', false),
        {
          type: 'mathBlock',
          attrs: { latex: 'pH = 6.1 + \\log_{10}\\left(\\frac{[HCO_3^-]}{0.03 \\times PaCO_2}\\right)' },
        },
      ],
    },
  },
];

export const SEED_FLASHCARDS: Flashcard[] = [
  {
    id: 'fc-1',
    front: 'Which three β-blockers have proven mortality reduction in HFrEF?',
    back: 'Carvedilol, Metoprolol succinate (XL), and Bisoprolol.',
    tags: ['Pharmacology', 'Cardiology'],
    noteId: 'note-beta-blockers',
    noteTitle: 'Cardiovascular Pharmacology: Beta-Blockers',
    createdAt: now - 10 * hour,
    lastReviewedAt: null,
    repetitions: 0,
  },
  {
    id: 'fc-2',
    front: 'What is the normal PR interval duration and what physiological event does it represent?',
    back: '120–200 ms (3–5 small boxes); represents atrial depolarization plus AV nodal conduction delay.',
    tags: ['Cardiology', 'ECG'],
    noteId: 'note-cardiac-conduction',
    noteTitle: 'Cardiac Conduction System & ECG Correlation',
    createdAt: now - 8 * hour,
    lastReviewedAt: null,
    repetitions: 0,
  },
  {
    id: 'fc-3',
    front: 'Which heart sound occurs at the onset of isovolumetric ventricular contraction?',
    back: 'S1 — closure of the mitral and tricuspid (AV) valves.',
    tags: ['Physiology', 'Cardiology'],
    noteId: 'note-cardiac-cycle',
    noteTitle: 'Cardiac Cycle & Wiggers Diagram Phases',
    createdAt: now - 6 * hour,
    lastReviewedAt: null,
    repetitions: 0,
  },
];
