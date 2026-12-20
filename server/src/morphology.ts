// French verb conjugation (-er regular + core irregulars), article elision,
// negation wrapper (ne ... pas), and question builder (Est-ce que).
import { compilePhrase, compileWord } from './phonetics.js';

export interface ConjugationRow {
  pronoun: string;
  form: string;
  fullPhrase: string;
  negativePhrase: string;
  questionPhrase: string;
  ipa: string;
  soundsIdentical: boolean;
  suffix: string;
  ruleNote?: string;
}

export interface VerbAnalysis {
  infinitive: string;
  spanishMeaning: string;
  group: string;
  isRegular: boolean;
  stem: string;
  formula: string;
  oralInsight: string;
  rows: ConjugationRow[];
}

export interface ArticleResolution {
  noun: string;
  gender: string;
  plural: boolean;
  definite: string;
  indefinite: string;
  elided: boolean;
  ruleCode: string;
  explanation: string;
  ipa: string;
}

interface IrregularSpec {
  meaning: string;
  forms: [string, string, string, string, string, string];
  note: string;
}

const IRREGULAR_VERBS: Record<string, IrregularSpec> = {
  'être': {
    meaning: 'ser / estar',
    forms: ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'],
    note: 'Verbo esencial: reúne «ser» y «estar» del español en un solo verbo.',
  },
  avoir: {
    meaning: 'tener / haber',
    forms: ['ai', 'as', 'a', 'avons', 'avez', 'ont'],
    note: 'Verbo esencial: se usa para posesión, edad («j\'ai 30 ans») y sensaciones («j\'ai faim»).',
  },
  aller: {
    meaning: 'ir',
    forms: ['vais', 'vas', 'va', 'allons', 'allez', 'vont'],
    note: 'Único verbo en -er totalmente irregular. También forma el futuro cercano: aller + infinitivo.',
  },
  faire: {
    meaning: 'hacer',
    forms: ['fais', 'fais', 'fait', 'faisons', 'faites', 'font'],
    note: 'je, tu e il suenan igual (/fɛ/), y con vous se dice «faites».',
  },
  vouloir: {
    meaning: 'querer',
    forms: ['veux', 'veux', 'veut', 'voulons', 'voulez', 'veulent'],
    note: 'Para pedir en tiendas o cafés usa la forma cortés «je voudrais» (quisiera).',
  },
  pouvoir: {
    meaning: 'poder',
    forms: ['peux', 'peux', 'peut', 'pouvons', 'pouvez', 'peuvent'],
    note: 'Muy útil para cortesía: «Pouvez-vous répéter plus lentement ?»',
  },
  prendre: {
    meaning: 'tomar / coger',
    forms: ['prends', 'prends', 'prend', 'prenons', 'prenez', 'prennent'],
    note: 'Se usa para comida/bebida («je prends un café») y transporte («je prends le métro»).',
  },
  venir: {
    meaning: 'venir',
    forms: ['viens', 'viens', 'vient', 'venons', 'venez', 'viennent'],
    note: 'Raíz alternante vien- / ven-.',
  },
  savoir: {
    meaning: 'saber',
    forms: ['sais', 'sais', 'sait', 'savons', 'savez', 'savent'],
    note: 'Las tres formas del singular suenan igual: /sɛ/.',
  },
  comprendre: {
    meaning: 'entender / comprender',
    forms: ['comprends', 'comprends', 'comprend', 'comprenons', 'comprenez', 'comprennent'],
    note: 'Sigue exactamente el mismo patrón que «prendre».',
  },
};

const REGULAR_MEANINGS: Record<string, string> = {
  parler: 'hablar',
  manger: 'comer',
  travailler: 'trabajar',
  aimer: 'amar / gustar',
  habiter: 'vivir / habitar',
  'écouter': 'escuchar',
  regarder: 'mirar',
  'étudier': 'estudiar',
  chercher: 'buscar',
  commencer: 'empezar',
  penser: 'pensar',
  demander: 'pedir / preguntar',
  'répéter': 'repetir',
  utiliser: 'utilizar',
  marcher: 'caminar / funcionar',
};

const PRONOUNS = ['je', 'tu', 'il/elle', 'nous', 'vous', 'ils/elles'] as const;
const ER_SUFFIXES = ['e', 'es', 'e', 'ons', 'ez', 'ent'] as const;

export function listKnownVerbs(): string[] {
  return [
    'être', 'avoir', 'aller', 'faire', 'pouvoir', 'vouloir', 'prendre', 'comprendre',
    'parler', 'manger', 'travailler', 'aimer', 'habiter', 'écouter', 'commencer', 'étudier', 'répéter',
  ];
}

