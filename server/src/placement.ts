// Calm, 12-question progressive French CEFR placement test (A0 -> A1 -> A2 -> B1 -> B2).
import { compilePhrase } from './phonetics.js';

export type PlacementLevelCode = 'A0' | 'A0+' | 'A1' | 'A1+' | 'A2' | 'B1' | 'B2';

export interface PlacementQuestion {
  id: string;
  order: number;
  tier: 'A1' | 'A2' | 'B1' | 'B2';
  skill: 'Vocabulario' | 'Gramática y estructura' | 'Expresión real y matices';
  prompt: string;
  frenchText?: string;
  ipa?: string;
  options: string[];
}

interface InternalQuestion extends PlacementQuestion {
  correctAnswer: string;
  explanation: string;
}

export interface PlacementSubmissionItem {
  questionId: string;
  answer: string; // empty string when user selects "No lo sé aún"
}

export interface SkillBreakdown {
  skill: string;
  correct: number;
  total: number;
}

export interface LevelBreakdown {
  level: 'A1' | 'A2' | 'B1' | 'B2';
  correct: number;
  total: number;
}

export interface PlacementQuestionReview {
  questionId: string;
  tier: 'A1' | 'A2' | 'B1' | 'B2';
  prompt: string;
  frenchText?: string;
  givenAnswer: string;
  correctAnswer: string;
  correct: boolean;
  explanation: string;
}

export interface PlacementResult {
  level: PlacementLevelCode;
  label: string;
  summary: string;
  score: number;
  total: number;
  recommendedTopic: string;
  recommendedTopicTitle: string;
  recommendedModule: string;
  recommendedModuleTitle?: string;
  breakdown: SkillBreakdown[];
  levelBreakdown?: LevelBreakdown[];
  review?: PlacementQuestionReview[];
  completedAt: string;
}

