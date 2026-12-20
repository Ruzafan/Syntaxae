// Structured A0->A1 French curriculum (7 modules) and 4 graded readings.
import type { FSRSCard } from './fsrs.js';
import { compilePhrase, type PhraseAnalysis } from './phonetics.js';

export interface RuleRow {
  input: string;
  output: string;
  example: string;
  note: string;
}

export interface SyntaxSegment {
  text: string;
  role: string;
  gloss: string;
}

export interface ExampleSentence {
  id: string;
  french: string;
  spanish: string;
  literalEs: string;
  segments: SyntaxSegment[];
  phonetics: PhraseAnalysis;
  ruleCalled: string;
}

export type ExerciseType = 'choice' | 'builder' | 'write';

export interface Exercise {
  id: string;
  type: ExerciseType;
  prompt: string;
  contextHint?: string;
  ruleRef: string;
  options?: string[];
  blocks?: string[];
  accepted: string[];
  explanationOk: string;
}

export interface SeedCard {
  id: string;
  promptEs: string;
  targetFr: string;
  ruleTag: string;
  explanation: string;
}

export interface Module {
  id: string;
  code: string;
  order: number;
  level: string;
  title: string;
  subtitle: string;
  estMinutes: number;
  ruleTitle: string;
  ruleFormula: string;
  ruleSummary: string;
  spanishContrast: string;
  ruleTable: RuleRow[];
  examples: ExampleSentence[];
  exercises: Exercise[];
  seedCards: SeedCard[];
}

export interface ReaderWord {
  surface: string;
  baseForm: string;
  spanish: string;
  literalEs?: string;
  role: string;
  note?: string;
}

export interface ReaderSentence {
  id: string;
  french: string;
  spanish: string;
  literalEs: string;
  words: ReaderWord[];
}

export interface Reading {
  id: string;
  level: string;
  title: string;
  titleEs: string;
  prerequisite: string;
  knownRatioPct: number;
  summary: string;
  sentences: ReaderSentence[];
}

export class CurriculumCatalog {
  readonly modules: Module[];
  readonly readings: Reading[];
  private readonly byId = new Map<string, Module>();
  private readonly readById = new Map<string, Reading>();

  constructor() {
    this.modules = buildModules().map((m) => ({
      ...m,
      examples: m.examples.map((ex) => ({
        ...ex,
        phonetics: compilePhrase(ex.french),
      })),
    }));
    this.readings = buildReadings();

    for (const m of this.modules) this.byId.set(m.id, m);
    for (const r of this.readings) this.readById.set(r.id, r);
  }

  getModule(id: string): Module | undefined {
    return this.byId.get(id);
  }

  getReading(id: string): Reading | undefined {
    return this.readById.get(id);
  }

  initialFSRSCards(now: Date): FSRSCard[] {
    const iso = now.toISOString();
    const cards: FSRSCard[] = [];
    for (const m of this.modules) {
      if (m.order <= 1) {
        for (const sc of m.seedCards) {
          cards.push({
            id: sc.id,
            moduleId: m.id,
            promptEs: sc.promptEs,
            targetFr: sc.targetFr,
            ruleTag: sc.ruleTag,
            explanation: sc.explanation,
            state: 'new',
            stability: 0,
            difficulty: 0,
            reps: 0,
            lapses: 0,
            lastReview: '',
            due: iso,
            scheduledDays: 0,
          });
        }
      }
    }
    return cards;
  }

  moduleFSRSCards(moduleId: string, now: Date): FSRSCard[] {
    const m = this.byId.get(moduleId);
    if (!m) return [];
    const iso = now.toISOString();
    return m.seedCards.map((sc) => ({
      id: sc.id,
      moduleId: m.id,
      promptEs: sc.promptEs,
      targetFr: sc.targetFr,
      ruleTag: sc.ruleTag,
      explanation: sc.explanation,
      state: 'new',
      stability: 0,
      difficulty: 0,
      reps: 0,
      lapses: 0,
      lastReview: '',
      due: iso,
      scheduledDays: 0,
    }));
  }
}

const EMPTY_PHON: PhraseAnalysis = { input: '', fullIpa: '', words: [], rulesUsed: [], traps: [] };

