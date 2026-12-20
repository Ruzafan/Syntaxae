// 5 motivating French vocabulary topics (50 cards) and 5-step active-repetition sessions.
import { compilePhrase } from './phonetics.js';
import { checkSyntax } from './syntax.js';

export type StepType = 'listen_pick' | 'es_to_fr' | 'build_phrase';

export interface WordCard {
  id: string;
  topicId: string;
  fr: string;
  es: string;
  tip: string;
  phraseFr: string;
  phraseEs: string;
  blocks: string[];
  ipa: string;
  phraseIpa: string;
}

export interface Topic {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  words: WordCard[];
}

export interface PracticeStep {
  stepIndex: number;
  type: StepType;
  wordId: string;
  prompt: string;
  french: string;
  spanish: string;
  tip: string;
  ipa: string;
  options?: string[];
  blocks?: string[];
  expected: string;
}

export interface PracticeSession {
  sessionId: string;
  topicId: string;
  topicTitle: string;
  totalSteps: number;
  steps: PracticeStep[];
}

interface RawWord {
  id: string;
  fr: string;
  es: string;
  tip: string;
  phraseFr: string;
  phraseEs: string;
  blocks: string[];
}

interface RawTopic {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  words: RawWord[];
}

const RAW_TOPICS: RawTopic[] = [
  {
    id: 'casa',
    title: 'En casa',
    subtitle: 'Objetos y rutinas del día a día',
    icon: 'home',
    words: [
      { id: 'casa-01', fr: 'la maison', es: 'la casa', tip: '«ai» = e, «s» suave', phraseFr: 'La maison est calme', phraseEs: 'La casa está tranquila', blocks: ['La', 'maison', 'est', 'calme'] },
      { id: 'casa-02', fr: 'la cuisine', es: 'la cocina', tip: '«ui» rápido, «e» muda', phraseFr: 'Dans la cuisine', phraseEs: 'En la cocina', blocks: ['Dans', 'la', 'cuisine'] },
      { id: 'casa-03', fr: 'la chambre', es: 'la habitación', tip: '«ch» = sh, «am» nasal', phraseFr: 'Ma petite chambre', phraseEs: 'Mi habitación pequeña', blocks: ['Ma', 'petite', 'chambre'] },
      { id: 'casa-04', fr: 'la table', es: 'la mesa', tip: '«e» final no suena', phraseFr: 'Sur la table', phraseEs: 'Sobre la mesa', blocks: ['Sur', 'la', 'table'] },
      { id: 'casa-05', fr: 'le lit', es: 'la cama', tip: '«t» final muda', phraseFr: 'Un grand lit', phraseEs: 'Una cama grande', blocks: ['Un', 'grand', 'lit'] },
      { id: 'casa-06', fr: 'la clé', es: 'la llave', tip: '«é» cerrada y clara', phraseFr: "J'ai la clé", phraseEs: 'Tengo la llave', blocks: ["J'ai", 'la', 'clé'] },
      { id: 'casa-07', fr: 'la porte', es: 'la puerta', tip: '«r» suave, «e» muda', phraseFr: 'Ouvre la porte', phraseEs: 'Abre la puerta', blocks: ['Ouvre', 'la', 'porte'] },
      { id: 'casa-08', fr: 'la fenêtre', es: 'la ventana', tip: '«ê» abierta, «e» muda', phraseFr: 'Ferme la fenêtre', phraseEs: 'Cierra la ventana', blocks: ['Ferme', 'la', 'fenêtre'] },
      { id: 'casa-09', fr: 'le matin', es: 'la mañana', tip: '«in» vocal nasal', phraseFr: "C'est le matin", phraseEs: 'Es por la mañana', blocks: ["C'est", 'le', 'matin'] },
      { id: 'casa-10', fr: 'je suis chez moi', es: 'estoy en casa', tip: '«ez» = e, «oi» = ua', phraseFr: 'Je suis chez moi', phraseEs: 'Estoy en casa', blocks: ['Je', 'suis', 'chez', 'moi'] },
    ],
  },
  {
    id: 'amigos',
    title: 'Salir con amigos',
    subtitle: 'Quedar, charlar y hacer planes',
    icon: 'users',
    words: [
      { id: 'amigos-01', fr: 'salut', es: 'hola (informal)', tip: '«t» final muda', phraseFr: 'Salut, ça va ?', phraseEs: 'Hola, ¿qué tal?', blocks: ['Salut,', 'ça', 'va ?'] },
      { id: 'amigos-02', fr: 'ça va ?', es: '¿qué tal?', tip: '«ç» suena /s/', phraseFr: 'Oui, ça va bien', phraseEs: 'Sí, todo bien', blocks: ['Oui,', 'ça', 'va', 'bien'] },
      { id: 'amigos-03', fr: 'on sort ?', es: '¿salimos?', tip: '«on» nasal, «t» muda', phraseFr: 'On sort ce soir ?', phraseEs: '¿Salimos esta noche?', blocks: ['On', 'sort', 'ce', 'soir ?'] },
      { id: 'amigos-04', fr: 'ce soir', es: 'esta noche', tip: '«oi» = ua, «r» suena', phraseFr: 'À ce soir', phraseEs: 'Hasta esta noche', blocks: ['À', 'ce', 'soir'] },
      { id: 'amigos-05', fr: 'un ami', es: 'un amigo', tip: '«un» se enlaza con «ami»', phraseFr: "C'est un bon ami", phraseEs: 'Es un buen amigo', blocks: ["C'est", 'un', 'bon', 'ami'] },
      { id: 'amigos-06', fr: 'à demain', es: 'hasta mañana', tip: '«ain» vocal nasal', phraseFr: 'Salut, à demain', phraseEs: 'Chao, hasta mañana', blocks: ['Salut,', 'à', 'demain'] },
      { id: 'amigos-07', fr: "c'est génial", es: 'es genial', tip: '«g» suave, «l» suena', phraseFr: "Oui, c'est génial", phraseEs: 'Sí, es genial', blocks: ['Oui,', "c'est", 'génial'] },
      { id: 'amigos-08', fr: "d'accord", es: 'de acuerdo / vale', tip: '«d» final muda', phraseFr: "D'accord, on y va", phraseEs: 'Vale, vamos', blocks: ["D'accord,", 'on', 'y', 'va'] },
      { id: 'amigos-09', fr: 'avec plaisir', es: 'con mucho gusto', tip: '«c» suena, «ai» = e', phraseFr: 'Oui, avec plaisir', phraseEs: 'Sí, con mucho gusto', blocks: ['Oui,', 'avec', 'plaisir'] },
      { id: 'amigos-10', fr: 'à bientôt', es: 'hasta pronto', tip: '«t» final muda', phraseFr: 'Merci, à bientôt', phraseEs: 'Gracias, hasta pronto', blocks: ['Merci,', 'à', 'bientôt'] },
    ],
  },
  {
    id: 'francia',
    title: 'Visitando Francia',
    subtitle: 'Moverte, preguntar y viajar tranquilo',
    icon: 'map',
    words: [
      { id: 'francia-01', fr: 'bonjour', es: 'buenos días', tip: '«on» nasal, «ou» = u', phraseFr: 'Bonjour, excusez-moi', phraseEs: 'Buenos días, disculpe', blocks: ['Bonjour,', 'excusez-moi'] },
      { id: 'francia-02', fr: 'la gare', es: 'la estación de tren', tip: '«r» suave, «e» muda', phraseFr: 'Où est la gare ?', phraseEs: '¿Dónde está la estación?', blocks: ['Où', 'est', 'la', 'gare ?'] },
      { id: 'francia-03', fr: 'le métro', es: 'el metro', tip: '«é» cerrada', phraseFr: 'Je prends le métro', phraseEs: 'Tomo el metro', blocks: ['Je', 'prends', 'le', 'métro'] },
      { id: 'francia-04', fr: 'un billet', es: 'un billete', tip: '«ll» = y, «t» muda', phraseFr: 'Je voudrais un billet', phraseEs: 'Quisiera un billete', blocks: ['Je', 'voudrais', 'un', 'billet'] },
      { id: 'francia-05', fr: "l'hôtel", es: 'el hotel', tip: "«h» muda, usa «l'»", phraseFr: "Où est l'hôtel ?", phraseEs: '¿Dónde está el hotel?', blocks: ['Où', 'est', "l'hôtel ?"] },
      { id: 'francia-06', fr: 'à gauche', es: 'a la izquierda', tip: '«au» = o, «ch» = sh', phraseFr: "C'est à gauche", phraseEs: 'Está a la izquierda', blocks: ["C'est", 'à', 'gauche'] },
      { id: 'francia-07', fr: 'à droite', es: 'a la derecha', tip: '«oi» = ua, «e» muda', phraseFr: "C'est à droite", phraseEs: 'Está a la derecha', blocks: ["C'est", 'à', 'droite'] },
      { id: 'francia-08', fr: 'tout droit', es: 'todo recto', tip: '«ou» = u, «t» mudas', phraseFr: 'Allez tout droit', phraseEs: 'Siga todo recto', blocks: ['Allez', 'tout', 'droit'] },
      { id: 'francia-09', fr: "c'est combien ?", es: '¿cuánto cuesta?', tip: '«om» y «ien» nasales', phraseFr: "Bonjour, c'est combien ?", phraseEs: 'Buenos días, ¿cuánto es?', blocks: ['Bonjour,', "c'est", 'combien ?'] },
      { id: 'francia-10', fr: "s'il vous plaît", es: 'por favor', tip: '«s» y «t» mudas', phraseFr: "Un plan, s'il vous plaît", phraseEs: 'Un mapa, por favor', blocks: ['Un plan,', "s'il", 'vous', 'plaît'] },
    ],
  },
  {
    id: 'comida',
    title: 'Comida y café',
    subtitle: 'Pedir en cafés, panaderías y restaurantes',
    icon: 'coffee',
    words: [
      { id: 'comida-01', fr: 'un café', es: 'un café', tip: '«é» cerrada', phraseFr: 'Je voudrais un café', phraseEs: 'Quisiera un café', blocks: ['Je', 'voudrais', 'un', 'café'] },
      { id: 'comida-02', fr: "de l'eau", es: 'agua', tip: '«eau» suena /o/', phraseFr: "Je bois de l'eau", phraseEs: 'Bebo agua', blocks: ['Je', 'bois', 'de', "l'eau"] },
      { id: 'comida-03', fr: 'un croissant', es: 'un cruasán', tip: '«oi» = ua, «t» muda', phraseFr: 'Un croissant chaud', phraseEs: 'Un cruasán caliente', blocks: ['Un', 'croissant', 'chaud'] },
      { id: 'comida-04', fr: 'le pain', es: 'el pan', tip: '«ain» vocal nasal', phraseFr: "J'aime le pain", phraseEs: 'Me gusta el pan', blocks: ["J'aime", 'le', 'pain'] },
      { id: 'comida-05', fr: 'le fromage', es: 'el queso', tip: '«g» suave ante «e»', phraseFr: "J'aime le fromage", phraseEs: 'Me gusta el queso', blocks: ["J'aime", 'le', 'fromage'] },
      { id: 'comida-06', fr: 'un thé', es: 'un té', tip: '«th» suena /t/', phraseFr: 'Un café ou un thé ?', phraseEs: '¿Un café o un té?', blocks: ['Un café', 'ou', 'un thé ?'] },
      { id: 'comida-07', fr: "c'est délicieux", es: 'está delicioso', tip: '«x» final muda', phraseFr: "Mmm, c'est délicieux", phraseEs: 'Mmm, está delicioso', blocks: ['Mmm,', "c'est", 'délicieux'] },
      { id: 'comida-08', fr: "j'ai faim", es: 'tengo hambre', tip: '«aim» nasal', phraseFr: "J'ai très faim", phraseEs: 'Tengo mucha hambre', blocks: ["J'ai", 'très', 'faim'] },
      { id: 'comida-09', fr: "l'addition", es: 'la cuenta', tip: '«tion» = /sjɔ̃/', phraseFr: "L'addition, s'il vous plaît", phraseEs: 'La cuenta, por favor', blocks: ["L'addition,", "s'il", 'vous', 'plaît'] },
      { id: 'comida-10', fr: 'merci beaucoup', es: 'muchas gracias', tip: '«eau» = o, «p» muda', phraseFr: 'Merci beaucoup, au revoir', phraseEs: 'Muchas gracias, adiós', blocks: ['Merci', 'beaucoup,', 'au revoir'] },
    ],
  },
  {
    id: 'tiempo_libre',
    title: 'Tiempo libre',
    subtitle: 'Aficiones, paseos y calma',
    icon: 'music',
    words: [
      { id: 'libre-01', fr: 'la musique', es: 'la música', tip: '«u» francesa, «qu» = k', phraseFr: "J'écoute la musique", phraseEs: 'Escucho música', blocks: ["J'écoute", 'la', 'musique'] },
      { id: 'libre-02', fr: 'un livre', es: 'un libro', tip: '«v» vibrante, «e» muda', phraseFr: 'Je lis un livre', phraseEs: 'Leo un libro', blocks: ['Je', 'lis', 'un', 'livre'] },
      { id: 'libre-03', fr: 'un film', es: 'una película', tip: '«l» y «m» suenan', phraseFr: 'On regarde un film', phraseEs: 'Vemos una película', blocks: ['On', 'regarde', 'un', 'film'] },
      { id: 'libre-04', fr: 'le parc', es: 'el parque', tip: '«c» final suena', phraseFr: 'Je marche au parc', phraseEs: 'Camino en el parque', blocks: ['Je', 'marche', 'au', 'parc'] },
      { id: 'libre-05', fr: 'le week-end', es: 'el fin de semana', tip: 'préstamo muy común', phraseFr: 'Bon week-end !', phraseEs: '¡Buen fin de semana!', blocks: ['Bon', 'week-end !'] },
      { id: 'libre-06', fr: "j'aime", es: 'me gusta', tip: '«ai» = e abierta', phraseFr: "J'aime ce film", phraseEs: 'Me gusta esta película', blocks: ["J'aime", 'ce', 'film'] },
      { id: 'libre-07', fr: 'se reposer', es: 'descansar', tip: '«-er» suena /e/', phraseFr: 'Je vais me reposer', phraseEs: 'Voy a descansar', blocks: ['Je', 'vais', 'me', 'reposer'] },
      { id: 'libre-08', fr: 'le sport', es: 'el deporte', tip: '«t» final muda', phraseFr: 'Je fais du sport', phraseEs: 'Hago deporte', blocks: ['Je', 'fais', 'du', 'sport'] },
      { id: 'libre-09', fr: 'une promenade', es: 'un paseo', tip: '«e» final muda', phraseFr: 'Une petite promenade', phraseEs: 'Un paseo corto', blocks: ['Une', 'petite', 'promenade'] },
      { id: 'libre-10', fr: "c'est calme", es: 'es tranquilo', tip: '«l» suena, «e» muda', phraseFr: "Ici, c'est calme", phraseEs: 'Aquí es tranquilo', blocks: ['Ici,', "c'est", 'calme'] },
    ],
  },
];