function normalizeAnswer(s: string): string {
  return s
    .normalize('NFC')
    .replace(/[\u2018\u2019\u2032`]/g, "'")
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// Versioned IDs (`v2-pt-*`) avoid collisions with cached legacy 8-question clients (`pt-1..pt-8`).
const RAW_QUESTIONS: Omit<InternalQuestion, 'ipa'>[] = [
  // ---- A1 (3 questions) ----
  {
    id: 'v2-pt-1',
    order: 1,
    tier: 'A1',
    skill: 'Vocabulario',
    prompt: '¿Qué significa «Merci beaucoup»?',
    frenchText: 'Merci beaucoup',
    options: ['Hasta mañana', 'Muchas gracias', 'Buenos días', 'Por favor'],
    correctAnswer: 'Muchas gracias',
    explanation: '«Beaucoup» significa «mucho» («eau» = /o/, «ou» = /u/, «p» final muda).',
  },
  {
    id: 'v2-pt-2',
    order: 2,
    tier: 'A1',
    skill: 'Gramática y estructura',
    prompt: '«hôtel» empieza por «h» muda. ¿Cuál es la forma correcta para «el hotel»?',
    options: ['le hôtel', 'la hôtel', "l'hôtel", 'les hôtel'],
    correctAnswer: "l'hôtel",
    explanation: "Delante de vocal o «h» muda, «le» y «la» siempre se contraen en «l'».",
  },
  {
    id: 'v2-pt-3',
    order: 3,
    tier: 'A1',
    skill: 'Expresión real y matices',
    prompt: '¿Cómo se dice «Tengo hambre» de forma correcta en francés?',
    options: ['Je suis faim', 'Je ai faim', 'Tu as faim', "J'ai faim"],
    correctAnswer: "J'ai faim",
    explanation: "En francés las sensaciones básicas usan «avoir» con contracción: «J'ai faim».",
  },

  // ---- A2 (3 questions) ----
  {
    id: 'v2-pt-4',
    order: 4,
    tier: 'A2',
    skill: 'Gramática y estructura',
    prompt: '¿Cuál es la negación correcta de «Je suis prêt» (Estoy listo)?',
    frenchText: 'Je suis prêt',
    options: ['Je suis ne pas prêt', 'Je ne suis pas prêt', 'Je non suis prêt', 'Ne je suis pas prêt'],
    correctAnswer: 'Je ne suis pas prêt',
    explanation: 'La negación rodea al verbo conjugado: «ne + verbo + pas».',
  },
  {
    id: 'v2-pt-5',
    order: 5,
    tier: 'A2',
    skill: 'Vocabulario',
    prompt: 'En «Hier, je suis allé à la gare», ¿qué indica el verbo «suis allé»?',
    frenchText: 'Hier, je suis allé à la gare',
    options: [
      'Futuro (mañana iré a la estación)',
      'Presente habitual (voy cada día)',
      'Pasado (ayer fui a la estación)',
      'Orden (ve a la estación)',
    ],
    correctAnswer: 'Pasado (ayer fui a la estación)',
    explanation: 'Los verbos de movimiento como «aller» forman el passé composé con «être».',
  },
  {
    id: 'v2-pt-6',
    order: 6,
    tier: 'A2',
    skill: 'Expresión real y matices',
    prompt: 'Entras en una panadería en Francia. ¿Qué frase es más natural y cortés?',
    options: [
      'Je veux un croissant',
      'Salut, donne un croissant',
      'Croissant, merci',
      "Bonjour, je voudrais un croissant, s'il vous plaît",
    ],
    correctAnswer: "Bonjour, je voudrais un croissant, s'il vous plaît",
    explanation: "El guion de cortesía combina «Bonjour», condicional «je voudrais» y «s'il vous plaît».",
  },

  // ---- B1 (3 questions) ----
  {
    id: 'v2-pt-7',
    order: 7,
    tier: 'B1',
    skill: 'Gramática y estructura',
    prompt: "¿Qué pronombre completa correctamente: «Tu veux du café ? — Oui, j'___ veux bien»?",
    options: ['y', 'en', 'le', 'lui'],
    correctAnswer: 'en',
    explanation: "«en» sustituye cantidades indeterminadas o complementos con «de» (du café → j'en veux).",
  },
  {
    id: 'v2-pt-8',
    order: 8,
    tier: 'B1',
    skill: 'Vocabulario',
    prompt: "En el tren o aeropuerto, ¿qué significa «J'ai raté ma correspondance»?",
    frenchText: "J'ai raté ma correspondance",
    options: [
      'He reservado un asiento junto a la ventana',
      'He olvidado imprimir mi pasaporte',
      'He perdido mi conexión / transbordo',
      'He llegado con media hora de adelanto',
    ],
    correctAnswer: 'He perdido mi conexión / transbordo',
    explanation: '«rater» significa perder/fallar algo (un tren, una ocasión) y «correspondance» es un transbordo.',
  },
  {
    id: 'v2-pt-9',
    order: 9,
    tier: 'B1',
    skill: 'Expresión real y matices',
    prompt: 'Elige la hipótesis correcta en francés: «Si tuviera tiempo, viajaría más».',
    options: [
      "Si j'aurais le temps, je voyagerais plus",
      "Si j'avais le temps, je voyage plus",
      "Si j'ai le temps, je voyagerais plus",
      "Si j'avais le temps, je voyagerais plus",
    ],
    correctAnswer: "Si j'avais le temps, je voyagerais plus",
    explanation: 'La regla de oro en francés es «si + imparfait → conditionnel présent».',
  },

  // ---- B2 (3 questions) ----
  {
    id: 'v2-pt-10',
    order: 10,
    tier: 'B2',
    skill: 'Gramática y estructura',
    prompt: '¿Qué forma verbal exige el conector concesivo «bien que»?',
    options: [
      "Bien qu'il est tard, nous continuons",
      "Bien qu'il soit tard, nous continuons",
      "Bien qu'il sera tard, nous continuons",
      "Bien qu'il était tard, nous continuons",
    ],
    correctAnswer: "Bien qu'il soit tard, nous continuons",
    explanation: '«bien que» (aunque) siempre rige subjuntivo en francés: «il soit».',
  },
  {
    id: 'v2-pt-11',
    order: 11,
    tier: 'B2',
    skill: 'Vocabulario',
    prompt: 'En un debate formal, ¿qué conector equivale mejor a «en cambio / por otro lado»?',
    options: ['quand même', 'pourtant', 'en revanche', "d'abord"],
    correctAnswer: 'en revanche',
    explanation: '«en revanche» marca un contraste equilibrado («en cambio»), muy usado en registro B2.',
  },
  {
    id: 'v2-pt-12',
    order: 12,
    tier: 'B2',
    skill: 'Expresión real y matices',
    prompt: '¿Qué significa la expresión idiomática «Ce conseil tombe à pic»?',
    frenchText: 'Ce conseil tombe à pic',
    options: [
      'Este consejo es difícil de entender',
      'Este consejo llega demasiado tarde',
      'Este consejo no tiene importancia',
      'Este consejo viene como anillo al dedo',
    ],
    correctAnswer: 'Este consejo viene como anillo al dedo',
    explanation: '«tomber à pic» expresa que algo ocurre en el momento justo y oportuno.',
  },
];

// Legacy v1 8-question bank kept purely so stale/cached client tabs still grade accurately during deploys.
const LEGACY_V1_QUESTIONS: InternalQuestion[] = [
  {
    id: 'pt-1', order: 1, tier: 'A1', skill: 'Vocabulario',
    prompt: '¿Qué significa «Merci beaucoup»?', frenchText: 'Merci beaucoup',
    options: ['Muchas gracias', 'Hasta mañana', 'Buenos días', 'Por favor'],
    correctAnswer: 'Muchas gracias',
    explanation: '«Beaucoup» significa «mucho».',
  },
  {
    id: 'pt-2', order: 2, tier: 'A1', skill: 'Vocabulario',
    prompt: '¿Cómo se dice «agua» en francés?',
    options: ["de l'eau", 'le pain', 'la table', 'le matin'],
    correctAnswer: "de l'eau",
    explanation: '«agua» se dice «eau» (/o/) o «de l\'eau».',
  },
  {
    id: 'pt-3', order: 3, tier: 'A1', skill: 'Gramática y estructura',
    prompt: '«hôtel» empieza por «h» muda. ¿Cuál es la forma correcta para «el hotel»?',
    options: ["l'hôtel", 'le hôtel', 'la hôtel', 'les hôtel'],
    correctAnswer: "l'hôtel",
    explanation: "Ante «h» muda se contrae en «l'».",
  },
  {
    id: 'pt-4', order: 4, tier: 'A1', skill: 'Gramática y estructura',
    prompt: '¿Cómo se dice «Tengo hambre» en francés?',
    options: ["J'ai faim", 'Je suis faim', 'Je ai faim', 'Tu as faim'],
    correctAnswer: "J'ai faim",
    explanation: "En francés se usa «avoir»: «J'ai faim».",
  },
  {
    id: 'pt-5', order: 5, tier: 'A2', skill: 'Gramática y estructura',
    prompt: '¿Cuál es la negación correcta de «Je suis prêt» (Estoy listo)?', frenchText: 'Je suis prêt',
    options: ['Je ne suis pas prêt', 'Je suis ne pas prêt', 'Je non suis prêt', 'Ne je suis pas prêt'],
    correctAnswer: 'Je ne suis pas prêt',
    explanation: '«ne» y «pas» rodean al verbo conjugado.',
  },
  {
    id: 'pt-6', order: 6, tier: 'A2', skill: 'Expresión real y matices',
    prompt: 'Entras en una panadería en Francia. ¿Qué frase es más natural y cortés?',
    options: ["Bonjour, je voudrais un croissant, s'il vous plaît", 'Je veux un croissant', 'Salut, donne un croissant', 'Croissant, merci'],
    correctAnswer: "Bonjour, je voudrais un croissant, s'il vous plaît",
    explanation: "Bonjour + je voudrais + s'il vous plaît.",
  },
  {
    id: 'pt-7', order: 7, tier: 'A2', skill: 'Expresión real y matices',
    prompt: '¿Cómo se dice «Voy a aprender francés» en futuro cercano?',
    options: ['Je vais apprendre le français', 'Je vais à apprendre le français', 'Je suis apprendre le français', 'Je aller apprendre le français'],
    correctAnswer: 'Je vais apprendre le français',
    explanation: 'El futuro cercano «aller + infinitivo» nunca lleva «à».',
  },
  {
    id: 'pt-8', order: 8, tier: 'A2', skill: 'Expresión real y matices',
    prompt: "¿Qué significa «Je travaille à la maison parce que c'est calme»?",
    frenchText: "Je travaille à la maison parce que c'est calme",
    options: ['Trabajo en casa porque es tranquilo', 'Viajo a casa pero hace calor', 'Estudio en la cafetería por la mañana', 'No trabajo hoy porque estoy cansado'],
    correctAnswer: 'Trabajo en casa porque es tranquilo',
    explanation: '«parce que» introduce la causa («porque»).',
  },
];

const QUESTIONS: InternalQuestion[] = RAW_QUESTIONS.map((q) => ({
  ...q,
  ipa: q.frenchText ? compilePhrase(q.frenchText).fullIpa : undefined,
}));

export function getPlacementQuestions(): PlacementQuestion[] {
  return QUESTIONS.map(({ correctAnswer: _omit, explanation: _exp, ...pub }) => ({
    ...pub,
    options: [...pub.options],
  }));
}

export function evaluatePlacement(
  answers: PlacementSubmissionItem[],
  now: Date = new Date()
): PlacementResult {
  const byId = new Map<string, string>();
  for (const item of answers) {
    if (item && typeof item.questionId === 'string') {
      byId.set(item.questionId.trim(), String(item.answer ?? '').trim());
    }
  }

  const isLegacySubmission =
    !Array.from(byId.keys()).some((id) => id.startsWith('v2-pt-')) &&
    Array.from(byId.keys()).some((id) => /^pt-\d+$/.test(id));

  const bank = isLegacySubmission ? LEGACY_V1_QUESTIONS : QUESTIONS;

  const skillMap = new Map<string, { correct: number; total: number }>();
  const levelOrder: Array<'A1' | 'A2' | 'B1' | 'B2'> = ['A1', 'A2', 'B1', 'B2'];
  const levelMap = new Map<'A1' | 'A2' | 'B1' | 'B2', { correct: number; total: number }>();
  for (const lv of levelOrder) {
    levelMap.set(lv, { correct: 0, total: 0 });
  }

  const review: PlacementQuestionReview[] = [];
  let score = 0;

  for (const q of bank) {
    const bucket = skillMap.get(q.skill) ?? { correct: 0, total: 0 };
    bucket.total += 1;
    const lvBucket = levelMap.get(q.tier)!;
    lvBucket.total += 1;

    const given = byId.get(q.id) ?? '';
    const isCorrect = Boolean(given && normalizeAnswer(given) === normalizeAnswer(q.correctAnswer));
    if (isCorrect) {
      score += 1;
      bucket.correct += 1;
      lvBucket.correct += 1;
    }

    skillMap.set(q.skill, bucket);
    review.push({
      questionId: q.id,
      tier: q.tier,
      prompt: q.prompt,
      frenchText: q.frenchText,
      givenAnswer: given,
      correctAnswer: q.correctAnswer,
      correct: isCorrect,
      explanation: q.explanation,
    });
  }

  const breakdown: SkillBreakdown[] = Array.from(skillMap.entries()).map(([skill, v]) => ({
    skill,
    correct: v.correct,
    total: v.total,
  }));

  const levelBreakdown: LevelBreakdown[] = isLegacySubmission
    ? (['A1', 'A2'] as const).map((level) => ({
        level,
        correct: levelMap.get(level)!.correct,
        total: levelMap.get(level)!.total,
      }))
    : levelOrder.map((level) => ({
        level,
        correct: levelMap.get(level)!.correct,
        total: levelMap.get(level)!.total,
      }));

  const meta = isLegacySubmission ? classifyLegacyScore(score) : classifyScore(score);
  return {
    ...meta,
    score,
    total: bank.length,
    breakdown,
    levelBreakdown,
    review,
    completedAt: now.toISOString(),
  };
}

function classifyLegacyScore(score: number): {
  level: PlacementLevelCode;
  label: string;
  summary: string;
  recommendedTopic: string;
  recommendedTopicTitle: string;
  recommendedModule: string;
  recommendedModuleTitle: string;
} {
  if (score <= 2) {
    return {
      level: 'A0',
      label: 'Desde cero',
      summary: 'Punto de partida ideal: empieza con palabras cotidianas y sonidos claros.',
      recommendedTopic: 'casa',
      recommendedTopicTitle: 'En casa',
      recommendedModule: 'm0-phonetics',
      recommendedModuleTitle: 'M0 · Cómo leer y pronunciar francés',
    };
  }
  if (score <= 4) {
    return {
      level: 'A0+',
      label: 'Primeras bases',
      summary: 'Ya reconoces palabras clave. Refuerza frases prácticas y verbos esenciales.',
      recommendedTopic: 'comida',
      recommendedTopicTitle: 'Comida y café',
      recommendedModule: 'm2-stdlib-verbs',
      recommendedModuleTitle: 'M2 · Verbos esenciales: être y avoir',
    };
  }
  if (score <= 6) {
    return {
      level: 'A1',
      label: 'Base funcional',
      summary: 'Tienes buena intuición en francés. Practica situaciones sociales y cortesía.',
      recommendedTopic: 'francia',
      recommendedTopicTitle: 'Visitando Francia',
      recommendedModule: 'm4-er-functions',
      recommendedModuleTitle: 'M4 · Verbos regulares en -er',
    };
  }
  return {
    level: 'A2',
    label: 'Buen dominio inicial',
    summary: 'Dominas las bases A1 con soltura. Recarga la página para probar el nuevo examen hasta B2.',
    recommendedTopic: 'compras',
    recommendedTopicTitle: 'De compras y ropa',
    recommendedModule: 'm7-a2-past',
    recommendedModuleTitle: 'M7 · El pasado cotidiano (passé composé)',
  };
}

function classifyScore(score: number): {
  level: PlacementLevelCode;
  label: string;
  summary: string;
  recommendedTopic: string;
  recommendedTopicTitle: string;
  recommendedModule: string;
  recommendedModuleTitle: string;
} {
  if (score <= 2) {
    return {
      level: 'A0',
      label: 'Desde cero',
      summary:
        'Punto de partida ideal: empieza con vocabulario cotidiano y sonidos claros sin prisa.',
      recommendedTopic: 'casa',
      recommendedTopicTitle: 'En casa',
      recommendedModule: 'm0-phonetics',
      recommendedModuleTitle: 'M0 · Cómo leer y pronunciar francés',
    };
  }
  if (score <= 4) {
    return {
      level: 'A1',
      label: 'Base inicial',
      summary:
        'Ya reconoces lo esencial. Afianza artículos, frases cotidianas y pedidos en situaciones reales.',
      recommendedTopic: 'comida',
      recommendedTopicTitle: 'Comida y café',
      recommendedModule: 'm2-stdlib-verbs',
      recommendedModuleTitle: 'M2 · Verbos esenciales: être y avoir',
    };
  }
  if (score <= 7) {
    return {
      level: 'A2',
      label: 'Autonomía cotidiana',
      summary:
        'Te manejas en lo básico. Es buen momento para practicar pasado (passé composé), salud, compras y trabajo.',
      recommendedTopic: 'compras',
      recommendedTopicTitle: 'De compras y ropa',
      recommendedModule: 'm7-a2-past',
      recommendedModuleTitle: 'M7 · El pasado cotidiano (passé composé)',
    };
  }
  if (score <= 9) {
    return {
      level: 'B1',
      label: 'Nivel intermedio',
      summary:
        'Comprendes situaciones habituales e imprevistos. Refuerza pronombres, hipótesis y fluidez en conversación.',
      recommendedTopic: 'viajes_b1',
      recommendedTopicTitle: 'Viajes e imprevistos',
      recommendedModule: 'm9-b1-pronouns',
      recommendedModuleTitle: 'M9 · Pronombres en, y, COD y COI',
    };
  }
  return {
    level: 'B2',
    label: 'Nivel intermedio alto',
    summary:
      'Tienes una base muy sólida. Practica matices, subjuntivo, argumentación y expresiones idiomáticas.',
    recommendedTopic: 'debate',
    recommendedTopicTitle: 'Opiniones y debate',
    recommendedModule: 'm11-b2-subjunctive',
    recommendedModuleTitle: 'M11 · Subjuntivo y conectores argumentativos',
  };
}