function buildModules(): Module[] {
  return [
    {
      id: 'm0-phonetics', code: 'M0', order: 0, level: 'A0',
      title: 'Cómo leer y pronunciar francés',
      subtitle: 'Reglas claras para saber cómo suena una palabra al leerla',
      estMinutes: 6,
      ruleTitle: 'Reglas claras de lectura y pronunciación',
      ruleFormula: 'Grupos de letras (ou, oi, eau) -> Vocales nasales (an, on, in) -> Finales mudas salvo C-R-F-L',
      ruleSummary: 'La ortografía francesa parece difícil vista desde el español, pero sigue reglas muy constantes. Con 5 claves en orden podrás leer la mayoría de las palabras nuevas con seguridad.',
      spanishContrast: 'En francés, grupos de 2 o 3 letras se unen en un solo sonido («eau» = /o/), las consonantes finales fuera de C-R-F-L no suenan, y nuestra «u» se escribe «ou».',
      ruleTable: [
        { input: 'ou', output: '/u/', example: 'bonjour, vous', note: 'Suena exactamente como la «u» española.' },
        { input: 'u', output: '/y/', example: 'tu, une, plus', note: 'Lengua en «i» + labios redondeados en «u».' },
        { input: 'au / eau', output: '/o/', example: 'eau, beaucoup', note: 'Dos o tres letras suenan como una sola /o/.' },
        { input: 'oi', output: '/wa/', example: 'moi, bonsoir', note: 'Siempre suena «ua» en una sola sílaba.' },
        { input: 'an/en, on, in', output: '/ɑ̃/, /ɔ̃/, /ɛ̃/', example: 'français, bonjour, vin', note: 'Vocales nasales si NO sigue otra vocal.' },
        { input: 'Final s, t, d, p, x, z', output: 'muda', example: 'petit, beaucoup, vous', note: 'Solo suelen sonar al final C, R, F, L (CaReFuL).' },
      ],
      examples: [
        { id: 'm0-ex1', french: 'bonjour', spanish: 'hola / buenos días', literalEs: 'buen día', segments: [{ text: 'bonjour', role: 'pragmatic', gloss: 'on=/ɔ̃/, j=/ʒ/, ou=/u/, r=/ʁ/' }], phonetics: EMPTY_PHON, ruleCalled: 'Nasal on + grupo ou + r final' },
        { id: 'm0-ex2', french: 'merci beaucoup', spanish: 'muchas gracias', literalEs: 'gracias mucho', segments: [{ text: 'merci', role: 'pragmatic', gloss: 'c+i = /s/' }, { text: 'beaucoup', role: 'object', gloss: 'eau=/o/, ou=/u/, p=muda' }], phonetics: EMPTY_PHON, ruleCalled: 'Grupo eau + ou + p muda' },
        { id: 'm0-ex3', french: 'un petit café', spanish: 'un café pequeño', literalEs: 'un pequeño café', segments: [{ text: 'un', role: 'article', gloss: 'nasal /œ̃/' }, { text: 'petit', role: 'object', gloss: 't final muda' }, { text: 'café', role: 'object', gloss: 'é cerrada' }], phonetics: EMPTY_PHON, ruleCalled: 'Consonante final muda + é' },
        { id: 'm0-ex4', french: 'une petite maison', spanish: 'una casa pequeña', literalEs: 'una pequeña casa', segments: [{ text: 'une', role: 'article', gloss: 'e rompe nasal -> /yn/' }, { text: 'petite', role: 'object', gloss: 'e activa la t' }, { text: 'maison', role: 'object', gloss: 's entre vocales = /z/' }], phonetics: EMPTY_PHON, ruleCalled: 'La e final activa la consonante' },
      ],
      exercises: [
        { id: 'm0-q1', type: 'choice', prompt: '¿Qué palabra francesa contiene el sonido de la «u» española (/u/)?', ruleRef: '«ou» suena como nuestra /u/; «u» sola suena /y/.', options: ['bonjour', 'tu', 'une', 'plus'], accepted: ['bonjour'], explanationOk: 'Correcto: «ou» en bonjour (/bɔ̃.ʒuʁ/) suena como la «u» española.' },
        { id: 'm0-q2', type: 'choice', prompt: 'Aplicando la regla CaReFuL (C-R-F-L), ¿en cuál SÍ se pronuncia la última letra?', ruleRef: 'Al final suelen sonar C, R, F, L; casi siempre son mudas S, T, D, P, X, Z.', options: ['avec', 'beaucoup', 'petit', 'vous'], accepted: ['avec'], explanationOk: 'Exacto: «avec» termina en C (parte de CaReFuL).' },
        { id: 'm0-q3', type: 'choice', prompt: 'En «petit» la «t» es muda, pero en «petite» SÍ suena. ¿Por qué?', ruleRef: 'La «e» final muda hace sonar la consonante que va justo antes.', options: ['Porque la «e» final muda impide que la «t» sea la última letra y la hace sonar', 'Porque el femenino siempre duplica las consonantes', 'Es una excepción al azar', 'Porque la «i» cambia la regla'], accepted: ['Porque la «e» final muda impide que la «t» sea la última letra y la hace sonar'], explanationOk: 'Exacto: la «e» final no se pronuncia, pero activa la consonante anterior.' },
        { id: 'm0-q4', type: 'write', prompt: 'Escribe en francés: «muchas gracias»', contextHint: 'Dos palabras: merci + beaucoup', ruleRef: '«eau» = /o/, «ou» = /u/ y la «p» final no suena.', accepted: ['merci beaucoup'], explanationOk: '¡Muy bien! «eau» suena /o/, «ou» suena /u/ y la «p» final es muda.' },
      ],
      seedCards: [
        { id: 'card-m0-1', promptEs: 'Hola / Buenos días', targetFr: 'bonjour', ruleTag: 'M0 · Pronunciación', explanation: 'on=/ɔ̃/ nasal, j=/ʒ/ suave, ou=/u/ española, r final suena.' },
        { id: 'card-m0-2', promptEs: 'Muchas gracias', targetFr: 'merci beaucoup', ruleTag: 'M0 · Pronunciación', explanation: 'eau=/o/, ou=/u/, p final muda -> /mɛʁ.si bo.ku/.' },
        { id: 'card-m0-3', promptEs: 'Un café pequeño', targetFr: 'un petit café', ruleTag: 'M0 · Pronunciación', explanation: 'En «petit» la «t» final es muda (/pə.ti/).' },
        { id: 'card-m0-4', promptEs: 'Una casa pequeña', targetFr: 'une petite maison', ruleTag: 'M0 · Pronunciación', explanation: 'La «e» final activa la «t» (/pə.tit/).' },
      ],
    },
    {
      id: 'm1-types-articles', code: 'M1', order: 1, level: 'A0',
      title: "Género, artículos y contracción (l')",
      subtitle: "Masculino, femenino, plural y cuándo usar l'",
      estMinutes: 6,
      ruleTitle: 'Artículos y contracción obligatoria con apóstrofo',
      ruleFormula: "Singular: le (masc.) / la (fem.) · Ante vocal o h muda: siempre l' · Plural: les",
      ruleSummary: "Igual que en español, cada sustantivo es masculino o femenino. Delante de vocal o «h» muda, «le» y «la» se contraen siempre en «l'».",
      spanishContrast: "Tanto masculino como femenino se unen en l'ami / l'amie. En plural, «les» sirve para ambos géneros.",
      ruleTable: [
        { input: 'Masculino + consonante', output: 'le / un', example: 'le livre, un café', note: 'Artículo masculino singular.' },
        { input: 'Femenino + consonante', output: 'la / une', example: 'la table, une maison', note: 'Artículo femenino singular.' },
        { input: 'Vocal o h muda', output: "l' (definido)", example: "l'ami, l'eau, l'hôtel", note: 'Contracción obligatoria sin espacio.' },
        { input: 'Plural (m o f)', output: 'les / des', example: 'les livres, des amis', note: 'Sirve para ambos géneros; ante vocal enlaza con /z/.' },
      ],
      examples: [
        { id: 'm1-ex1', french: 'le livre et la table', spanish: 'el libro y la mesa', literalEs: 'el libro y la mesa', segments: [{ text: 'le', role: 'article', gloss: 'masc. sing.' }, { text: 'livre', role: 'object', gloss: 'libro' }, { text: 'et', role: 'connector', gloss: 'y' }, { text: 'la', role: 'article', gloss: 'fem. sing.' }, { text: 'table', role: 'object', gloss: 'mesa' }], phonetics: EMPTY_PHON, ruleCalled: 'Artículos en singular' },
        { id: 'm1-ex2', french: "l'hôtel et l'eau", spanish: 'el hotel y el agua', literalEs: 'el hotel y el agua', segments: [{ text: "l'", role: 'article', gloss: 'ante h muda' }, { text: 'hôtel', role: 'object', gloss: 'hotel' }, { text: 'et', role: 'connector', gloss: 'y' }, { text: "l'", role: 'article', gloss: 'ante vocal' }, { text: 'eau', role: 'object', gloss: 'agua -> /o/' }], phonetics: EMPTY_PHON, ruleCalled: "Contracción l'" },
        { id: 'm1-ex3', french: 'les amis', spanish: 'los amigos', literalEs: 'los amigos', segments: [{ text: 'les', role: 'article', gloss: 'plural + enlace /z/' }, { text: 'amis', role: 'object', gloss: 'amigos' }], phonetics: EMPTY_PHON, ruleCalled: 'Plural + enlace sonoro' },
      ],
      exercises: [
        { id: 'm1-q1', type: 'choice', prompt: '«hôtel» empieza por «h» muda. ¿Cuál es la forma correcta con artículo definido?', ruleRef: "Ante vocal o «h» muda, le/la se convierten siempre en «l'» sin espacio.", options: ["l'hôtel", 'le hôtel', 'la hôtel', "l' hôtel"], accepted: ["l'hôtel"], explanationOk: "Correcto: «le» se contrae en «l'» unido a la palabra siguiente." },
        { id: 'm1-q2', type: 'builder', prompt: 'Construye en francés: «un libro y una mesa»', ruleRef: 'livre (m) -> un; table (f) -> une.', blocks: ['table', 'un', 'et', 'une', 'livre'], accepted: ['un livre et une table'], explanationOk: 'Orden y género exactos.' },
        { id: 'm1-q3', type: 'write', prompt: 'Traduce con artículo definido: «el amigo» (ami = amigo)', contextHint: 'Contracción con apóstrofo antes de vocal.', ruleRef: "le + ami -> l'ami", accepted: ["l'ami"], explanationOk: "Perfecto: «l'ami»." },
        { id: 'm1-q4', type: 'write', prompt: 'Traduce al francés: «el agua» (eau = agua)', contextHint: 'Artículo definido con contracción.', ruleRef: "la + eau -> l'eau", accepted: ["l'eau"], explanationOk: "Correcto: «l'eau» suena /lo/." },
      ],
      seedCards: [
        { id: 'card-m1-1', promptEs: 'El hotel', targetFr: "l'hôtel", ruleTag: 'M1 · Artículos', explanation: "Empieza por «h» muda -> «l'»." },
        { id: 'card-m1-2', promptEs: 'El agua', targetFr: "l'eau", ruleTag: 'M1 · Artículos', explanation: 'Contracción + grupo eau=/o/ -> /lo/.' },
        { id: 'card-m1-3', promptEs: 'Los amigos', targetFr: 'les amis', ruleTag: 'M1 · Plural', explanation: 'Plural «les» + enlace /z/ ante vocal.' },
        { id: 'card-m1-4', promptEs: 'Un libro y una mesa', targetFr: 'un livre et une table', ruleTag: 'M1 · Género', explanation: 'Masculino «un» frente a femenino «une».' },
      ],
    },
    {
      id: 'm2-stdlib-verbs', code: 'M2', order: 2, level: 'A0',
      title: 'Los dos verbos esenciales: être y avoir',
      subtitle: 'Ser, estar y tener con pronombre sujeto siempre visible',
      estMinutes: 7,
      ruleTitle: 'Cómo usar être (ser/estar) y avoir (tener)',
      ruleFormula: 'Pronombre sujeto (obligatorio) + être / avoir + complemento',
      ruleSummary: 'El pronombre sujeto siempre se escribe y se dice. «être» cubre ser y estar; «avoir» expresa posesión, edad y sensaciones.',
      spanishContrast: "En francés nunca se omite el sujeto: «je suis calme». Y «je + ai» siempre se contrae en «j'ai».",
      ruleTable: [
        { input: 'je (yo)', output: "je suis  |  j'ai", example: "Je suis calme. J'ai un livre.", note: "Contracción obligatoria «j'ai»." },
        { input: 'tu (tú)', output: 'tu es  |  tu as', example: 'Tu es prêt. Tu as un café.', note: 'La «s» final es muda.' },
        { input: 'il / elle', output: 'il est  |  il a', example: 'Il est ici. Elle a un chat.', note: '«est» suena /ɛ/.' },
        { input: 'nous', output: 'nous sommes  |  nous avons', example: 'Nous sommes prêts.', note: '«nous avons» enlaza con /z/.' },
        { input: 'vous', output: 'vous êtes  |  vous avez', example: 'Vous êtes calme.', note: 'Enlace /z/ obligatorio.' },
        { input: 'ils / elles', output: 'ils sont  |  ils ont', example: 'Ils sont à Paris.', note: 'ils sont (/sɔ̃/) vs ils ont (/z‿ɔ̃/).' },
      ],
      examples: [
        { id: 'm2-ex1', french: 'Je suis étudiant', spanish: 'Soy estudiante', literalEs: 'Yo soy estudiante', segments: [{ text: 'Je', role: 'subject', gloss: 'yo' }, { text: 'suis', role: 'verb', gloss: 'soy / estoy' }, { text: 'étudiant', role: 'object', gloss: 'estudiante' }], phonetics: EMPTY_PHON, ruleCalled: 'Verbo être' },
        { id: 'm2-ex2', french: "J'ai un livre", spanish: 'Tengo un libro', literalEs: 'Yo tengo un libro', segments: [{ text: "J'", role: 'subject', gloss: 'je contraído' }, { text: 'ai', role: 'verb', gloss: 'tengo' }, { text: 'un', role: 'article', gloss: 'un' }, { text: 'livre', role: 'object', gloss: 'libro' }], phonetics: EMPTY_PHON, ruleCalled: "Contracción J' + avoir" },
        { id: 'm2-ex3', french: "C'est logique et clair", spanish: 'Es lógico y claro', literalEs: 'Esto es lógico y claro', segments: [{ text: "C'", role: 'subject', gloss: 'esto' }, { text: 'est', role: 'verb', gloss: 'es' }, { text: 'logique', role: 'object', gloss: 'lógico' }, { text: 'et', role: 'connector', gloss: 'y' }, { text: 'clair', role: 'object', gloss: 'claro' }], phonetics: EMPTY_PHON, ruleCalled: "Expresión C'est" },
      ],
      exercises: [
        { id: 'm2-q1', type: 'choice', prompt: '¿Cómo se dice correctamente «Tengo hambre» en francés? (faim = hambre)', ruleRef: "Sujeto obligatorio + contracción «j'ai».", options: ["J'ai faim", 'Je ai faim', 'Je suis faim', 'Ai faim'], accepted: ["J'ai faim"], explanationOk: "Correcto: «J'ai faim»." },
        { id: 'm2-q2', type: 'builder', prompt: 'Construye en francés: «Es lógico y claro»', ruleRef: "«C'est» + adjetivos.", blocks: ['clair', "C'est", 'et', 'logique'], accepted: ["C'est logique et clair"], explanationOk: 'Estructura perfecta.' },
        { id: 'm2-q3', type: 'write', prompt: 'Traduce al francés: «Soy estudiante» (étudiant)', contextHint: 'Pronombre obligatorio, sin «un».', ruleRef: 'Je + suis + étudiant', accepted: ['Je suis étudiant', 'Je suis étudiante'], explanationOk: 'Excelente: «Je suis étudiant».' },
        { id: 'm2-q4', type: 'write', prompt: 'Traduce al francés: «Tengo un café»', contextHint: 'Contracción en «je + ai».', ruleRef: "J'ai + un café", accepted: ["J'ai un café"], explanationOk: "¡Muy bien! «J'ai un café»." },
      ],
      seedCards: [
        { id: 'card-m2-1', promptEs: 'Soy estudiante', targetFr: 'Je suis étudiant', ruleTag: 'M2 · être', explanation: 'Sujeto «Je» obligatorio + suis.' },
        { id: 'card-m2-2', promptEs: 'Tengo hambre', targetFr: "J'ai faim", ruleTag: 'M2 · avoir', explanation: "Contracción J'ai + aim=/ɛ̃/ nasal." },
        { id: 'card-m2-3', promptEs: 'Es lógico y claro', targetFr: "C'est logique et clair", ruleTag: "M2 · C'est", explanation: "C'est (/sɛ/) presenta descripciones." },
        { id: 'card-m2-4', promptEs: 'Nosotros estamos listos', targetFr: 'Nous sommes prêts', ruleTag: 'M2 · être', explanation: 'nous sommes + adjetivo plural.' },
      ],
    },
    {
      id: 'm3-logic-ops', code: 'M3', order: 3, level: 'A0+',
      title: 'Negar y preguntar sin complicarte',
      subtitle: 'Rodear el verbo con «ne ... pas» y preguntar con «Est-ce que»',
      estMinutes: 7,
      ruleTitle: 'Dos patrones simples para negar y preguntar',
      ruleFormula: "Negación: Sujeto + ne/n' + Verbo + pas  ·  Pregunta: Est-ce que + frase normal + ?",
      ruleSummary: "Para negar, coloca «ne» (o «n'») antes del verbo y «pas» después. Para preguntar, añade «Est-ce que» al principio sin cambiar el orden.",
      spanishContrast: 'En francés escrito hacen falta las dos partes («ne ... pas»). Con «Est-ce que» nunca tienes que invertir palabras.',
      ruleTable: [
        { input: 'Negación (consonante)', output: 'Sujeto + ne + verbo + pas', example: 'Je ne suis pas prêt', note: '«ne» y «pas» rodean al verbo.' },
        { input: 'Negación (vocal/h)', output: "Sujeto + n' + verbo + pas", example: "Je n'ai pas de café", note: "«ne» se contrae en «n'»." },
        { input: 'Pregunta sí/no', output: 'Est-ce que + frase ?', example: 'Est-ce que tu es prêt ?', note: 'Mantiene el orden normal.' },
        { input: 'Pregunta ante vocal', output: "Est-ce qu' + frase ?", example: "Est-ce qu'il est ici ?", note: "«que» se contrae en «qu'»." },
      ],
      examples: [
        { id: 'm3-ex1', french: "Ce n'est pas difficile", spanish: 'No es difícil', literalEs: 'Esto no es paso difícil', segments: [{ text: 'Ce', role: 'subject', gloss: 'esto' }, { text: "n'", role: 'negation', gloss: 'abre negación' }, { text: 'est', role: 'verb', gloss: 'es' }, { text: 'pas', role: 'negation', gloss: 'cierra negación' }, { text: 'difficile', role: 'object', gloss: 'difícil' }], phonetics: EMPTY_PHON, ruleCalled: "Negación n' ... pas" },
        { id: 'm3-ex2', french: 'Je ne suis pas fatigué', spanish: 'No estoy cansado', literalEs: 'Yo no soy paso cansado', segments: [{ text: 'Je', role: 'subject', gloss: 'yo' }, { text: 'ne', role: 'negation', gloss: 'abre negación' }, { text: 'suis', role: 'verb', gloss: 'estoy' }, { text: 'pas', role: 'negation', gloss: 'cierra negación' }, { text: 'fatigué', role: 'object', gloss: 'cansado' }], phonetics: EMPTY_PHON, ruleCalled: 'Negación ne ... pas' },
        { id: 'm3-ex3', french: 'Est-ce que vous avez du temps ?', spanish: '¿Tiene usted tiempo?', literalEs: '¿Es-esto que usted tiene tiempo?', segments: [{ text: 'Est-ce que', role: 'connector', gloss: 'pregunta' }, { text: 'vous', role: 'subject', gloss: 'usted' }, { text: 'avez', role: 'verb', gloss: 'tiene' }, { text: 'du temps', role: 'object', gloss: 'tiempo' }], phonetics: EMPTY_PHON, ruleCalled: 'Pregunta con Est-ce que' },
      ],
      exercises: [
        { id: 'm3-q1', type: 'choice', prompt: "Transforma «J'ai le temps» en negativo:", ruleRef: "Je + n' + ai + pas", options: ["Je n'ai pas le temps", "J'ai ne pas le temps", 'Je ne ai pas le temps', 'Je pas ai le temps'], accepted: ["Je n'ai pas le temps"], explanationOk: "Exacto: «Je n'ai pas le temps»." },
        { id: 'm3-q2', type: 'builder', prompt: 'Construye la negación: «No es difícil»', ruleRef: "Ce + n'est + pas + difficile", blocks: ['difficile', 'pas', 'Ce', "n'est"], accepted: ["Ce n'est pas difficile"], explanationOk: "Exacto: «n'» y «pas» rodean a «est»." },
        { id: 'm3-q3', type: 'write', prompt: 'Convierte «Tu es prêt» en pregunta usando «Est-ce que»:', contextHint: 'Est-ce que + frase normal.', ruleRef: 'Est-ce que + Tu es prêt ?', accepted: ['Est-ce que tu es prêt ?', 'Est-ce que tu es prêt'], explanationOk: 'Exacto, sin invertir nada.' },
        { id: 'm3-q4', type: 'write', prompt: 'Escribe en francés: «No estoy listo» (prêt = listo)', contextHint: 'Je + ne + suis + pas + prêt', ruleRef: 'ne + suis + pas', accepted: ['Je ne suis pas prêt'], explanationOk: 'Correcto: «Je ne suis pas prêt».' },
      ],
      seedCards: [
        { id: 'card-m3-1', promptEs: 'No es difícil', targetFr: "Ce n'est pas difficile", ruleTag: 'M3 · Negación', explanation: "«n'» y «pas» rodean al verbo «est»." },
        { id: 'card-m3-2', promptEs: 'No tengo tiempo', targetFr: "Je n'ai pas le temps", ruleTag: 'M3 · Negación', explanation: "Je + n'ai pas." },
        { id: 'card-m3-3', promptEs: '¿Estás listo?', targetFr: 'Est-ce que tu es prêt ?', ruleTag: 'M3 · Pregunta', explanation: 'Est-ce que convierte cualquier frase en pregunta.' },
        { id: 'card-m3-4', promptEs: 'No estoy cansado', targetFr: 'Je ne suis pas fatigué', ruleTag: 'M3 · Negación', explanation: 'ne + verbo + pas.' },
      ],
    },
    {
      id: 'm4-er-functions', code: 'M4', order: 4, level: 'A1',
      title: 'Verbos regulares en -er',
      subtitle: 'Un solo patrón para el 80% de los verbos franceses',
      estMinutes: 7,
      ruleTitle: 'El patrón regular del Grupo 1 (-er)',
      ruleFormula: 'Quita -er -> añade -e, -es, -e, -ons, -ez, -ent (4 de 6 suenan igual)',
      ruleSummary: 'Cerca del 80% de los verbos franceses siguen exactamente el mismo patrón, y 4 de las 6 personas suenan igual.',
      spanishContrast: 'En francés solo hay 3 sonidos distintos en todo el presente: /paʁl/ (4 personas), /paʁ.lɔ̃/ (nous) y /paʁ.le/ (vous).',
      ruleTable: [
        { input: 'je', output: 'raíz + e', example: 'je parle (/paʁl/)', note: 'Mismo sonido base (1/4).' },
        { input: 'tu', output: 'raíz + es', example: 'tu parles (/paʁl/)', note: '«s» final muda (2/4).' },
        { input: 'il / elle', output: 'raíz + e', example: 'elle parle (/paʁl/)', note: 'Mismo sonido base (3/4).' },
        { input: 'nous', output: 'raíz + ons', example: 'nous parlons (/paʁ.lɔ̃/)', note: 'Vocal nasal /ɔ̃/.' },
        { input: 'vous', output: 'raíz + ez', example: 'vous parlez (/paʁ.le/)', note: 'Suena /e/ cerrada.' },
        { input: 'ils / elles', output: 'raíz + ent', example: 'ils parlent (/paʁl/)', note: '«-ent» verbal es muda (4/4).' },
      ],
      examples: [
        { id: 'm4-ex1', french: 'Je parle un peu français', spanish: 'Hablo un poco de francés', literalEs: 'Yo hablo un poco francés', segments: [{ text: 'Je', role: 'subject', gloss: 'yo' }, { text: 'parle', role: 'verb', gloss: 'hablo' }, { text: 'un peu', role: 'object', gloss: 'un poco' }, { text: 'français', role: 'object', gloss: 'francés' }], phonetics: EMPTY_PHON, ruleCalled: 'Verbo regular en -er' },
        { id: 'm4-ex2', french: "J'habite en Espagne et j'aime la musique", spanish: 'Vivo en España y me gusta la música', literalEs: 'Yo habito en España y amo la música', segments: [{ text: "J'", role: 'subject', gloss: 'contracción ante h' }, { text: 'habite', role: 'verb', gloss: 'vivo' }, { text: 'en Espagne', role: 'object', gloss: 'en España' }, { text: 'et', role: 'connector', gloss: 'y' }, { text: "j'aime", role: 'verb', gloss: 'me gusta' }, { text: 'la musique', role: 'object', gloss: 'la música' }], phonetics: EMPTY_PHON, ruleCalled: 'Verbos regulares en -er' },
        { id: 'm4-ex3', french: 'Ils travaillent à la maison', spanish: 'Ellos trabajan en casa', literalEs: 'Ellos trabajan en la casa', segments: [{ text: 'Ils', role: 'subject', gloss: 'ellos' }, { text: 'travaillent', role: 'verb', gloss: '-ent muda' }, { text: 'à la maison', role: 'object', gloss: 'en casa' }], phonetics: EMPTY_PHON, ruleCalled: 'Terminación verbal -ent muda' },
      ],
      exercises: [
        { id: 'm4-q1', type: 'choice', prompt: 'Conjuga «travailler» para «ils». ¿Cómo se escribe y suena?', ruleRef: 'Raíz «travaill-» + «-ent» muda.', options: ['ils travaillent (con -ent muda: /tʁa.vaj/)', 'ils travaillent (con -ent nasal: /tʁa.va.jɑ̃/)', 'ils travaillons', 'ils travaillerent'], accepted: ['ils travaillent (con -ent muda: /tʁa.vaj/)'], explanationOk: 'Exacto: «-ent» en verbos nunca se pronuncia.' },
        { id: 'm4-q2', type: 'builder', prompt: 'Construye: «Hablo un poco de francés»', ruleRef: 'Je + parle + un peu + français', blocks: ['français', 'Je', 'peu', 'parle', 'un'], accepted: ['Je parle un peu français'], explanationOk: 'Estructura exacta.' },
        { id: 'm4-q3', type: 'write', prompt: 'Escribe en francés: «Me gusta el café» (aimer, le café)', contextHint: '«je + aime» lleva contracción.', ruleRef: "J'aime + le café", accepted: ["J'aime le café"], explanationOk: "Perfecto: «J'aime le café»." },
        { id: 'm4-q4', type: 'write', prompt: 'Escribe en francés: «No trabajo hoy» (travailler, aujourd\'hui)', contextHint: 'Negación «ne ... pas».', ruleRef: "Je ne travaille pas aujourd'hui", accepted: ["Je ne travaille pas aujourd'hui"], explanationOk: '¡Excelente!' },
      ],
      seedCards: [
        { id: 'card-m4-1', promptEs: 'Hablo un poco de francés', targetFr: 'Je parle un peu français', ruleTag: 'M4 · Verbos -er', explanation: 'parl + e; ç=/s/.' },
        { id: 'card-m4-2', promptEs: 'Me gusta el café', targetFr: "J'aime le café", ruleTag: 'M4 · Verbos -er', explanation: "Contracción J'aime (/ʒɛm/)." },
        { id: 'card-m4-3', promptEs: 'Ellos trabajan en casa', targetFr: 'Ils travaillent à la maison', ruleTag: 'M4 · Verbos -er', explanation: '«-ent» verbal es muda.' },
        { id: 'card-m4-4', promptEs: 'Vivo en España', targetFr: "J'habite en Espagne", ruleTag: 'M4 · Verbos -er', explanation: "h muda -> J'habite; gn = ñ." },
      ],
    },
    {
      id: 'm5-pragmatics', code: 'M5', order: 5, level: 'A1',
      title: 'Cortesía y frases del día a día',
      subtitle: 'Cuándo usar tu/vous y guiones claros para pedir sin estrés',
      estMinutes: 7,
      ruleTitle: 'Fórmulas claras de cortesía en francés',
      ruleFormula: "Saludo (Bonjour) -> Petición cortés (Je voudrais...) -> Cierre (s'il vous plaît / merci)",
      ruleSummary: "En Francia toda interacción comercial empieza por «Bonjour» (o «Bonsoir» desde las 18h) y utiliza «vous» + «je voudrais».",
      spanishContrast: 'Seguir este guion de 3 pasos te da seguridad en cafés, tiendas y viajes.',
      ruleTable: [
        { input: 'Saludo inicial', output: 'Bonjour / Bonsoir', example: 'Bonjour, je voudrais un café.', note: 'Paso imprescindible antes de pedir.' },
        { input: 'Tiendas y desconocidos', output: "vous + s'il vous plaît", example: 'Pouvez-vous répéter ?', note: 'Opción segura siempre.' },
        { input: 'Amigos y familia', output: "tu + s'il te plaît", example: 'Tu peux répéter ?', note: 'Cuando hay confianza.' },
        { input: 'Pedir algo', output: 'Je voudrais + [objeto]', example: "Je voudrais un thé, s'il vous plaît.", note: 'Mejor que «je veux».' },
        { input: 'Pedir calma', output: 'Pouvez-vous parler plus lentement ?', example: 'Excusez-moi, je débute en français.', note: 'Frase lista para bajar el ritmo.' },
      ],
      examples: [
        { id: 'm5-ex1', french: "Bonjour, je voudrais un café, s'il vous plaît", spanish: 'Buenos días, quisiera un café, por favor', literalEs: 'Buen día, querría un café, por favor', segments: [{ text: 'Bonjour,', role: 'pragmatic', gloss: 'saludo' }, { text: 'je voudrais', role: 'verb', gloss: 'quisiera' }, { text: 'un café,', role: 'object', gloss: 'un café' }, { text: "s'il vous plaît", role: 'pragmatic', gloss: 'por favor' }], phonetics: EMPTY_PHON, ruleCalled: 'Guion de 3 pasos' },
        { id: 'm5-ex2', french: 'Pouvez-vous parler plus lentement ?', spanish: '¿Puede hablar más despacio?', literalEs: '¿Puede-usted hablar más lentamente?', segments: [{ text: 'Pouvez-vous', role: 'verb', gloss: '¿puede usted?' }, { text: 'parler', role: 'verb', gloss: 'hablar' }, { text: 'plus lentement ?', role: 'object', gloss: 'más despacio' }], phonetics: EMPTY_PHON, ruleCalled: 'Pedir ritmo más lento' },
        { id: 'm5-ex3', french: 'Excusez-moi, je ne comprends pas', spanish: 'Disculpe, no entiendo', literalEs: 'Excuse-me, yo no comprendo paso', segments: [{ text: 'Excusez-moi,', role: 'pragmatic', gloss: 'disculpe' }, { text: 'je', role: 'subject', gloss: 'yo' }, { text: 'ne', role: 'negation', gloss: 'abre negación' }, { text: 'comprends', role: 'verb', gloss: 'entiendo' }, { text: 'pas', role: 'negation', gloss: 'cierra negación' }], phonetics: EMPTY_PHON, ruleCalled: 'Pedir aclaración' },
      ],
      exercises: [
        { id: 'm5-q1', type: 'choice', prompt: 'Entras en una cafetería en Lyon y quieres pedir agua. ¿Qué opción es la adecuada?', ruleRef: "Bonjour + Je voudrais + s'il vous plaît.", options: ["Bonjour, je voudrais de l'eau, s'il vous plaît", "Je veux de l'eau", "Salut, tu as de l'eau ?", "De l'eau, merci"], accepted: ["Bonjour, je voudrais de l'eau, s'il vous plaît"], explanationOk: 'Guion completo de cortesía.' },
        { id: 'm5-q2', type: 'builder', prompt: 'Construye: «¿Puede hablar más despacio?»', ruleRef: 'Pouvez-vous + parler + plus lentement ?', blocks: ['lentement ?', 'Pouvez-vous', 'plus', 'parler'], accepted: ['Pouvez-vous parler plus lentement ?'], explanationOk: 'Frase exacta y muy bien recibida.' },
        { id: 'm5-q3', type: 'write', prompt: 'Escribe en francés: «Disculpe, no entiendo»', contextHint: 'Excusez-moi + je ne comprends pas', ruleRef: 'Excusez-moi, je ne comprends pas', accepted: ['Excusez-moi, je ne comprends pas', 'Excusez-moi je ne comprends pas'], explanationOk: 'Perfecto.' },
        { id: 'm5-q4', type: 'write', prompt: 'Escribe en francés: «Quisiera un café, por favor»', contextHint: "Je voudrais + un café + s'il vous plaît", ruleRef: "Je voudrais un café, s'il vous plaît", accepted: ["Je voudrais un café, s'il vous plaît", "Je voudrais un café s'il vous plaît"], explanationOk: 'Excelente.' },
      ],
      seedCards: [
        { id: 'card-m5-1', promptEs: 'Buenos días, quisiera un café, por favor', targetFr: "Bonjour, je voudrais un café, s'il vous plaît", ruleTag: 'M5 · Cortesía', explanation: "Guion de 3 pasos: Bonjour + Je voudrais + s'il vous plaît." },
        { id: 'card-m5-2', promptEs: '¿Puede hablar más despacio?', targetFr: 'Pouvez-vous parler plus lentement ?', ruleTag: 'M5 · Cortesía', explanation: 'En «-ment» (adverbio), «-ent» es nasal /mɑ̃/.' },
        { id: 'card-m5-3', promptEs: 'Disculpe, no entiendo', targetFr: 'Excusez-moi, je ne comprends pas', ruleTag: 'M5 · Cortesía', explanation: 'En «comprends», d y s finales son mudas.' },
        { id: 'card-m5-4', promptEs: '¿Puede repetir, por favor?', targetFr: "Pouvez-vous répéter, s'il vous plaît ?", ruleTag: 'M5 · Cortesía', explanation: 'répéter termina en -er -> /e/.' },
      ],
    },
    {
      id: 'm6-connectors-future', code: 'M6', order: 6, level: 'A1',
      title: 'Unir ideas y hablar del futuro',
      subtitle: 'Conectar frases (y, pero, porque) y decir «voy a...»',
      estMinutes: 8,
      ruleTitle: 'Conectores cotidianos y futuro cercano (aller + infinitivo)',
      ruleFormula: 'Futuro cercano: Sujeto + aller + verbo (sin «à»)  ·  Frase 1 + et / mais / parce que / donc + Frase 2',
      ruleSummary: 'El futuro cercano funciona igual que «voy a + verbo», pero sin «à»: simplemente aller + infinitivo directo.',
      spanishContrast: 'En español decimos «voy A estudiar»; en francés nunca se añade «à»: «je vais étudier».',
      ruleTable: [
        { input: 'et / ou', output: 'y / o', example: 'du café ou du thé', note: '«ou» sin tilde = o; «où» con tilde = dónde.' },
        { input: 'mais', output: 'pero', example: "C'est nouveau mais logique", note: '«s» final muda -> /mɛ/.' },
        { input: "parce que / parce qu'", output: 'porque', example: "parce que c'est calme", note: 'Responde a «Pourquoi ?».' },
        { input: 'donc', output: 'así que / por tanto', example: 'Je pratique donc je progresse', note: 'La «c» final suele sonar.' },
        { input: 'aller + infinitivo', output: 'Futuro cercano', example: 'Je vais apprendre le français', note: 'Sin «à» entre los dos verbos.' },
      ],
      examples: [
        { id: 'm6-ex1', french: 'Je vais apprendre le français', spanish: 'Voy a aprender francés', literalEs: 'Yo voy aprender el francés', segments: [{ text: 'Je', role: 'subject', gloss: 'yo' }, { text: 'vais', role: 'verb', gloss: 'voy' }, { text: 'apprendre', role: 'verb', gloss: 'aprender (sin à)' }, { text: 'le français', role: 'object', gloss: 'el francés' }], phonetics: EMPTY_PHON, ruleCalled: 'Futuro cercano sin «à»' },
        { id: 'm6-ex2', french: "Je travaille à la maison parce que c'est calme", spanish: 'Trabajo en casa porque es tranquilo', literalEs: 'Trabajo en la casa porque es calmo', segments: [{ text: 'Je travaille', role: 'verb', gloss: 'trabajo' }, { text: 'à la maison', role: 'object', gloss: 'en casa' }, { text: 'parce que', role: 'connector', gloss: 'porque' }, { text: "c'est calme", role: 'object', gloss: 'es tranquilo' }], phonetics: EMPTY_PHON, ruleCalled: 'Conector parce que' },
        { id: 'm6-ex3', french: 'Le français est nouveau mais il est logique', spanish: 'El francés es nuevo pero es lógico', literalEs: 'El francés es nuevo pero él es lógico', segments: [{ text: 'Le français', role: 'subject', gloss: 'el francés' }, { text: 'est nouveau', role: 'verb', gloss: 'es nuevo' }, { text: 'mais', role: 'connector', gloss: 'pero' }, { text: 'il est logique', role: 'object', gloss: 'es lógico' }], phonetics: EMPTY_PHON, ruleCalled: 'Conector mais' },
      ],
      exercises: [
        { id: 'm6-q1', type: 'choice', prompt: '¿Cuál es la forma correcta de decir «Voy a hablar francés»?', ruleRef: 'aller conjugado + infinitivo directo (sin «à»).', options: ['Je vais parler français', 'Je vais à parler français', 'Je suis parler français', 'Je aller parler français'], accepted: ['Je vais parler français'], explanationOk: 'Correcto: nunca se añade «à».' },
        { id: 'm6-q2', type: 'builder', prompt: 'Construye: «Trabajo en casa porque es tranquilo»', ruleRef: 'Frase 1 + parce que + Frase 2', blocks: ['parce que', 'Je travaille', "c'est calme", 'à la maison'], accepted: ["Je travaille à la maison parce que c'est calme"], explanationOk: 'Excelente unión con «parce que».' },
        { id: 'm6-q3', type: 'write', prompt: "Traduce: «Voy a estudiar hoy» (étudier, aujourd'hui)", contextHint: "Je vais + étudier + aujourd'hui", ruleRef: "Je vais étudier aujourd'hui", accepted: ["Je vais étudier aujourd'hui"], explanationOk: '¡Perfecto!' },
        { id: 'm6-q4', type: 'write', prompt: 'Traduce: «Es difícil pero es lógico»', contextHint: "C'est difficile + mais + c'est logique", ruleRef: "C'est difficile mais c'est logique", accepted: ["C'est difficile mais c'est logique"], explanationOk: 'Perfecto.' },
      ],
      seedCards: [
        { id: 'card-m6-1', promptEs: 'Voy a aprender francés', targetFr: 'Je vais apprendre le français', ruleTag: 'M6 · Futuro', explanation: 'Sin «à»: Je vais + infinitivo.' },
        { id: 'card-m6-2', promptEs: 'Trabajo en casa porque es tranquilo', targetFr: "Je travaille à la maison parce que c'est calme", ruleTag: 'M6 · Conectores', explanation: '«parce que» introduce la causa.' },
        { id: 'card-m6-3', promptEs: 'Es difícil pero es lógico', targetFr: "C'est difficile mais c'est logique", ruleTag: 'M6 · Conectores', explanation: '«mais» suena /mɛ/.' },
        { id: 'card-m6-4', promptEs: '¿Café o té?', targetFr: 'Un café ou un thé ?', ruleTag: 'M6 · Conectores', explanation: '«ou» = o; «th» = /t/.' },
      ],
    },
    {
      id: 'm7-a2-past', code: 'M7', order: 7, level: 'A2',
      title: 'El pasado cotidiano (passé composé)',
      subtitle: 'Contar qué hiciste ayer con avoir y être',
      estMinutes: 8,
      ruleTitle: 'Estructura del passé composé',
      ruleFormula: 'Sujeto + avoir / être (presente) + participio pasado (-é, -i, -u)',
      ruleSummary: 'Para hablar de acciones terminadas en el pasado usa «avoir» con la mayoría de verbos y «être» con verbos de movimiento o cambio (aller, venir, arriver, partir, rentrer...).',
      spanishContrast: 'En español dices «hablé» o «fui» en una palabra; en francés casi siempre son dos piezas: «j’ai parlé», «je suis allé(e)».',
      ruleTable: [
        { input: 'Verbos en -er', output: '-é', example: "J'ai parlé / J'ai mangé", note: 'Mismo sonido /e/ que el infinitivo.' },
        { input: 'Verbos con être', output: 'concordancia', example: 'Elle est partie / Ils sont venus', note: 'Añade -e (fem.) o -s (plural).' },
        { input: 'Participios frecuentes', output: 'irregular', example: 'faire → fait · voir → vu · prendre → pris', note: 'Memoriza los 5–6 clave primero.' },
        { input: 'Negación en pasado', output: "ne + auxiliar + pas", example: "Je n'ai pas compris", note: '«pas» va antes del participio.' },
      ],
      examples: [
        { id: 'm7-ex1', french: "Hier, j'ai pris le train", spanish: 'Ayer tomé el tren', literalEs: 'Ayer, yo he tomado el tren', segments: [{ text: 'Hier,', role: 'pragmatic', gloss: 'ayer' }, { text: "j'ai", role: 'verb', gloss: 'auxiliar avoir' }, { text: 'pris', role: 'verb', gloss: 'participio de prendre' }, { text: 'le train', role: 'object', gloss: 'el tren' }], phonetics: EMPTY_PHON, ruleCalled: 'Passé composé con avoir' },
        { id: 'm7-ex2', french: 'Elle est arrivée à la gare', spanish: 'Ella llegó a la estación', literalEs: 'Ella es llegada a la estación', segments: [{ text: 'Elle', role: 'subject', gloss: 'ella' }, { text: 'est arrivée', role: 'verb', gloss: 'concordancia femenina' }, { text: 'à la gare', role: 'object', gloss: 'a la estación' }], phonetics: EMPTY_PHON, ruleCalled: 'Passé composé con être' },
        { id: 'm7-ex3', french: "Je n'ai pas fini", spanish: 'No he terminado', literalEs: 'Yo no he paso terminado', segments: [{ text: 'Je', role: 'subject', gloss: 'yo' }, { text: "n'ai pas", role: 'negation', gloss: 'rodea al auxiliar' }, { text: 'fini', role: 'verb', gloss: 'participio de finir' }], phonetics: EMPTY_PHON, ruleCalled: 'Negación del pasado' },
      ],
      exercises: [
        { id: 'm7-q1', type: 'choice', prompt: '¿Qué auxiliar lleva el verbo de movimiento «aller» en pasado?', ruleRef: 'aller, venir, arriver, partir usan être.', options: ['Je suis allé à Lyon', "J'ai allé à Lyon", 'Je vais allé à Lyon', 'Je allais allé à Lyon'], accepted: ['Je suis allé à Lyon'], explanationOk: 'Exacto: «aller» se conjuga con «être».' },
        { id: 'm7-q2', type: 'builder', prompt: 'Construye: «No he entendido»', ruleRef: "Je + n'ai + pas + compris", blocks: ['compris', 'Je', 'pas', "n'ai"], accepted: ["Je n'ai pas compris"], explanationOk: '«ne» y «pas» rodean siempre al auxiliar.' },
        { id: 'm7-q3', type: 'write', prompt: 'Traduce: «Ayer hablé francés» (hier, parler)', contextHint: "Hier, j'ai parlé français", ruleRef: 'avoir + participio -é', accepted: ["Hier, j'ai parlé français", "Hier j'ai parlé français"], explanationOk: '¡Muy bien! Participio regular en -é.' },
      ],
      seedCards: [
        { id: 'card-m7-1', promptEs: 'Ayer tomé el tren', targetFr: "Hier, j'ai pris le train", ruleTag: 'M7 · Passé composé', explanation: 'avoir + pris (participio de prendre).' },
        { id: 'card-m7-2', promptEs: 'Ella llegó a la estación', targetFr: 'Elle est arrivée à la gare', ruleTag: 'M7 · Passé composé', explanation: 'être exige concordancia femenina: arrivée.' },
        { id: 'card-m7-3', promptEs: 'No he entendido', targetFr: "Je n'ai pas compris", ruleTag: 'M7 · Negación pasado', explanation: "n'ai pas rodea al auxiliar." },
      ],
    },
    {
      id: 'm8-a2-imparfait', code: 'M8', order: 8, level: 'A2',
      title: 'Recuerdos y hábitos (imparfait)',
      subtitle: 'Describir el contexto y contrastar imparfait con passé composé',
      estMinutes: 8,
      ruleTitle: 'Cuándo usar el imparfait frente al passé composé',
      ruleFormula: 'Raíz de «nous» (presente) + -ais, -ais, -ait, -ions, -iez, -aient',
      ruleSummary: 'El imparfait describe el escenario, el clima, la edad o rutinas del pasado («hacía sol, cuando era niño»). El passé composé marca el evento puntual que ocurrió.',
      spanishContrast: 'Equivale directamente al pretérito imperfecto español (-aba / -ía). La única excepción de raíz es «être → ét-».',
      ruleTable: [
        { input: 'je / tu', output: '-ais', example: "j'avais, tu parlais", note: 'Suena /ɛ/.' },
        { input: 'il / elle / on', output: '-ait', example: "il faisait, c'était", note: 'Mismo sonido /ɛ/.' },
        { input: 'nous / vous', output: '-ions / -iez', example: 'nous allions, vous faisiez', note: 'Pronuncia bien la «i».' },
        { input: 'ils / elles', output: '-aient', example: 'ils voulaient', note: 'Mismo sonido /ɛ/ (4 de 6 iguales).' },
      ],
      examples: [
        { id: 'm8-ex1', french: "Quand j'étais petit, je lisais souvent", spanish: 'Cuando era pequeño, leía a menudo', literalEs: 'Cuando yo era pequeño, leía a menudo', segments: [{ text: 'Quand', role: 'connector', gloss: 'cuando' }, { text: "j'étais", role: 'verb', gloss: 'excepción ét-' }, { text: 'petit,', role: 'object', gloss: 'pequeño' }, { text: 'je lisais', role: 'verb', gloss: 'hábito pasado' }, { text: 'souvent', role: 'object', gloss: 'a menudo' }], phonetics: EMPTY_PHON, ruleCalled: 'Imparfait de hábito' },
        { id: 'm8-ex2', french: "Il pleuvait quand je suis sorti", spanish: 'Llovía cuando salí', literalEs: 'Llovía cuando yo soy salido', segments: [{ text: 'Il pleuvait', role: 'verb', gloss: 'decorado (imparfait)' }, { text: 'quand', role: 'connector', gloss: 'cuando' }, { text: 'je suis sorti', role: 'verb', gloss: 'acción puntual' }], phonetics: EMPTY_PHON, ruleCalled: 'Contraste imparfait / passé composé' },
      ],
      exercises: [
        { id: 'm8-q1', type: 'choice', prompt: '¿Cuál es el imperfecto de «nous faisons» para «je»?', ruleRef: 'Quita -ons a «nous faisons» → fais- + -ais.', options: ['je faisais', 'je favais', 'je faisonsais', 'je ferais'], accepted: ['je faisais'], explanationOk: 'Exacto: la raíz siempre sale de «nous» en presente.' },
        { id: 'm8-q2', type: 'choice', prompt: 'Elige la frase que describe un decorado + acción puntual:', ruleRef: 'Clima/estado en imparfait, evento puntual en passé composé.', options: ['Il faisait froid quand il est arrivé', 'Il a fait froid quand il arrivait', 'Il fait froid quand il est arrivé', 'Il fera froid quand il arrivait'], accepted: ['Il faisait froid quand il est arrivé'], explanationOk: '¡Perfecto! «Il faisait froid» pinta el fondo.' },
        { id: 'm8-q3', type: 'write', prompt: 'Traduce: «Era un buen día» (être, une bonne journée)', contextHint: "C'était une bonne journée", ruleRef: 'être en imparfait → ét-', accepted: ["C'était une bonne journée"], explanationOk: "Muy bien: «C'était» es imprescindible en A2." },
      ],
      seedCards: [
        { id: 'card-m8-1', promptEs: 'Cuando era pequeño, leía a menudo', targetFr: "Quand j'étais petit, je lisais souvent", ruleTag: 'M8 · Imparfait', explanation: 'Raíz irregular de être: ét-.' },
        { id: 'card-m8-2', promptEs: 'Llovía cuando salí', targetFr: 'Il pleuvait quand je suis sorti', ruleTag: 'M8 · Contraste pasado', explanation: 'Imparfait (contexto) + passé composé (evento).' },
        { id: 'card-m8-3', promptEs: 'Era una buena estancia', targetFr: "C'était un beau séjour", ruleTag: 'M8 · Imparfait', explanation: "«C'était» describe valoraciones del pasado." },
      ],
    },
    {
      id: 'm9-b1-pronouns', code: 'M9', order: 9, level: 'B1',
      title: 'Pronombres en, y, COD y COI',
      subtitle: 'Evitar repeticiones y sonar mucho más natural',
      estMinutes: 9,
      ruleTitle: 'Los pronombres «en» e «y» antes del verbo',
      ruleFormula: 'Sujeto + (ne) + en / y + verbo conjugado (+ pas)',
      ruleSummary: 'En francés no repites el objeto todo el rato: «y» sustituye un lugar o algo con «à», y «en» sustituye una cantidad o algo con «de».',
      spanishContrast: 'En español decimos «voy allí» o «quiero (uno)» omitiéndolo. En francés casi siempre hay que poner «y» o «en»: «j’y vais», «j’en veux».',
      ruleTable: [
        { input: 'y (lugar / à + cosa)', output: 'antes del verbo', example: "Tu vas à Paris ? — Oui, j'y vais.", note: 'Nunca digas «je vais» solo.' },
        { input: 'en (de + cosa / cantidad)', output: 'antes del verbo', example: "Tu veux du thé ? — Oui, j'en veux.", note: 'Conserva el número si hay uno: «j’en ai deux».' },
        { input: 'COD (le, la, les)', output: 'objeto directo', example: 'Je le connais bien.', note: 'Sustituye persona o cosa sin preposición.' },
        { input: 'COI (lui, leur)', output: 'à + persona', example: 'Je lui parle demain.', note: 'Sirve tanto para él como para ella.' },
      ],
      examples: [
        { id: 'm9-ex1', french: "Tu veux du café ? Oui, j'en veux bien", spanish: '¿Quieres café? Sí, quiero un poco', literalEs: '¿Quieres del café? Sí, de-ello quiero bien', segments: [{ text: "j'en", role: 'subject', gloss: 'en = du café' }, { text: 'veux', role: 'verb', gloss: 'quiero' }, { text: 'bien', role: 'pragmatic', gloss: 'suaviza el sí' }], phonetics: EMPTY_PHON, ruleCalled: 'Pronombre en' },
        { id: 'm9-ex2', french: "Nous y allons à pied", spanish: 'Vamos allí a pie', literalEs: 'Nosotros allí vamos a pie', segments: [{ text: 'Nous', role: 'subject', gloss: 'nosotros' }, { text: 'y', role: 'connector', gloss: 'sustituye el lugar' }, { text: 'allons', role: 'verb', gloss: 'vamos' }, { text: 'à pied', role: 'object', gloss: 'a pie' }], phonetics: EMPTY_PHON, ruleCalled: 'Pronombre y' },
      ],
      exercises: [
        { id: 'm9-q1', type: 'choice', prompt: 'Responde a «Tu vas au cinéma ?» usando pronombre:', ruleRef: 'Lugar con «à / au» → pronombre «y».', options: ["Oui, j'y vais ce soir", "Oui, j'en vais ce soir", 'Oui, je le vais ce soir', 'Oui, je vais ce soir'], accepted: ["Oui, j'y vais ce soir"], explanationOk: 'Exacto: «au cinéma» se reemplaza por «y».' },
        { id: 'm9-q2', type: 'choice', prompt: 'Responde a «Vous avez des livres français ?»:', ruleRef: 'Cantidad indefinida («des») → pronombre «en».', options: ["Oui, j'en ai trois", "Oui, j'y ai trois", 'Oui, je les ai trois', 'Oui, je ai trois'], accepted: ["Oui, j'en ai trois"], explanationOk: '¡Bien! Con número explícito siempre lleva «en».' },
        { id: 'm9-q3', type: 'builder', prompt: 'Construye: «Lo veo más claro»', ruleRef: "J'y + vois + plus + clair", blocks: ['plus', 'vois', "J'y", 'clair'], accepted: ["J'y vois plus clair"], explanationOk: 'Giro idiomático muy frecuente en B1–B2.' },
      ],
      seedCards: [
        { id: 'card-m9-1', promptEs: 'Sí, voy allí esta noche', targetFr: "Oui, j'y vais ce soir", ruleTag: 'M9 · Pronombre y', explanation: '«y» sustituye destinos o complementos con à.' },
        { id: 'card-m9-2', promptEs: 'Sí, tengo tres (de esos)', targetFr: "Oui, j'en ai trois", ruleTag: 'M9 · Pronombre en', explanation: 'Obligatorio con cantidades y «de».' },
        { id: 'card-m9-3', promptEs: 'Le hablo mañana (a él/ella)', targetFr: 'Je lui parle demain', ruleTag: 'M9 · Pronombre COI', explanation: '«lui» sustituye «à lui» o «à elle».' },
      ],
    },
    {
      id: 'm10-b1-future-cond', code: 'M10', order: 10, level: 'B1',
      title: 'Futuro simple, condicional e hipótesis',
      subtitle: 'Hacer planes a largo plazo y expresar condiciones con «si»',
      estMinutes: 9,
      ruleTitle: 'Misma raíz para futuro simple y condicional',
      ruleFormula: 'Si + imparfait → conditionnel présent  ·  Futur: infinitivo + -ai/-as/-a/-ons/-ez/-ont',
      ruleSummary: 'El futuro simple proyecta planes o promesas. El condicional suaviza peticiones y expresa deseos o hipótesis irreales.',
      spanishContrast: 'Cuidado con la trampa del «si»: en francés NUNCA se pone condicional después de «si». Siempre «si + imparfait → conditionnel».',
      ruleTable: [
        { input: 'Futur simple', output: 'inf. + terminación avoir', example: 'je parlerai, nous partirons', note: 'Expresiones: demain, plus tard.' },
        { input: 'Conditionnel', output: 'raíz futur + terminación imparfait', example: 'je voudrais, je voyagerais', note: 'Cortesía y deseos.' },
        { input: 'Hipótesis real', output: 'si + présent → futur', example: "S'il fait beau, j'irai", note: 'Situación probable.' },
        { input: 'Hipótesis irreal', output: 'si + imparfait → conditionnel', example: "Si j'avais le temps, j'irais", note: '¡Nunca «si j’aurais»!' },
      ],
      examples: [
        { id: 'm10-ex1', french: "Si j'avais le temps, je voyagerais plus", spanish: 'Si tuviera tiempo, viajaría más', literalEs: 'Si yo tenía el tiempo, viajaría más', segments: [{ text: "Si j'avais", role: 'connector', gloss: 'si + imparfait' }, { text: 'le temps,', role: 'object', gloss: 'el tiempo' }, { text: 'je voyagerais', role: 'verb', gloss: 'condicional' }, { text: 'plus', role: 'object', gloss: 'más' }], phonetics: EMPTY_PHON, ruleCalled: 'Hipótesis con si' },
        { id: 'm10-ex2', french: "L'année prochaine, nous partirons en train", spanish: 'El año próximo partiremos en tren', literalEs: 'El año próximo nosotros partiremos en tren', segments: [{ text: 'nous partirons', role: 'verb', gloss: 'futur simple' }, { text: 'en train', role: 'object', gloss: 'en tren' }], phonetics: EMPTY_PHON, ruleCalled: 'Futur simple' },
      ],
      exercises: [
        { id: 'm10-q1', type: 'choice', prompt: 'Completa la hipótesis: «Si j’___ plus de patience, j’écouterais mieux»', ruleRef: 'Después de «si» en hipótesis presente se usa imparfait.', options: ['avais', 'aurais', 'ai', 'aurai'], accepted: ['avais'], explanationOk: 'Exacto: «si + imparfait → conditionnel».' },
        { id: 'm10-q2', type: 'builder', prompt: 'Construye: «Si hace buen tiempo, iré al parque»', ruleRef: "S'il + fait beau, + j'irai + au parc", blocks: ["j'irai", 'fait beau,', "S'il", 'au parc'], accepted: ["S'il fait beau, j'irai au parc"], explanationOk: 'Estructura impecable de condición real.' },
        { id: 'm10-q3', type: 'write', prompt: 'Traduce en condicional: «Me gustaría visitar Marsella» (aimer, visiter Marseille)', contextHint: "J'aimerais visiter Marseille", ruleRef: 'Condicional de cortesía: aimer → aimerais', accepted: ["J'aimerais visiter Marseille"], explanationOk: 'Muy natural y educado.' },
      ],
      seedCards: [
        { id: 'card-m10-1', promptEs: 'Si tuviera tiempo, viajaría más', targetFr: "Si j'avais le temps, je voyagerais plus", ruleTag: 'M10 · Hipótesis', explanation: 'Regla de oro: nunca condicional tras «si».' },
        { id: 'card-m10-2', promptEs: 'Si hace buen tiempo, iré al parque', targetFr: "S'il fait beau, j'irai au parc", ruleTag: 'M10 · Futuro', explanation: 'si + presente → futuro simple.' },
        { id: 'card-m10-3', promptEs: 'Me gustaría visitar Marsella', targetFr: "J'aimerais visiter Marseille", ruleTag: 'M10 · Condicional', explanation: 'Forma elegante de expresar deseos.' },
      ],
    },
    {
      id: 'm11-b2-subjunctive', code: 'M11', order: 11, level: 'B2',
      title: 'Subjuntivo y conectores argumentativos',
      subtitle: 'Matizar ideas con «bien que», «il faut que» y «en revanche»',
      estMinutes: 10,
      ruleTitle: 'Conectores B2 que activan el subjuntivo',
      ruleFormula: 'Il faut que / Bien que / Pour que + sujeto + verbo en subjuntivo',
      ruleSummary: 'En nivel B2 el subjuntivo marca necesidad, deseo, duda o concesión. Conectores como «bien que» o «en revanche» dan cohesión elegante a tus argumentos.',
      spanishContrast: 'A diferencia del español, tras «aunque» (bien que) en francés SIEMPRE va subjuntivo, nunca indicativo.',
      ruleTable: [
        { input: 'Necesidad', output: 'il faut que + subj.', example: 'Il faut que tu sois prêt.', note: 'Si no hay sujeto distinto, usa infinitivo.' },
        { input: 'Concesión', output: 'bien que + subj.', example: "Bien qu'il pleuve, on sort.", note: 'Equivale a «aunque».' },
        { input: 'Finalidad', output: 'pour que + subj.', example: 'Je répète pour que tu comprennes.', note: 'Mismo sujeto → «pour + infinitif».' },
        { input: 'Contraste formal', output: 'en revanche / néanmoins', example: "C'est cher ; en revanche, c'est durable.", note: 'No exige subjuntivo.' },
      ],
      examples: [
        { id: 'm11-ex1', french: "Bien qu'il soit tard, nous continuons", spanish: 'Aunque sea tarde, continuamos', literalEs: 'Bien que él sea tarde, nosotros continuamos', segments: [{ text: "Bien qu'il", role: 'connector', gloss: 'aunque + subj.' }, { text: 'soit', role: 'verb', gloss: 'subjuntivo de être' }, { text: 'tard,', role: 'object', gloss: 'tarde' }, { text: 'nous continuons', role: 'verb', gloss: 'continuamos' }], phonetics: EMPTY_PHON, ruleCalled: 'Concesión con subjuntivo' },
        { id: 'm11-ex2', french: "En revanche, cette méthode est très efficace", spanish: 'En cambio, este método es muy eficaz', literalEs: 'En revancha, este método es muy eficaz', segments: [{ text: 'En revanche,', role: 'connector', gloss: 'en cambio' }, { text: 'cette méthode', role: 'subject', gloss: 'este método (fem.)' }, { text: 'est très efficace', role: 'verb', gloss: 'es muy eficaz' }], phonetics: EMPTY_PHON, ruleCalled: 'Conector B2 de contraste' },
      ],
      exercises: [
        { id: 'm11-q1', type: 'choice', prompt: 'Completa: «Bien qu’il ___ difficile, ce projet vaut le coup»', ruleRef: '«bien que» exige siempre subjuntivo (être → soit).', options: ['soit', 'est', 'sera', 'était'], accepted: ['soit'], explanationOk: 'Exacto: subjuntivo obligatorio tras «bien que».' },
        { id: 'm11-q2', type: 'choice', prompt: 'Elige el conector B2 equivalente a «no obstante / sin embargo»:', ruleRef: 'Conector formal de contraste.', options: ['néanmoins', 'puisque', 'ainsi', 'alors'], accepted: ['néanmoins'], explanationOk: 'Correcto: «néanmoins» aporta un tono preciso y culto.' },
        { id: 'm11-q3', type: 'builder', prompt: 'Construye: «Hay que matizar este punto»', ruleRef: 'Il faut + nuancer + ce + point', blocks: ['ce', 'Il faut', 'point', 'nuancer'], accepted: ['Il faut nuancer ce point'], explanationOk: 'Frase clara y precisa de registro B2.' },
      ],
      seedCards: [
        { id: 'card-m11-1', promptEs: 'Aunque sea tarde, continuamos', targetFr: "Bien qu'il soit tard, nous continuons", ruleTag: 'M11 · Subjuntivo', explanation: 'bien que + subjuntivo obligatorio.' },
        { id: 'card-m11-2', promptEs: 'En cambio, este método es muy eficaz', targetFr: 'En revanche, cette méthode est très efficace', ruleTag: 'M11 · Conectores B2', explanation: 'En revanche = por otro lado / en cambio.' },
        { id: 'card-m11-3', promptEs: 'Hay que matizar este punto', targetFr: 'Il faut nuancer ce point', ruleTag: 'M11 · Argumentación', explanation: 'nuancer = matizar un argumento.' },
      ],
    },
  ];
}