export class VocabCatalog {
  readonly topics: Topic[];
  private readonly byTopic = new Map<string, Topic>();
  private readonly byWordId = new Map<string, WordCard>();

  constructor() {
    this.topics = RAW_TOPICS.map((rt) => {
      const words: WordCard[] = rt.words.map((rw) => ({
        ...rw,
        topicId: rt.id,
        ipa: compilePhrase(rw.fr).fullIpa,
        phraseIpa: compilePhrase(rw.phraseFr).fullIpa,
      }));
      return { id: rt.id, title: rt.title, subtitle: rt.subtitle, icon: rt.icon, words };
    });

    for (const t of this.topics) {
      this.byTopic.set(t.id, t);
      for (const w of t.words) {
        this.byWordId.set(w.id, w);
      }
    }
  }

  defaultTopicId(): string {
    return this.topics[0]?.id ?? 'casa';
  }

  getTopic(id: string): Topic | undefined {
    return this.byTopic.get(id);
  }

  getWord(id: string): WordCard | undefined {
    return this.byWordId.get(id);
  }

  buildSession(topicId: string, priorityWordIds: string[], seed: number): PracticeSession {
    const topic = this.byTopic.get(topicId);
    if (!topic) throw new Error(`Tema no encontrado: ${topicId}`);
    if (topic.words.length < 4) throw new Error(`El tema ${topicId} no tiene suficientes palabras`);

    const rng = mulberry32(seed);
    const chosen: WordCard[] = [];
    const seen = new Set<string>();

    for (const id of priorityWordIds) {
      if (chosen.length === 3) break;
      const w = this.byWordId.get(id);
      if (w && w.topicId === topic.id && !seen.has(w.id)) {
        chosen.push(w);
        seen.add(w.id);
      }
    }
    for (const w of topic.words) {
      if (chosen.length === 3) break;
      if (!seen.has(w.id)) {
        chosen.push(w);
        seen.add(w.id);
      }
    }

    const [wordA, wordB, wordC] = chosen;
    const steps: PracticeStep[] = [
      {
        stepIndex: 1,
        type: 'listen_pick',
        wordId: wordA.id,
        prompt: `¿Qué significa «${wordA.fr}»?`,
        french: wordA.fr,
        spanish: wordA.es,
        tip: wordA.tip,
        ipa: wordA.ipa,
        options: pickOptions(topic.words, wordA.id, true, rng),
        expected: wordA.es,
      },
      {
        stepIndex: 2,
        type: 'listen_pick',
        wordId: wordB.id,
        prompt: `¿Qué significa «${wordB.fr}»?`,
        french: wordB.fr,
        spanish: wordB.es,
        tip: wordB.tip,
        ipa: wordB.ipa,
        options: pickOptions(topic.words, wordB.id, true, rng),
        expected: wordB.es,
      },
      {
        stepIndex: 3,
        type: 'es_to_fr',
        wordId: wordA.id,
        prompt: `¿Cómo se dice «${wordA.es}»?`,
        french: wordA.fr,
        spanish: wordA.es,
        tip: wordA.tip,
        ipa: wordA.ipa,
        options: pickOptions(topic.words, wordA.id, false, rng),
        expected: wordA.fr,
      },
      {
        stepIndex: 4,
        type: 'es_to_fr',
        wordId: wordC.id,
        prompt: `¿Cómo se dice «${wordC.es}»?`,
        french: wordC.fr,
        spanish: wordC.es,
        tip: wordC.tip,
        ipa: wordC.ipa,
        options: pickOptions(topic.words, wordC.id, false, rng),
        expected: wordC.fr,
      },
      {
        stepIndex: 5,
        type: 'build_phrase',
        wordId: wordB.id,
        prompt: `Ordena: «${wordB.phraseEs}»`,
        french: wordB.phraseFr,
        spanish: wordB.phraseEs,
        tip: wordB.tip,
        ipa: wordB.phraseIpa,
        blocks: shuffleBlocks(wordB.blocks, rng),
        expected: wordB.phraseFr,
      },
    ];

    return {
      sessionId: `sess-${topic.id}-${seed}`,
      topicId: topic.id,
      topicTitle: topic.title,
      totalSteps: steps.length,
      steps,
    };
  }
}

