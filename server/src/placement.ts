// Calm, 8-question progressive French level test (A0 -> A1+/A2-).
import { compilePhrase } from './phonetics.js';

export type PlacementLevelCode = 'A0' | 'A0+' | 'A1' | 'A1+';

export interface PlacementQuestion {
  id: string;
  order: number;
  tier: PlacementLevelCode;
  skill: 'Sonidos y vocabulario' | 'Estructura básica' | 'Frases reales';
  prompt: string;
  frenchText?: string;
  ipa?: string;
  options: string[];
}

interface InternalQuestion extends PlacementQuestion {
  correctAnswer: string;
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

export interface PlacementResult {
  level: PlacementLevelCode;
  label: string;
  summary: string;
  score: number;
  total: number;
  recommendedTopic: string;
  recommendedTopicTitle: string;
  recommendedModule: string;
  breakdown: SkillBreakdown[];
  completedAt: string;
}

const RAW_QUESTIONS: Omit<InternalQuestion, 'ipa'>[] = [
  {
    id: 'pt-1',
    order: 1,
    tier: 'A0',
    skill: 'Sonidos y vocabulario',
    prompt: '¿Qué significa «Merci beaucoup»?',
    frenchText: 'Merci beaucoup',
    options: ['Muchas gracias', 'Hasta mañana', 'Buenos días', 'Por favor'],
    correctAnswer: 'Muchas gracias',
  },
  {
    id: 'pt-2',
    order: 2,
    tier: 'A0',
    skill: 'Sonidos y vocabulario',
    prompt: '¿Cómo se dice «agua» en francés?',
    options: ["de l'eau", 'le pain', 'la table', 'le matin'],
    correctAnswer: "de l'eau",
  },
  {
    id: 'pt-3',
    order: 3,
    tier: 'A0+',
    skill: 'Estructura básica',
    prompt: '«hôtel» empieza por «h» muda. ¿Cuál es la forma correcta para «el hotel»?',
    options: ["l'hôtel", 'le hôtel', 'la hôtel', 'les hôtel'],
    correctAnswer: "l'hôtel",
  },
  {
    id: 'pt-4',
    order: 4,
    tier: 'A0+',
    skill: 'Estructura básica',
    prompt: '¿Cómo se dice «Tengo hambre» en francés?',
    options: ["J'ai faim", 'Je suis faim', 'Je ai faim', 'Tu as faim'],
    correctAnswer: "J'ai faim",
  },
  {
    id: 'pt-5',
    order: 5,
    tier: 'A1',
    skill: 'Estructura básica',
    prompt: '¿Cuál es la negación correcta de «Je suis prêt» (Estoy listo)?',
    frenchText: 'Je suis prêt',
    options: ['Je ne suis pas prêt', 'Je suis ne pas prêt', 'Je non suis prêt', 'Ne je suis pas prêt'],
    correctAnswer: 'Je ne suis pas prêt',
  },
  {
    id: 'pt-6',
    order: 6,
    tier: 'A1',
    skill: 'Frases reales',
    prompt: 'Entras en una panadería en Francia. ¿Qué frase es más natural y cortés?',
    options: [
      "Bonjour, je voudrais un croissant, s'il vous plaît",
      'Je veux un croissant',
      'Salut, donne un croissant',
      'Croissant, merci',
    ],
    correctAnswer: "Bonjour, je voudrais un croissant, s'il vous plaît",
  },
  {
    id: 'pt-7',
    order: 7,
    tier: 'A1+',
    skill: 'Frases reales',
    prompt: '¿Cómo se dice «Voy a aprender francés» en futuro cercano?',
    options: [
      'Je vais apprendre le français',
      'Je vais à apprendre le français',
      'Je suis apprendre le français',
      'Je aller apprendre le français',
    ],
    correctAnswer: 'Je vais apprendre le français',
  },
  {
    id: 'pt-8',
    order: 8,
    tier: 'A1+',
    skill: 'Frases reales',
    prompt: '¿Qué significa «Je travaille à la maison parce que c\'est calme»?',
    frenchText: "Je travaille à la maison parce que c'est calme",
    options: [
      'Trabajo en casa porque es tranquilo',
      'Viajo a casa pero hace calor',
      'Estudio en la cafetería por la mañana',
      'No trabajo hoy porque estoy cansado',
    ],
    correctAnswer: 'Trabajo en casa porque es tranquilo',
  },
];

const QUESTIONS: InternalQuestion[] = RAW_QUESTIONS.map((q) => ({
  ...q,
  ipa: q.frenchText ? compilePhrase(q.frenchText).fullIpa : undefined,
}));

export function getPlacementQuestions(): PlacementQuestion[] {
  return QUESTIONS.map(({ correctAnswer: _omit, ...pub }) => ({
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
      byId.set(item.questionId, String(item.answer ?? '').trim());
    }
  }

  const skillMap = new Map<string, { correct: number; total: number }>();
  let score = 0;

  for (const q of QUESTIONS) {
    const bucket = skillMap.get(q.skill) ?? { correct: 0, total: 0 };
    bucket.total += 1;
    const given = byId.get(q.id) ?? '';
    if (given && given.toLowerCase() === q.correctAnswer.toLowerCase()) {
      score += 1;
      bucket.correct += 1;
    }
    skillMap.set(q.skill, bucket);
  }

  const breakdown: SkillBreakdown[] = Array.from(skillMap.entries()).map(([skill, v]) => ({
    skill,
    correct: v.correct,
    total: v.total,
  }));

  const meta = classifyScore(score);
  return {
    ...meta,
    score,
    total: QUESTIONS.length,
    breakdown,
    completedAt: now.toISOString(),
  };
}

function classifyScore(score: number): {
  level: PlacementLevelCode;
  label: string;
  summary: string;
  recommendedTopic: string;
  recommendedTopicTitle: string;
  recommendedModule: string;
} {
  if (score <= 2) {
    return {
      level: 'A0',
      label: 'Desde cero',
      summary: 'Punto de partida ideal: empieza con palabras cotidianas y sonidos claros en sesiones de 3 minutos.',
      recommendedTopic: 'casa',
      recommendedTopicTitle: 'En casa',
      recommendedModule: 'm0-phonetics',
    };
  }
  if (score <= 4) {
    return {
      level: 'A0+',
      label: 'Primeras bases',
      summary: 'Ya reconoces palabras clave. Refuerza frases prácticas y los dos verbos esenciales.',
      recommendedTopic: 'comida',
      recommendedTopicTitle: 'Comida y café',
      recommendedModule: 'm2-stdlib-verbs',
    };
  }
  if (score <= 6) {
    return {
      level: 'A1',
      label: 'Base funcional',
      summary: 'Tienes buena intuición en francés. Practica situaciones sociales, cortesía y repetición rápida.',
      recommendedTopic: 'francia',
      recommendedTopicTitle: 'Visitando Francia',
      recommendedModule: 'm4-er-functions',
    };
  }
  return {
    level: 'A1+',
    label: 'Buen dominio inicial',
    summary: 'Dominas las bases A1 con soltura. Consolida vocabulario con repaso FSRS y lecturas guiadas.',
    recommendedTopic: 'amigos',
    recommendedTopicTitle: 'Salir con amigos',
    recommendedModule: 'm6-connectors-future',
  };
}