function buildReadings(): Reading[] {
  return [
    {
      id: 'read-01', level: 'A0.1', title: 'Un matin calme', titleEs: 'Una mañana tranquila', prerequisite: 'M0–M2', knownRatioPct: 92,
      summary: 'Lectura breve con artículos, être, avoir y pronunciación base. Pulsa cualquier palabra para ver cómo suena.',
      sentences: [
        { id: 'r1-s1', french: 'Bonjour, je suis Marc.', spanish: 'Hola, soy Marc.', literalEs: 'Buen día, yo soy Marc.', words: [{ surface: 'Bonjour', baseForm: 'bonjour', spanish: 'hola / buenos días', role: 'pragmatic' }, { surface: 'je', baseForm: 'je', spanish: 'yo', role: 'subject' }, { surface: 'suis', baseForm: 'être', spanish: 'soy / estoy', role: 'verb' }, { surface: 'Marc', baseForm: 'Marc', spanish: 'Marc', role: 'object' }] },
        { id: 'r1-s2', french: "C'est un matin calme.", spanish: 'Es una mañana tranquila.', literalEs: 'Esto es una mañana calma.', words: [{ surface: "C'est", baseForm: 'ce + être', spanish: 'es', role: 'verb' }, { surface: 'un', baseForm: 'un', spanish: 'un (m)', role: 'article' }, { surface: 'matin', baseForm: 'matin', spanish: 'mañana (m)', role: 'object', note: '-in vocal nasal /ɛ̃/.' }, { surface: 'calme', baseForm: 'calme', spanish: 'tranquilo/a', role: 'object' }] },
        { id: 'r1-s3', french: "J'ai un petit café et de l'eau.", spanish: 'Tengo un café pequeño y agua.', literalEs: 'Tengo un pequeño café y del agua.', words: [{ surface: "J'ai", baseForm: 'avoir', spanish: 'tengo', role: 'verb' }, { surface: 'un', baseForm: 'un', spanish: 'un', role: 'article' }, { surface: 'petit', baseForm: 'petit', spanish: 'pequeño', role: 'object', note: '«t» final muda.' }, { surface: 'café', baseForm: 'café', spanish: 'café', role: 'object' }, { surface: 'et', baseForm: 'et', spanish: 'y', role: 'connector' }, { surface: 'de', baseForm: 'de', spanish: 'algo de', role: 'article' }, { surface: "l'eau", baseForm: 'eau', spanish: 'el agua', role: 'object', note: 'eau=/o/ -> /lo/.' }] },
        { id: 'r1-s4', french: 'La maison est silencieuse.', spanish: 'La casa está silenciosa.', literalEs: 'La casa es silenciosa.', words: [{ surface: 'La', baseForm: 'la', spanish: 'la', role: 'article' }, { surface: 'maison', baseForm: 'maison', spanish: 'casa', role: 'object' }, { surface: 'est', baseForm: 'être', spanish: 'está / es', role: 'verb' }, { surface: 'silencieuse', baseForm: 'silencieux', spanish: 'silenciosa', role: 'object' }] },
      ],
    },
    {
      id: 'read-02', level: 'A0.2', title: 'Mon bureau le matin', titleEs: 'Mi escritorio por la mañana', prerequisite: 'M0–M4', knownRatioPct: 88,
      summary: 'Rutina de mañana con verbos regulares en -er y negación «ne ... pas».',
      sentences: [
        { id: 'r2-s1', french: 'Je suis étudiant et je travaille à la maison.', spanish: 'Soy estudiante y trabajo en casa.', literalEs: 'Yo soy estudiante y trabajo en la casa.', words: [{ surface: 'Je', baseForm: 'je', spanish: 'yo', role: 'subject' }, { surface: 'suis', baseForm: 'être', spanish: 'soy', role: 'verb' }, { surface: 'étudiant', baseForm: 'étudiant', spanish: 'estudiante', role: 'object' }, { surface: 'et', baseForm: 'et', spanish: 'y', role: 'connector' }, { surface: 'je', baseForm: 'je', spanish: 'yo', role: 'subject' }, { surface: 'travaille', baseForm: 'travailler', spanish: 'trabajo', role: 'verb' }, { surface: 'à', baseForm: 'à', spanish: 'en', role: 'connector' }, { surface: 'la', baseForm: 'la', spanish: 'la', role: 'article' }, { surface: 'maison', baseForm: 'maison', spanish: 'casa', role: 'object' }] },
        { id: 'r2-s2', french: "J'ai un livre et un cahier sur la table.", spanish: 'Tengo un libro y un cuaderno sobre la mesa.', literalEs: 'Tengo un libro y un cuaderno sobre la mesa.', words: [{ surface: "J'ai", baseForm: 'avoir', spanish: 'tengo', role: 'verb' }, { surface: 'un', baseForm: 'un', spanish: 'un', role: 'article' }, { surface: 'livre', baseForm: 'livre', spanish: 'libro', role: 'object' }, { surface: 'et', baseForm: 'et', spanish: 'y', role: 'connector' }, { surface: 'un', baseForm: 'un', spanish: 'un', role: 'article' }, { surface: 'cahier', baseForm: 'cahier', spanish: 'cuaderno', role: 'object' }, { surface: 'sur', baseForm: 'sur', spanish: 'sobre', role: 'connector' }, { surface: 'la', baseForm: 'la', spanish: 'la', role: 'article' }, { surface: 'table', baseForm: 'table', spanish: 'mesa', role: 'object' }] },
        { id: 'r2-s3', french: "Aujourd'hui, j'écoute de la musique douce.", spanish: 'Hoy escucho música suave.', literalEs: 'Hoy escucho de la música dulce.', words: [{ surface: "Aujourd'hui", baseForm: "aujourd'hui", spanish: 'hoy', role: 'object' }, { surface: "j'écoute", baseForm: 'écouter', spanish: 'escucho', role: 'verb' }, { surface: 'de', baseForm: 'de', spanish: 'algo de', role: 'article' }, { surface: 'la', baseForm: 'la', spanish: 'la', role: 'article' }, { surface: 'musique', baseForm: 'musique', spanish: 'música', role: 'object' }, { surface: 'douce', baseForm: 'doux', spanish: 'suave', role: 'object' }] },
        { id: 'r2-s4', french: "Je n'aime pas le bruit, mais j'aime la lecture.", spanish: 'No me gusta el ruido, pero me gusta la lectura.', literalEs: 'No amo paso el ruido, pero amo la lectura.', words: [{ surface: 'Je', baseForm: 'je', spanish: 'yo', role: 'subject' }, { surface: "n'aime", baseForm: 'aimer', spanish: 'no me gusta', role: 'negation' }, { surface: 'pas', baseForm: 'pas', spanish: '(cierra negación)', role: 'negation' }, { surface: 'le', baseForm: 'le', spanish: 'el', role: 'article' }, { surface: 'bruit', baseForm: 'bruit', spanish: 'ruido', role: 'object' }, { surface: 'mais', baseForm: 'mais', spanish: 'pero', role: 'connector' }, { surface: "j'aime", baseForm: 'aimer', spanish: 'me gusta', role: 'verb' }, { surface: 'la', baseForm: 'la', spanish: 'la', role: 'article' }, { surface: 'lecture', baseForm: 'lecture', spanish: 'lectura', role: 'object' }] },
      ],
    },
    {
      id: 'read-03', level: 'A1.1', title: 'À la boulangerie', titleEs: 'En la panadería', prerequisite: 'M0–M5', knownRatioPct: 86,
      summary: 'Diálogo cotidiano en una panadería francesa aplicando cortesía y control del ritmo.',
      sentences: [
        { id: 'r3-s1', french: "— Bonjour ! Je voudrais un pain et un croissant, s'il vous plaît.", spanish: '— ¡Buenos días! Quisiera un pan y un cruasán, por favor.', literalEs: '— Buen día, querría un pan y un cruasán, por favor.', words: [{ surface: 'Bonjour', baseForm: 'bonjour', spanish: 'buenos días', role: 'pragmatic' }, { surface: 'Je', baseForm: 'je', spanish: 'yo', role: 'subject' }, { surface: 'voudrais', baseForm: 'vouloir', spanish: 'quisiera', role: 'verb' }, { surface: 'un', baseForm: 'un', spanish: 'un', role: 'article' }, { surface: 'pain', baseForm: 'pain', spanish: 'pan', role: 'object' }, { surface: 'et', baseForm: 'et', spanish: 'y', role: 'connector' }, { surface: 'un', baseForm: 'un', spanish: 'un', role: 'article' }, { surface: 'croissant', baseForm: 'croissant', spanish: 'cruasán', role: 'object' }, { surface: "s'il", baseForm: 'si + il', spanish: 'si', role: 'pragmatic' }, { surface: 'vous', baseForm: 'vous', spanish: 'usted', role: 'pragmatic' }, { surface: 'plaît', baseForm: 'plaire', spanish: 'por favor', role: 'pragmatic' }] },
        { id: 'r3-s2', french: '— Excusez-moi, pouvez-vous répéter plus lentement ?', spanish: '— Disculpe, ¿puede repetir más despacio?', literalEs: '— Disculpe, ¿puede repetir más lentamente?', words: [{ surface: 'Excusez-moi', baseForm: 'excuser', spanish: 'disculpe', role: 'pragmatic' }, { surface: 'pouvez-vous', baseForm: 'pouvoir', spanish: '¿puede usted?', role: 'verb' }, { surface: 'répéter', baseForm: 'répéter', spanish: 'repetir', role: 'verb' }, { surface: 'plus', baseForm: 'plus', spanish: 'más', role: 'object' }, { surface: 'lentement', baseForm: 'lentement', spanish: 'despacio', role: 'object' }] },
        { id: 'r3-s3', french: "— Oui, bien sûr ! C'est trois euros.", spanish: '— ¡Sí, por supuesto! Son tres euros.', literalEs: '— Sí, bien seguro, son tres euros.', words: [{ surface: 'Oui', baseForm: 'oui', spanish: 'sí', role: 'pragmatic' }, { surface: 'bien', baseForm: 'bien', spanish: 'bien', role: 'object' }, { surface: 'sûr', baseForm: 'sûr', spanish: 'seguro', role: 'object' }, { surface: "C'est", baseForm: 'être', spanish: 'son / es', role: 'verb' }, { surface: 'trois', baseForm: 'trois', spanish: 'tres', role: 'object' }, { surface: 'euros', baseForm: 'euro', spanish: 'euros', role: 'object' }] },
        { id: 'r3-s4', french: '— Merci beaucoup, bonne journée !', spanish: '— Muchas gracias, ¡que tenga un buen día!', literalEs: '— Muchas gracias, buena jornada.', words: [{ surface: 'Merci', baseForm: 'merci', spanish: 'gracias', role: 'pragmatic' }, { surface: 'beaucoup', baseForm: 'beaucoup', spanish: 'mucho', role: 'object' }, { surface: 'bonne', baseForm: 'bon', spanish: 'buena', role: 'object' }, { surface: 'journée', baseForm: 'journée', spanish: 'día / jornada', role: 'pragmatic' }] },
      ],
    },
    {
      id: 'read-04', level: 'A1.2', title: 'Une langue claire', titleEs: 'Un idioma claro', prerequisite: 'M0–M6', knownRatioPct: 85,
      summary: 'Lectura A1 conectando causas, contraste y futuro cercano.',
      sentences: [
        { id: 'r4-s1', french: 'Je vais apprendre le français étape par étape.', spanish: 'Voy a aprender francés paso a paso.', literalEs: 'Voy aprender el francés etapa por etapa.', words: [{ surface: 'Je', baseForm: 'je', spanish: 'yo', role: 'subject' }, { surface: 'vais', baseForm: 'aller', spanish: 'voy', role: 'verb' }, { surface: 'apprendre', baseForm: 'apprendre', spanish: 'aprender', role: 'verb' }, { surface: 'le', baseForm: 'le', spanish: 'el', role: 'article' }, { surface: 'français', baseForm: 'français', spanish: 'francés', role: 'object' }, { surface: 'étape', baseForm: 'étape', spanish: 'paso / etapa', role: 'object' }, { surface: 'par', baseForm: 'par', spanish: 'por', role: 'connector' }, { surface: 'étape', baseForm: 'étape', spanish: 'paso / etapa', role: 'object' }] },
        { id: 'r4-s2', french: 'Une langue a des règles claires, comme la musique.', spanish: 'Un idioma tiene reglas claras, como la música.', literalEs: 'Una lengua tiene reglas claras, como la música.', words: [{ surface: 'Une', baseForm: 'une', spanish: 'una', role: 'article' }, { surface: 'langue', baseForm: 'langue', spanish: 'idioma', role: 'object' }, { surface: 'a', baseForm: 'avoir', spanish: 'tiene', role: 'verb' }, { surface: 'des', baseForm: 'des', spanish: 'unas', role: 'article' }, { surface: 'règles', baseForm: 'règle', spanish: 'reglas', role: 'object' }, { surface: 'claires', baseForm: 'clair', spanish: 'claras', role: 'object' }, { surface: 'comme', baseForm: 'comme', spanish: 'como', role: 'connector' }, { surface: 'la', baseForm: 'la', spanish: 'la', role: 'article' }, { surface: 'musique', baseForm: 'musique', spanish: 'música', role: 'object' }] },
        { id: 'r4-s3', french: 'Je pratique quinze minutes par jour parce que la régularité fonctionne.', spanish: 'Practico quince minutos al día porque la regularidad funciona.', literalEs: 'Practico quince minutos por día porque la regularidad funciona.', words: [{ surface: 'Je', baseForm: 'je', spanish: 'yo', role: 'subject' }, { surface: 'pratique', baseForm: 'pratiquer', spanish: 'practico', role: 'verb' }, { surface: 'quinze', baseForm: 'quinze', spanish: 'quince', role: 'object' }, { surface: 'minutes', baseForm: 'minute', spanish: 'minutos', role: 'object' }, { surface: 'par', baseForm: 'par', spanish: 'por / al', role: 'connector' }, { surface: 'jour', baseForm: 'jour', spanish: 'día', role: 'object' }, { surface: 'parce', baseForm: 'parce que', spanish: 'por-', role: 'connector' }, { surface: 'que', baseForm: 'parce que', spanish: '-que', role: 'connector' }, { surface: 'la', baseForm: 'la', spanish: 'la', role: 'article' }, { surface: 'régularité', baseForm: 'régularité', spanish: 'regularidad', role: 'object' }, { surface: 'fonctionne', baseForm: 'fonctionner', spanish: 'funciona', role: 'verb' }] },
      ],
    },
    {
      id: 'read-05', level: 'A2.1', title: 'Un week-end à Lyon', titleEs: 'Un fin de semana en Lyon', prerequisite: 'M7–M8', knownRatioPct: 84,
      summary: 'Relato breve en pasado combinando passé composé (eventos) e imparfait (ambiente).',
      sentences: [
        { id: 'r5-s1', french: 'Samedi dernier, je suis allé à Lyon avec un ami.', spanish: 'El sábado pasado fui a Lyon con un amigo.', literalEs: 'Sábado último, yo soy ido a Lyon con un amigo.', words: [{ surface: 'Samedi', baseForm: 'samedi', spanish: 'sábado', role: 'object' }, { surface: 'dernier', baseForm: 'dernier', spanish: 'pasado', role: 'object' }, { surface: 'je', baseForm: 'je', spanish: 'yo', role: 'subject' }, { surface: 'suis allé', baseForm: 'aller', spanish: 'fui', role: 'verb', note: 'Passé composé con être.' }, { surface: 'à Lyon', baseForm: 'Lyon', spanish: 'a Lyon', role: 'object' }, { surface: 'avec', baseForm: 'avec', spanish: 'con', role: 'connector' }, { surface: 'un ami', baseForm: 'ami', spanish: 'un amigo', role: 'object' }] },
        { id: 'r5-s2', french: 'Il faisait très beau et les rues étaient calmes.', spanish: 'Hacía muy buen tiempo y las calles estaban tranquilas.', literalEs: 'Hacía muy bello y las calles eran calmas.', words: [{ surface: 'Il faisait', baseForm: 'faire', spanish: 'hacía', role: 'verb', note: 'Imparfait para el clima.' }, { surface: 'très beau', baseForm: 'beau', spanish: 'muy bueno', role: 'object' }, { surface: 'et', baseForm: 'et', spanish: 'y', role: 'connector' }, { surface: 'les rues', baseForm: 'rue', spanish: 'las calles', role: 'subject' }, { surface: 'étaient', baseForm: 'être', spanish: 'estaban', role: 'verb' }, { surface: 'calmes', baseForm: 'calme', spanish: 'tranquilas', role: 'object' }] },
        { id: 'r5-s3', french: "Nous avons visité un quartier ancien et nous avons dîné en terrasse.", spanish: 'Visitamos un barrio antiguo y cenamos en una terraza.', literalEs: 'Hemos visitado un barrio antiguo y hemos cenado en terraza.', words: [{ surface: 'Nous avons visité', baseForm: 'visiter', spanish: 'visitamos', role: 'verb' }, { surface: 'un quartier', baseForm: 'quartier', spanish: 'un barrio', role: 'object' }, { surface: 'ancien', baseForm: 'ancien', spanish: 'antiguo', role: 'object' }, { surface: 'et', baseForm: 'et', spanish: 'y', role: 'connector' }, { surface: 'nous avons dîné', baseForm: 'dîner', spanish: 'cenamos', role: 'verb' }, { surface: 'en terrasse', baseForm: 'terrasse', spanish: 'en la terraza', role: 'object' }] },
      ],
    },
    {
      id: 'read-06', level: 'B1.1', title: 'Le télétravail au quotidien', titleEs: 'El teletrabajo en el día a día', prerequisite: 'M9–M10', knownRatioPct: 82,
      summary: 'Reflexión B1 con pronombres en/y, futuro e hipótesis realista.',
      sentences: [
        { id: 'r6-s1', french: "Depuis deux ans, je travaille de chez moi et j'en suis ravi.", spanish: 'Desde hace dos años trabajo desde casa y estoy encantado con ello.', literalEs: 'Desde dos años, trabajo de casa mía y de-ello soy encantado.', words: [{ surface: 'Depuis', baseForm: 'depuis', spanish: 'desde hace', role: 'connector' }, { surface: 'deux ans', baseForm: 'an', spanish: 'dos años', role: 'object' }, { surface: 'je travaille', baseForm: 'travailler', spanish: 'trabajo', role: 'verb' }, { surface: 'chez moi', baseForm: 'chez', spanish: 'mi casa', role: 'object' }, { surface: "j'en suis", baseForm: 'en + être', spanish: 'estoy (de ello)', role: 'verb', note: '«en» evita repetir la situación.' }, { surface: 'ravi', baseForm: 'ravi', spanish: 'encantado', role: 'object' }] },
        { id: 'r6-s2', french: "Si j'avais plus d'espace, j'installerais un grand bureau près de la fenêtre.", spanish: 'Si tuviera más espacio, instalaría un escritorio grande junto a la ventana.', literalEs: 'Si yo tenía más de espacio, instalaría un gran escritorio cerca de la ventana.', words: [{ surface: "Si j'avais", baseForm: 'avoir', spanish: 'si tuviera', role: 'connector', note: 'si + imparfait.' }, { surface: 'plus d’espace', baseForm: 'espace', spanish: 'más espacio', role: 'object' }, { surface: "j'installerais", baseForm: 'installer', spanish: 'instalaría', role: 'verb', note: 'Condicional presente.' }, { surface: 'un grand bureau', baseForm: 'bureau', spanish: 'un escritorio grande', role: 'object' }, { surface: 'près de', baseForm: 'près de', spanish: 'cerca de', role: 'connector' }, { surface: 'la fenêtre', baseForm: 'fenêtre', spanish: 'la ventana', role: 'object' }] },
      ],
    },
    {
      id: 'read-07', level: 'B2.1', title: 'Repenser nos villes durables', titleEs: 'Repensar nuestras ciudades sostenibles', prerequisite: 'M11', knownRatioPct: 80,
      summary: 'Texto argumentativo B2 con subjuntivo, concesión y matices.',
      sentences: [
        { id: 'r7-s1', french: "Bien qu'un changement prenne du temps, il faut réduire le gaspillage.", spanish: 'Aunque un cambio lleve tiempo, es necesario reducir el desperdicio.', literalEs: 'Bien que un cambio tome del tiempo, hace falta reducir el derroche.', words: [{ surface: "Bien qu'", baseForm: 'bien que', spanish: 'aunque', role: 'connector', note: 'Exige siempre subjuntivo.' }, { surface: 'un changement', baseForm: 'changement', spanish: 'un cambio', role: 'subject' }, { surface: 'prenne', baseForm: 'prendre', spanish: 'lleve / tome', role: 'verb', note: 'Subjuntivo de prendre.' }, { surface: 'du temps', baseForm: 'temps', spanish: 'tiempo', role: 'object' }, { surface: 'il faut', baseForm: 'falloir', spanish: 'hay que / es necesario', role: 'verb' }, { surface: 'réduire', baseForm: 'réduire', spanish: 'reducir', role: 'verb' }, { surface: 'le gaspillage', baseForm: 'gaspillage', spanish: 'el desperdicio', role: 'object' }] },
        { id: 'r7-s2', french: "En revanche, la mobilité douce offre une qualité de vie durable.", spanish: 'En cambio, la movilidad sostenible ofrece una calidad de vida duradera.', literalEs: 'En revancha, la movilidad dulce ofrece una calidad de vida durable.', words: [{ surface: 'En revanche', baseForm: 'en revanche', spanish: 'en cambio', role: 'connector' }, { surface: 'la mobilité douce', baseForm: 'mobilité douce', spanish: 'la movilidad sostenible', role: 'subject' }, { surface: 'offre', baseForm: 'offrir', spanish: 'ofrece', role: 'verb' }, { surface: 'une qualité', baseForm: 'qualité', spanish: 'una calidad', role: 'object' }, { surface: 'durable', baseForm: 'durable', spanish: 'sostenible / duradera', role: 'object' }] },
      ],
    },
  ];
}