export function validatePracticeAnswer(
  word: WordCard,
  stepType: StepType,
  userAnswer: string
): { correct: boolean; expected: string; ipa: string } {
  const trimmed = userAnswer.trim();
  if (stepType === 'listen_pick') {
    return {
      correct: trimmed.toLowerCase() === word.es.trim().toLowerCase(),
      expected: word.es,
      ipa: word.ipa,
    };
  }
  if (stepType === 'build_phrase') {
    if (!trimmed) return { correct: false, expected: word.phraseFr, ipa: word.phraseIpa };
    const diag = checkSyntax(trimmed, [word.phraseFr]);
    return { correct: diag.passed, expected: word.phraseFr, ipa: word.phraseIpa };
  }
  if (!trimmed) return { correct: false, expected: word.fr, ipa: word.ipa };
  const diag = checkSyntax(trimmed, [word.fr]);
  return { correct: diag.passed, expected: word.fr, ipa: word.ipa };
}

function mulberry32(a: number): () => number {
  let t = a >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickOptions(pool: WordCard[], targetId: string, spanish: boolean, rng: () => number): string[] {
  let targetVal = '';
  const distractors: string[] = [];
  for (const w of pool) {
    const val = spanish ? w.es : w.fr;
    if (w.id === targetId) targetVal = val;
    else distractors.push(val);
  }
  shuffleInPlace(distractors, rng);

  const opts = [targetVal];
  for (const d of distractors) {
    if (opts.length === 4) break;
    if (!opts.some((o) => o.toLowerCase() === d.toLowerCase())) {
      opts.push(d);
    }
  }
  return shuffleInPlace(opts, rng);
}

function shuffleBlocks(blocks: string[], rng: () => number): string[] {
  const cp = [...blocks];
  if (cp.length < 2) return cp;
  for (let attempt = 0; attempt < 5; attempt++) {
    shuffleInPlace(cp, rng);
    if (cp.some((v, idx) => v !== blocks[idx])) return cp;
  }
  [cp[0], cp[cp.length - 1]] = [cp[cp.length - 1], cp[0]];
  return cp;
}