export function conjugatePresent(infinitive: string): VerbAnalysis {
  const verb = infinitive.toLowerCase().trim();
  if (!verb) {
    throw new Error('El verbo no puede estar vacío');
  }

  const irreg = IRREGULAR_VERBS[verb];
  if (irreg) {
    return buildIrregular(verb, irreg);
  }

  if (!verb.endsWith('er') || Array.from(verb).length < 3) {
    throw new Error(`«${verb}» no es un verbo regular en -er ni está en los irregulares esenciales`);
  }

  const stem = verb.slice(0, -2);
  const meaning = REGULAR_MEANINGS[verb] || 'verbo regular del grupo 1 (-er)';
  const rows: ConjugationRow[] = [];
  let bootIpa = '';

  for (let i = 0; i < 6; i++) {
    let formStem = stem;
    let ruleNote: string | undefined;
    const suffix = ER_SUFFIXES[i];

    if (i === 3 && verb.endsWith('ger')) {
      formStem = `${stem}e`;
      ruleNote = 'Se añade «e» antes de «-ons» para mantener el sonido suave /ʒ/ de la «g».';
    }
    if (i === 3 && verb.endsWith('cer')) {
      const chars = Array.from(stem);
      formStem = `${chars.slice(0, -1).join('')}ç`;
      ruleNote = 'La «c» cambia a «ç» antes de «-ons» para mantener el sonido /s/.';
    }

    const form = `${formStem}${suffix}`;
    const pron = PRONOUNS[i];
    const aff = combinePronounVerb(pron, form);
    const neg = negate(pron, form);
    const q = makeQuestion(aff);
    const formIpa = compileWord(form).ipa;
    if (i === 0) bootIpa = formIpa;

    const soundsBoot = (i === 0 || i === 1 || i === 2 || i === 5) && formIpa === bootIpa;
    if (i === 5 && !ruleNote) {
      ruleNote = '«-ent» no se pronuncia: suena igual que je, tu e il.';
    }

    rows.push({
      pronoun: pron,
      form,
      fullPhrase: aff,
      negativePhrase: neg,
      questionPhrase: q,
      ipa: compilePhrase(aff).fullIpa,
      soundsIdentical: soundsBoot,
      suffix: `-${suffix}`,
      ruleNote,
    });
  }

  return {
    infinitive: verb,
    spanishMeaning: meaning,
    group: 'Grupo 1 (Regular en -er)',
    isRegular: true,
    stem,
    formula: `Quita «-er» -> raíz «${stem}-» + terminaciones: -e, -es, -e, -ons, -ez, -ent`,
    oralInsight: `Patrón 4 de 6: je, tu, il/elle e ils/elles suenan exactamente igual (/${bootIpa}/). Solo cambian nous (-ons) y vous (-ez).`,
    rows,
  };
}

function buildIrregular(verb: string, spec: IrregularSpec): VerbAnalysis {
  const firstIpa = compileWord(spec.forms[0]).ipa;
  const rows: ConjugationRow[] = spec.forms.map((form, i) => {
    const pron = PRONOUNS[i];
    const aff = combinePronounVerb(pron, form);
    const formIpa = compileWord(form).ipa;
    return {
      pronoun: pron,
      form,
      fullPhrase: aff,
      negativePhrase: negate(pron, form),
      questionPhrase: makeQuestion(aff),
      ipa: compilePhrase(aff).fullIpa,
      soundsIdentical: i < 3 && formIpa === firstIpa,
      suffix: 'irregular',
    };
  });

  return {
    infinitive: verb,
    spanishMeaning: spec.meaning,
    group: 'Verbo esencial (irregular)',
    isRegular: false,
    stem: verb,
    formula: `Verbo de uso diario «${verb}» (formas propias en presente)`,
    oralInsight: spec.note,
    rows,
  };
}

export function combinePronounVerb(pronoun: string, verbForm: string): string {
  const subj = pronoun.split('/')[0];
  if (subj === 'je' && startsWithVowelOrH(verbForm)) {
    return `j'${verbForm}`;
  }
  return `${subj} ${verbForm}`;
}

export function negate(pronoun: string, verbForm: string): string {
  const subj = pronoun.split('/')[0];
  if (startsWithVowelOrH(verbForm)) {
    return `${subj} n'${verbForm} pas`;
  }
  return `${subj} ne ${verbForm} pas`;
}

export function makeQuestion(affirmative: string): string {
  const lower = affirmative.trim().toLowerCase();
  if (startsWithVowelOrH(lower)) {
    return `Est-ce qu'${lower} ?`;
  }
  return `Est-ce que ${lower} ?`;
}

export function resolveArticle(noun: string, gender: string, plural: boolean): ArticleResolution {
  const clean = noun.trim();
  const g = gender.toLowerCase().trim() === 'f' || gender.toLowerCase().trim() === 'feminine' ? 'f' : 'm';

  if (plural) {
    const definite = `les ${clean}`;
    return {
      noun: clean,
      gender: g,
      plural: true,
      definite,
      indefinite: `des ${clean}`,
      elided: false,
      ruleCode: 'ART_PLURAL',
      explanation: 'En plural sirve igual para masculino y femenino: siempre «les» y «des». Ante vocal o «h» suena enlace /z/.',
      ipa: compilePhrase(definite).fullIpa,
    };
  }

  const indefinite = g === 'f' ? `une ${clean}` : `un ${clean}`;
  if (startsWithVowelOrH(clean)) {
    const definite = `l'${clean}`;
    return {
      noun: clean,
      gender: g,
      plural: false,
      definite,
      indefinite,
      elided: true,
      ruleCode: 'ART_ELISION',
      explanation: `Como «${clean}» empieza por vocal o «h» muda, «le» y «la» se contraen siempre en «l'».`,
      ipa: compilePhrase(definite).fullIpa,
    };
  }

  const definite = g === 'f' ? `la ${clean}` : `le ${clean}`;
  return {
    noun: clean,
    gender: g,
    plural: false,
    definite,
    indefinite,
    elided: false,
    ruleCode: 'ART_STANDARD',
    explanation: g === 'f'
      ? 'Empieza por consonante y es femenino: usa «la» / «une».'
      : 'Empieza por consonante y es masculino: usa «le» / «un».',
    ipa: compilePhrase(definite).fullIpa,
  };
}

function startsWithVowelOrH(s: string): boolean {
  if (!s) return false;
  const first = Array.from(s.toLowerCase())[0];
  return 'aeiouyàâéèêëîïôùûœh'.includes(first);
}
