// Deterministic Grapheme-to-Phoneme (G2P) engine for French tailored to Spanish speakers.

export type RuleCategory =
  | 'vowel'
  | 'nasal'
  | 'digraph'
  | 'consonant'
  | 'silent'
  | 'liaison'
  | 'interference';

export interface PhonemeToken {
  grapheme: string;
  ipa: string;
  category: RuleCategory;
  silent: boolean;
  ruleCode: string;
  ruleTitle: string;
  explanation: string;
  spanishTrap?: string;
  approxSpanish?: string;
}

export interface WordAnalysis {
  word: string;
  normalized: string;
  ipa: string;
  tokens: PhonemeToken[];
  liaisonWith?: string;
  liaisonIpa?: string;
  trapsCount: number;
  silentCount: number;
}

export interface PhraseAnalysis {
  input: string;
  fullIpa: string;
  words: WordAnalysis[];
  rulesUsed: string[];
  traps: string[];
}

const VOWELS = new Set([
  'a', 'e', 'i', 'o', 'u', 'y',
  'à', 'â', 'ä', 'é', 'è', 'ê', 'ë',
  'î', 'ï', 'ô', 'ö', 'ù', 'û', 'ü', 'œ',
]);

const FRONT_VOWELS = new Set(['e', 'i', 'y', 'é', 'è', 'ê', 'ë', 'î', 'ï']);

const LEXICAL_OVERRIDES: Record<string, PhonemeToken[]> = {
  est: [
    { grapheme: 'est', ipa: 'ɛ', category: 'digraph', silent: false, ruleCode: 'EXC_ETRE_EST', ruleTitle: 'Verbo être (3.ª persona)', explanation: 'Forma verbal «est» (es/está): tanto «s» como «t» son mudas; suena como «e» abierta.', approxSpanish: 'e abierta' },
  ],
  es: [
    { grapheme: 'es', ipa: 'ɛ', category: 'digraph', silent: false, ruleCode: 'EXC_ETRE_ES', ruleTitle: 'Verbo être (2.ª persona)', explanation: 'Forma verbal «es» (eres/estás): la «s» final es muda.', approxSpanish: 'e abierta' },
  ],
  et: [
    { grapheme: 'et', ipa: 'e', category: 'digraph', silent: false, ruleCode: 'EXC_CONJ_ET', ruleTitle: 'Conjunción «et» (y)', explanation: 'La conjunción «et» siempre suena /e/ cerrada y nunca se enlaza con la palabra siguiente.', approxSpanish: 'e cerrada' },
  ],
  les: [
    { grapheme: 'l', ipa: 'l', category: 'consonant', silent: false, ruleCode: 'CONS_L', ruleTitle: 'Consonante L', explanation: 'Se pronuncia igual que en español.', approxSpanish: 'l' },
    { grapheme: 'es', ipa: 'e', category: 'digraph', silent: false, ruleCode: 'MONO_ES', ruleTitle: 'Monosílabo en -es', explanation: 'En palabras cortas como les, des, mes, tes, ses, ces, -es suena /e/ y la «s» es muda.', approxSpanish: 'e' },
  ],
  des: [
    { grapheme: 'd', ipa: 'd', category: 'consonant', silent: false, ruleCode: 'CONS_D', ruleTitle: 'Consonante D', explanation: 'Sonido /d/.', approxSpanish: 'd' },
    { grapheme: 'es', ipa: 'e', category: 'digraph', silent: false, ruleCode: 'MONO_ES', ruleTitle: 'Monosílabo en -es', explanation: 'En palabras cortas como les, des, mes, tes, ses, ces, -es suena /e/.', approxSpanish: 'e' },
  ],
  mes: [
    { grapheme: 'm', ipa: 'm', category: 'consonant', silent: false, ruleCode: 'CONS_M', ruleTitle: 'Consonante M', explanation: 'Igual que en español.', approxSpanish: 'm' },
    { grapheme: 'es', ipa: 'e', category: 'digraph', silent: false, ruleCode: 'MONO_ES', ruleTitle: 'Monosílabo en -es', explanation: 'En posesivos (mes, tes, ses), -es suena /e/.', approxSpanish: 'e' },
  ],
  tes: [
    { grapheme: 't', ipa: 't', category: 'consonant', silent: false, ruleCode: 'CONS_T', ruleTitle: 'Consonante T', explanation: 'Igual que en español.', approxSpanish: 't' },
    { grapheme: 'es', ipa: 'e', category: 'digraph', silent: false, ruleCode: 'MONO_ES', ruleTitle: 'Monosílabo en -es', explanation: 'En posesivos (mes, tes, ses), -es suena /e/.', approxSpanish: 'e' },
  ],
  ses: [
    { grapheme: 's', ipa: 's', category: 'consonant', silent: false, ruleCode: 'CONS_S', ruleTitle: 'S inicial', explanation: 'Al inicio de palabra suena /s/.', approxSpanish: 's' },
    { grapheme: 'es', ipa: 'e', category: 'digraph', silent: false, ruleCode: 'MONO_ES', ruleTitle: 'Monosílabo en -es', explanation: 'En posesivos, -es suena /e/.', approxSpanish: 'e' },
  ],
  ces: [
    { grapheme: 'c', ipa: 's', category: 'consonant', silent: false, ruleCode: 'SOFT_C', ruleTitle: 'C suave ante e/i', explanation: 'Ante e, i, y la «c» suena /s/.', approxSpanish: 's' },
    { grapheme: 'es', ipa: 'e', category: 'digraph', silent: false, ruleCode: 'MONO_ES', ruleTitle: 'Monosílabo en -es', explanation: 'Demostrativo: suena /e/.', approxSpanish: 'e' },
  ],
  un: [
    { grapheme: 'un', ipa: 'œ̃', category: 'nasal', silent: false, ruleCode: 'NASAL_UN', ruleTitle: 'Vocal nasal UN', explanation: 'Vocal nasal suave. La «n» no se pronuncia salvo al enlazar con vocal.', spanishTrap: 'No pronuncies la «n» final ni la «u» española.', approxSpanish: 'en nasal con labios algo redondeados' },
  ],
  une: [
    { grapheme: 'u', ipa: 'y', category: 'interference', silent: false, ruleCode: 'VOWEL_U_FR', ruleTitle: 'Vocal francesa U (/y/)', explanation: 'La «e» final rompe la nasal: la «u» es oral (/y/) y la «n» sí se pronuncia.', spanishTrap: 'Lengua de «i» + labios de «u». Nunca suena como la «u» española.', approxSpanish: 'i con labios de u' },
    { grapheme: 'n', ipa: 'n', category: 'consonant', silent: false, ruleCode: 'NASAL_BROKEN', ruleTitle: 'Nasal rota por vocal', explanation: 'Como después viene «e», la «n» vuelve a sonar normal.', approxSpanish: 'n' },
    { grapheme: 'e', ipa: '', category: 'silent', silent: true, ruleCode: 'SILENT_E_FINAL', ruleTitle: 'E final muda', explanation: 'No suena, pero hace sonar la «n» anterior.', approxSpanish: '(muda)' },
  ],
  monsieur: [
    { grapheme: 'm', ipa: 'm', category: 'consonant', silent: false, ruleCode: 'CONS_M', ruleTitle: 'Consonante M', explanation: 'Consonante inicial.', approxSpanish: 'm' },
    { grapheme: 'on', ipa: 'ə', category: 'vowel', silent: false, ruleCode: 'EXC_MONSIEUR', ruleTitle: 'Excepción: monsieur', explanation: 'En «monsieur», «mon-» se reduce a /mə/.', approxSpanish: 'e neutra' },
    { grapheme: 's', ipa: 's', category: 'consonant', silent: false, ruleCode: 'CONS_S', ruleTitle: 'Consonante S', explanation: 'Sorda /s/.', approxSpanish: 's' },
    { grapheme: 'ieu', ipa: 'jø', category: 'digraph', silent: false, ruleCode: 'EXC_MONSIEUR_END', ruleTitle: 'Terminación -sieur', explanation: 'Suena /jø/ y la «r» final es muda.', approxSpanish: 'yeu' },
    { grapheme: 'r', ipa: '', category: 'silent', silent: true, ruleCode: 'EXC_SILENT_R', ruleTitle: 'R muda (excepción)', explanation: 'En «monsieur» la «r» final no se pronuncia.', approxSpanish: '(muda)' },
  ],
  femme: [
    { grapheme: 'f', ipa: 'f', category: 'consonant', silent: false, ruleCode: 'CONS_F', ruleTitle: 'Consonante F', explanation: 'Igual que en español.', approxSpanish: 'f' },
    { grapheme: 'e', ipa: 'a', category: 'vowel', silent: false, ruleCode: 'EXC_FEMME', ruleTitle: 'Excepción: femme', explanation: 'En «femme» se pronuncia /fam/, no nasal.', approxSpanish: 'a' },
    { grapheme: 'mm', ipa: 'm', category: 'consonant', silent: false, ruleCode: 'DOUBLE_CONS', ruleTitle: 'Consonante doble', explanation: 'Dos consonantes iguales suenan como una sola y rompen la nasal.', approxSpanish: 'm' },
    { grapheme: 'e', ipa: '', category: 'silent', silent: true, ruleCode: 'SILENT_E_FINAL', ruleTitle: 'E final muda', explanation: 'Muda al final de palabra.', approxSpanish: '(muda)' },
  ],
  sept: [
    { grapheme: 's', ipa: 's', category: 'consonant', silent: false, ruleCode: 'CONS_S', ruleTitle: 'Consonante S', explanation: 'S inicial.', approxSpanish: 's' },
    { grapheme: 'e', ipa: 'ɛ', category: 'vowel', silent: false, ruleCode: 'OPEN_E', ruleTitle: 'E en sílaba cerrada', explanation: 'Suena /ɛ/ abierta.', approxSpanish: 'e' },
    { grapheme: 'p', ipa: '', category: 'silent', silent: true, ruleCode: 'EXC_SEPT_P', ruleTitle: 'P muda en sept', explanation: 'La «p» nunca se pronuncia.', approxSpanish: '(muda)' },
    { grapheme: 't', ipa: 't', category: 'consonant', silent: false, ruleCode: 'EXC_SEPT_T', ruleTitle: 'T pronunciada en sept', explanation: 'En el número «sept», la «t» final sí suena.', approxSpanish: 't' },
  ],
  avec: [
    { grapheme: 'a', ipa: 'a', category: 'vowel', silent: false, ruleCode: 'VOWEL_A', ruleTitle: 'Vocal A', explanation: 'Igual que en español.', approxSpanish: 'a' },
    { grapheme: 'v', ipa: 'v', category: 'interference', silent: false, ruleCode: 'CONS_V', ruleTitle: 'V labiodental', explanation: 'Dientes superiores sobre el labio inferior con vibración.', spanishTrap: 'En francés V (/v/) y B (/b/) suenan distinto.', approxSpanish: 'v vibrante' },
    { grapheme: 'e', ipa: 'ɛ', category: 'vowel', silent: false, ruleCode: 'OPEN_E', ruleTitle: 'E en sílaba cerrada', explanation: 'Suena /ɛ/.', approxSpanish: 'e' },
    { grapheme: 'c', ipa: 'k', category: 'consonant', silent: false, ruleCode: 'CAREFUL_FINAL', ruleTitle: 'Consonante final CaReFuL', explanation: 'La «c» pertenece a C-R-F-L, así que sí suena al final.', approxSpanish: 'k' },
  ],
  bonjour: [
    { grapheme: 'b', ipa: 'b', category: 'consonant', silent: false, ruleCode: 'CONS_B', ruleTitle: 'Consonante B', explanation: 'Igual que en español.', approxSpanish: 'b' },
    { grapheme: 'on', ipa: 'ɔ̃', category: 'nasal', silent: false, ruleCode: 'NASAL_ON', ruleTitle: 'Vocal nasal ON', explanation: 'O + N ante consonante: suena nasal y la «n» desaparece.', spanishTrap: 'No toques el paladar con la lengua para hacer una «n».', approxSpanish: 'o nasal' },
    { grapheme: 'j', ipa: 'ʒ', category: 'interference', silent: false, ruleCode: 'CONS_J', ruleTitle: 'Consonante J (/ʒ/)', explanation: 'Suave y sonora (como una «y/ll» vibrante).', spanishTrap: 'Nunca la pronuncies como la «j» fuerte española.', approxSpanish: 'll/y suave vibrante' },
    { grapheme: 'ou', ipa: 'u', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_OU', ruleTitle: 'Grupo OU = /u/', explanation: 'Suena exactamente como la «u» española.', approxSpanish: 'u española' },
    { grapheme: 'r', ipa: 'ʁ', category: 'interference', silent: false, ruleCode: 'CAREFUL_R', ruleTitle: 'R final suave (CaReFuL)', explanation: 'La «r» está en C-R-F-L, así que suena al final, suave en la garganta.', spanishTrap: 'No vibres la punta de la lengua como en español.', approxSpanish: 'r suave en garganta' },
  ],
  merci: [
    { grapheme: 'm', ipa: 'm', category: 'consonant', silent: false, ruleCode: 'CONS_M', ruleTitle: 'Consonante M', explanation: 'Igual que en español.', approxSpanish: 'm' },
    { grapheme: 'e', ipa: 'ɛ', category: 'vowel', silent: false, ruleCode: 'OPEN_E', ruleTitle: 'E abierta', explanation: 'Suena /ɛ/ abierta.', approxSpanish: 'e' },
    { grapheme: 'r', ipa: 'ʁ', category: 'interference', silent: false, ruleCode: 'CONS_R', ruleTitle: 'R francesa (/ʁ/)', explanation: 'Articulada suave en la garganta.', spanishTrap: 'Evita la erre española vibrante.', approxSpanish: 'r suave' },
    { grapheme: 'c', ipa: 's', category: 'consonant', silent: false, ruleCode: 'SOFT_C', ruleTitle: 'C ante E/I/Y -> /s/', explanation: 'Delante de «i», la «c» siempre es /s/.', approxSpanish: 's' },
    { grapheme: 'i', ipa: 'i', category: 'vowel', silent: false, ruleCode: 'VOWEL_I', ruleTitle: 'Vocal I', explanation: 'Igual que en español.', approxSpanish: 'i' },
  ],
  beaucoup: [
    { grapheme: 'b', ipa: 'b', category: 'consonant', silent: false, ruleCode: 'CONS_B', ruleTitle: 'Consonante B', explanation: 'Igual que en español.', approxSpanish: 'b' },
    { grapheme: 'eau', ipa: 'o', category: 'digraph', silent: false, ruleCode: 'TRIGRAPH_EAU', ruleTitle: 'Grupo EAU = /o/', explanation: 'Las tres letras «e-a-u» forman un solo sonido: /o/.', spanishTrap: 'No separes las vocales: todo «eau» suena /o/.', approxSpanish: 'o' },
    { grapheme: 'c', ipa: 'k', category: 'consonant', silent: false, ruleCode: 'HARD_C', ruleTitle: 'C ante A/O/U -> /k/', explanation: 'Delante de «o» suena /k/.', approxSpanish: 'k' },
    { grapheme: 'ou', ipa: 'u', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_OU', ruleTitle: 'Grupo OU = /u/', explanation: 'Suena como la «u» española.', approxSpanish: 'u española' },
    { grapheme: 'p', ipa: '', category: 'silent', silent: true, ruleCode: 'SILENT_FINAL', ruleTitle: 'Consonante final muda', explanation: 'La «p» no está en C-R-F-L, así que es muda.', approxSpanish: '(muda)' },
  ],
  plus: [
    { grapheme: 'p', ipa: 'p', category: 'consonant', silent: false, ruleCode: 'CONS_P', ruleTitle: 'Consonante P', explanation: 'Igual que en español.', approxSpanish: 'p' },
    { grapheme: 'l', ipa: 'l', category: 'consonant', silent: false, ruleCode: 'CONS_L', ruleTitle: 'Consonante L', explanation: 'Igual que en español.', approxSpanish: 'l' },
    { grapheme: 'u', ipa: 'y', category: 'interference', silent: false, ruleCode: 'VOWEL_U_FR', ruleTitle: 'Vocal francesa U (/y/)', explanation: 'Lengua de «i» con labios de «u».', spanishTrap: 'No es la «u» española.', approxSpanish: 'i con labios de u' },
    { grapheme: 's', ipa: '', category: 'silent', silent: true, ruleCode: 'SILENT_FINAL', ruleTitle: 'S final muda', explanation: 'Delante de consonante o en negación no se pronuncia.', approxSpanish: '(muda)' },
  ],
  'très': [
    { grapheme: 't', ipa: 't', category: 'consonant', silent: false, ruleCode: 'CONS_T', ruleTitle: 'Consonante T', explanation: 'Igual que en español.', approxSpanish: 't' },
    { grapheme: 'r', ipa: 'ʁ', category: 'interference', silent: false, ruleCode: 'CONS_R', ruleTitle: 'R francesa (/ʁ/)', explanation: 'R suave en garganta.', spanishTrap: 'Sin vibración en la punta de la lengua.', approxSpanish: 'r suave' },
    { grapheme: 'è', ipa: 'ɛ', category: 'vowel', silent: false, ruleCode: 'GRAVE_E', ruleTitle: 'È abierta = /ɛ/', explanation: 'El acento grave abre la «e» a /ɛ/.', approxSpanish: 'e abierta' },
    { grapheme: 's', ipa: '', category: 'silent', silent: true, ruleCode: 'SILENT_FINAL', ruleTitle: 'S final muda', explanation: 'No suena sola, salvo en enlace /z/ ante vocal.', approxSpanish: '(muda)' },
  ],
  bien: [
    { grapheme: 'b', ipa: 'b', category: 'consonant', silent: false, ruleCode: 'CONS_B', ruleTitle: 'Consonante B', explanation: 'Igual que en español.', approxSpanish: 'b' },
    { grapheme: 'ien', ipa: 'jɛ̃', category: 'nasal', silent: false, ruleCode: 'TRIGRAPH_IEN', ruleTitle: 'Grupo IEN = /jɛ̃/', explanation: 'En final de palabra «ien» suena /jɛ̃/ en una sílaba.', spanishTrap: 'No suena «bi-en» en dos sílabas.', approxSpanish: 'yen nasal' },
  ],
  rien: [
    { grapheme: 'r', ipa: 'ʁ', category: 'interference', silent: false, ruleCode: 'CONS_R', ruleTitle: 'R francesa (/ʁ/)', explanation: 'R en garganta.', approxSpanish: 'r suave' },
    { grapheme: 'ien', ipa: 'jɛ̃', category: 'nasal', silent: false, ruleCode: 'TRIGRAPH_IEN', ruleTitle: 'Grupo IEN = /jɛ̃/', explanation: 'Suena /jɛ̃/.', approxSpanish: 'yen nasal' },
  ],
  temps: [
    { grapheme: 't', ipa: 't', category: 'consonant', silent: false, ruleCode: 'CONS_T', ruleTitle: 'Consonante T', explanation: 'Igual que en español.', approxSpanish: 't' },
    { grapheme: 'em', ipa: 'ɑ̃', category: 'nasal', silent: false, ruleCode: 'NASAL_AN', ruleTitle: 'Vocal nasal EM = /ɑ̃/', explanation: 'E + M ante consonante suena nasal /ɑ̃/.', approxSpanish: 'a nasal' },
    { grapheme: 'ps', ipa: '', category: 'silent', silent: true, ruleCode: 'SILENT_FINAL_CLUSTER', ruleTitle: 'Final mudo -ps', explanation: 'Ni «p» ni «s» están en C-R-F-L.', approxSpanish: '(mudas)' },
  ],
  suis: [
    { grapheme: 's', ipa: 's', category: 'consonant', silent: false, ruleCode: 'CONS_S', ruleTitle: 'S inicial', explanation: 'Sorda /s/.', approxSpanish: 's' },
    { grapheme: 'ui', ipa: 'ɥi', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_UI', ruleTitle: 'Grupo UI = /ɥi/', explanation: 'Deslizamiento rápido /ɥi/ en una sola sílaba.', spanishTrap: 'Redondea los labios antes de deslizar a «i».', approxSpanish: 'ui rápida' },
    { grapheme: 's', ipa: '', category: 'silent', silent: true, ruleCode: 'SILENT_FINAL', ruleTitle: 'S final muda', explanation: 'La «s» final no suena.', approxSpanish: '(muda)' },
  ],
  eau: [
    { grapheme: 'eau', ipa: 'o', category: 'digraph', silent: false, ruleCode: 'TRIGRAPH_EAU', ruleTitle: 'Grupo EAU = /o/', explanation: 'Tres letras escritas, un solo sonido /o/.', spanishTrap: 'No pronuncies tres vocales.', approxSpanish: 'o' },
  ],
  oui: [
    { grapheme: 'oui', ipa: 'wi', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_OUI', ruleTitle: 'Grupo OUI = /wi/', explanation: 'Suena /wi/ en un solo golpe de voz.', approxSpanish: 'ui' },
  ],
  "aujourd'hui": [
    { grapheme: 'au', ipa: 'o', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_AU', ruleTitle: 'Grupo AU = /o/', explanation: 'Siempre suena /o/.', approxSpanish: 'o' },
    { grapheme: 'j', ipa: 'ʒ', category: 'interference', silent: false, ruleCode: 'CONS_J', ruleTitle: 'Consonante J (/ʒ/)', explanation: 'Sonora suave.', spanishTrap: 'Nunca como la «j» española.', approxSpanish: 'll suave' },
    { grapheme: 'ou', ipa: 'u', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_OU', ruleTitle: 'Grupo OU = /u/', explanation: 'Suena como la «u» española.', approxSpanish: 'u' },
    { grapheme: 'r', ipa: 'ʁ', category: 'interference', silent: false, ruleCode: 'CONS_R', ruleTitle: 'R francesa', explanation: 'R suave en garganta.', approxSpanish: 'r suave' },
    { grapheme: "d'", ipa: 'd', category: 'consonant', silent: false, ruleCode: 'ELISION', ruleTitle: "Contracción d'", explanation: 'Consonante /d/ enlazada a la sílaba siguiente.', approxSpanish: 'd' },
    { grapheme: 'h', ipa: '', category: 'silent', silent: true, ruleCode: 'SILENT_H', ruleTitle: 'H siempre muda', explanation: 'La «h» nunca suena en francés.', approxSpanish: '(muda)' },
    { grapheme: 'ui', ipa: 'ɥi', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_UI', ruleTitle: 'Grupo UI = /ɥi/', explanation: 'Deslizamiento rápido /ɥi/.', approxSpanish: 'ui rápida' },
  ],
};

const PRONOUNCED_FINAL_ER = new Set(['mer', 'fer', 'cher', 'hier', 'hiver', 'super', 'fier', 'vers']);

const NASAL_ENT_WORDS = new Set([
  'vent', 'dent', 'cent', 'lent', 'gent', 'parent', 'client', 'accent', 'content', 'présent',
  'souvent', 'argent', 'moment', 'comment', 'patient', 'différent', 'excellent', 'important',
  'devant', 'pendant', 'enfant', 'appartement', 'bâtiment',
]);

const LATERAL_ILL_WORDS = new Set(['ville', 'mille', 'tranquille', 'village', 'million', 'milliard']);

const LIAISON_TRIGGERS: Record<string, string> = {
  les: 'z', des: 'z', mes: 'z', tes: 'z', ses: 'z', ces: 'z', nos: 'z', vos: 'z', leurs: 'z',
  nous: 'z', vous: 'z', ils: 'z', elles: 'z', aux: 'z', deux: 'z', trois: 'z', six: 'z', dix: 'z',
  'très': 'z', plus: 'z', dans: 'z', sans: 'z', chez: 'z', sous: 'z', petits: 'z', grands: 'z',
  un: 'n', mon: 'n', ton: 'n', son: 'n', en: 'n', on: 'n', bien: 'n', bon: 'n',
  est: 't', sont: 't', "c'est": 't', tout: 't', petit: 't', grand: 't', quand: 't',
};

export function compilePhrase(input: string): PhraseAnalysis {
  const cleaned = input.trim();
  if (!cleaned) {
    return { input, fullIpa: '', words: [], rulesUsed: [], traps: [] };
  }

  const rawWords = tokenizeWords(cleaned);
  const analyses = rawWords.map((rw) => compileWord(rw));

  for (let i = 0; i < analyses.length - 1; i++) {
    const curr = analyses[i].normalized;
    const next = analyses[i + 1].normalized;
    const liaisonSound = LIAISON_TRIGGERS[curr];
    if (liaisonSound && startsWithVowelOrSilentH(next)) {
      analyses[i].liaisonWith = analyses[i + 1].word;
      analyses[i].liaisonIpa = liaisonSound;
    }
  }

  const ipaParts: string[] = [];
  const rulesList: string[] = [];
  const trapsList: string[] = [];

  for (const wa of analyses) {
    if (wa.ipa || wa.liaisonIpa) {
      ipaParts.push(wa.liaisonIpa ? `${wa.ipa}‿${wa.liaisonIpa}` : wa.ipa);
    }
    for (const tok of wa.tokens) {
      if (tok.ruleTitle && !rulesList.includes(tok.ruleTitle)) {
        rulesList.push(tok.ruleTitle);
      }
      if (tok.spanishTrap && !trapsList.includes(tok.spanishTrap)) {
        trapsList.push(tok.spanishTrap);
      }
    }
  }

  return {
    input: cleaned,
    fullIpa: `/${ipaParts.join(' ')}/`,
    words: analyses,
    rulesUsed: rulesList,
    traps: trapsList,
  };
}

export function compileWord(word: string): WordAnalysis {
  const norm = word
    .toLowerCase()
    .replace(/^[.,!?;:«»"()—–]+|[.,!?;:«»"()—–]+$/g, '')
    .replace(/’/g, "'");
  if (!norm) {
    return { word, normalized: '', ipa: '', tokens: [], trapsCount: 0, silentCount: 0 };
  }

  if (LEXICAL_OVERRIDES[norm]) {
    return finalizeWord(word, norm, LEXICAL_OVERRIDES[norm].map((t) => ({ ...t })));
  }

  let prefixTokens: PhonemeToken[] = [];
  let rest = norm;
  const apIdx = norm.indexOf("'");
  if (apIdx > 0 && apIdx <= 2) {
    const prefix = norm.slice(0, apIdx + 1);
    rest = norm.slice(apIdx + 1);
    prefixTokens = compileElidedPrefix(prefix);
  }

  const coreTokens = LEXICAL_OVERRIDES[rest]
    ? LEXICAL_OVERRIDES[rest].map((t) => ({ ...t }))
    : compileRunes(rest);

  return finalizeWord(word, norm, [...prefixTokens, ...coreTokens]);
}

function compileElidedPrefix(prefix: string): PhonemeToken[] {
  const map: Record<string, PhonemeToken> = {
    "l'": { grapheme: "l'", ipa: 'l', category: 'liaison', silent: false, ruleCode: 'ELISION_L', ruleTitle: "Contracción l'", explanation: 'le/la pierden su vocal ante vocal o «h» muda.', approxSpanish: 'l' },
    "d'": { grapheme: "d'", ipa: 'd', category: 'liaison', silent: false, ruleCode: 'ELISION_D', ruleTitle: "Contracción d'", explanation: '«de» pierde la «e» ante vocal o «h» muda.', approxSpanish: 'd' },
    "j'": { grapheme: "j'", ipa: 'ʒ', category: 'interference', silent: false, ruleCode: 'ELISION_J', ruleTitle: "Contracción j' (/ʒ/)", explanation: '«je» pierde la «e» ante vocal o «h» muda.', spanishTrap: 'Suena /ʒ/ suave y sonora, no como la «j» española.', approxSpanish: 'll suave' },
    "n'": { grapheme: "n'", ipa: 'n', category: 'liaison', silent: false, ruleCode: 'ELISION_N', ruleTitle: "Contracción n' (negación)", explanation: '«ne» se contrae en «n\'» ante vocal o «h» muda.', approxSpanish: 'n' },
    "s'": { grapheme: "s'", ipa: 's', category: 'liaison', silent: false, ruleCode: 'ELISION_S', ruleTitle: "Contracción s'", explanation: '«se» o «si» (ante «il») pierde su vocal.', approxSpanish: 's' },
    "c'": { grapheme: "c'", ipa: 's', category: 'liaison', silent: false, ruleCode: 'ELISION_C', ruleTitle: "Contracción c' (/s/)", explanation: "«ce» ante «est» forma «c'est», pronunciado /s/.", approxSpanish: 's' },
    "m'": { grapheme: "m'", ipa: 'm', category: 'liaison', silent: false, ruleCode: 'ELISION_M', ruleTitle: "Contracción m'", explanation: '«me» pierde la «e» ante vocal.', approxSpanish: 'm' },
    "t'": { grapheme: "t'", ipa: 't', category: 'liaison', silent: false, ruleCode: 'ELISION_T', ruleTitle: "Contracción t'", explanation: '«te» pierde la «e» ante vocal.', approxSpanish: 't' },
    "qu'": { grapheme: "qu'", ipa: 'k', category: 'liaison', silent: false, ruleCode: 'ELISION_QU', ruleTitle: "Contracción qu' (/k/)", explanation: '«que» pierde la «e» y «qu» suena siempre /k/.', approxSpanish: 'k' },
  };
  if (map[prefix]) return [map[prefix]];
  return compileRunes(prefix.replace(/'$/, ''));
}

function compileRunes(word: string): PhonemeToken[] {
  const r = Array.from(word);
  const n = r.length;
  const tokens: PhonemeToken[] = [];
  const hasMultipleSyllables = countVowelGroups(r) > 1;
  const hasVowelBeforeFinalE = hasEarlierVowelBeforeTail(r);
  const isSilentVerbENT = isThirdPersonPluralENT(word, r);

  for (let i = 0; i < n; ) {
    const rem = n - i;
    const curr = r[i];
    if (curr === '-') {
      i++;
      continue;
    }

    if (isSilentVerbENT && i === n - 3 && r.slice(i).join('') === 'ent') {
      tokens.push({
        grapheme: 'ent', ipa: '', category: 'silent', silent: true,
        ruleCode: 'VERB_SILENT_ENT', ruleTitle: 'Terminación verbal -ent muda',
        explanation: 'En verbos (ils/elles parlent), el final «-ent» nunca se pronuncia.',
        spanishTrap: 'No leas «-ent» como nasal en verbos conjugados.',
        approxSpanish: '(muda)',
      });
      i += 3;
      continue;
    }

    // Trigraphs
    if (rem >= 3) {
      const tri = r.slice(i, i + 3).join('');
      if (tri === 'eau') {
        tokens.push({
          grapheme: 'eau', ipa: 'o', category: 'digraph', silent: false,
          ruleCode: 'TRIGRAPH_EAU', ruleTitle: 'Grupo EAU = /o/',
          explanation: 'Tres letras que suenan siempre como una sola /o/.',
          spanishTrap: 'No separes las tres vocales.', approxSpanish: 'o',
        });
        i += 3;
        continue;
      }
      if (tri === 'œu' || tri === 'oeu') {
        const ipa = i + 3 < n && !isSilentTail(r.slice(i + 3)) ? 'œ' : 'ø';
        tokens.push({
          grapheme: tri, ipa, category: 'interference', silent: false,
          ruleCode: 'TRIGRAPH_OEU', ruleTitle: 'Grupo ŒU/OEU',
          explanation: 'Lengua en «e» y labios redondeados en «o».',
          spanishTrap: 'Vocal redondeada que no existe en español.', approxSpanish: 'e con labios de o',
        });
        i += 3;
        continue;
      }
      if ((tri === 'ain' || tri === 'aim' || tri === 'ein') && !breaksNasal(r, i + 3)) {
        tokens.push({
          grapheme: tri, ipa: 'ɛ̃', category: 'nasal', silent: false,
          ruleCode: 'NASAL_IN', ruleTitle: 'Vocal nasal AIN/EIN = /ɛ̃/',
          explanation: 'El grupo completo suena como vocal nasal /ɛ̃/; la n/m no suena.',
          spanishTrap: 'No pronuncies «ai-n» como en español.', approxSpanish: 'e abierta nasal',
        });
        i += 3;
        continue;
      }
      if (tri === 'oin' && !breaksNasal(r, i + 3)) {
        tokens.push({
          grapheme: 'oin', ipa: 'wɛ̃', category: 'nasal', silent: false,
          ruleCode: 'TRIGRAPH_OIN', ruleTitle: 'Grupo OIN = /wɛ̃/',
          explanation: 'Deslizamiento /w/ + vocal nasal /ɛ̃/.', approxSpanish: 'uén nasal',
        });
        i += 3;
        continue;
      }
      if (tri === 'ien' && !breaksNasal(r, i + 3) && (i + 3 === n || !VOWELS.has(r[i + 3]))) {
        tokens.push({
          grapheme: 'ien', ipa: 'jɛ̃', category: 'nasal', silent: false,
          ruleCode: 'TRIGRAPH_IEN', ruleTitle: 'Grupo IEN = /jɛ̃/',
          explanation: 'Suena /jɛ̃/ en una sola sílaba.', approxSpanish: 'yen nasal',
        });
        i += 3;
        continue;
      }
      if (tri === 'ill' && !LATERAL_ILL_WORDS.has(word)) {
        const afterVowel = i > 0 && VOWELS.has(r[i - 1]);
        tokens.push({
          grapheme: 'ill', ipa: afterVowel ? 'j' : 'ij', category: 'digraph', silent: false,
          ruleCode: afterVowel ? 'ILL_GLIDE' : 'ILL_IJ',
          ruleTitle: afterVowel ? 'Grupo -ILL tras vocal = /j/' : 'Grupo ILL = /ij/',
          explanation: afterVowel ? 'Tras vocal, «ill» suena como «y» suave.' : 'Suena /i/ + «y» suave (fille, famille).',
          approxSpanish: afterVowel ? 'y suave' : 'iy',
        });
        i += 3;
        continue;
      }
      if (tri === 'sch') {
        tokens.push({
          grapheme: 'sch', ipa: 'ʃ', category: 'digraph', silent: false,
          ruleCode: 'DIGRAPH_CH', ruleTitle: 'Grupo SCH = /ʃ/',
          explanation: 'Sonido suave «sh».', approxSpanish: 'sh',
        });
        i += 3;
        continue;
      }
    }

    // Digraphs
    if (rem >= 2) {
      const di = r.slice(i, i + 2).join('');
      if (i === n - 2) {
        if (di === 'es' && hasVowelBeforeFinalE) {
          tokens.push({
            grapheme: 'es', ipa: '', category: 'silent', silent: true,
            ruleCode: 'SILENT_FINAL_ES', ruleTitle: 'Terminación -ES muda',
            explanation: 'Cuando hay una vocal antes (tu parles, tables), tanto «e» como «s» son mudas.',
            spanishTrap: 'No pronuncies «-es» al final como en español.', approxSpanish: '(muda)',
          });
          i += 2;
          continue;
        }
        if (di === 'er' && hasMultipleSyllables && !PRONOUNCED_FINAL_ER.has(word)) {
          tokens.push({
            grapheme: 'er', ipa: 'e', category: 'digraph', silent: false,
            ruleCode: 'FINAL_ER', ruleTitle: 'Terminación -ER = /e/',
            explanation: 'En infinitivos en -er, la «r» es muda y la «e» suena cerrada /e/.',
            spanishTrap: 'No pronuncies la «r» final en parler, manger o travailler.', approxSpanish: 'e cerrada',
          });
          i += 2;
          continue;
        }
        if (di === 'ez') {
          tokens.push({
            grapheme: 'ez', ipa: 'e', category: 'digraph', silent: false,
            ruleCode: 'FINAL_EZ', ruleTitle: 'Terminación -EZ = /e/',
            explanation: 'Suena siempre /e/ cerrada y la «z» es muda.', approxSpanish: 'e cerrada',
          });
          i += 2;
          continue;
        }
        if (di === 'et') {
          tokens.push({
            grapheme: 'et', ipa: 'ɛ', category: 'digraph', silent: false,
            ruleCode: 'FINAL_ET', ruleTitle: 'Terminación -ET = /ɛ/',
            explanation: 'Al final de palabra suena /ɛ/ y la «t» es muda.', approxSpanish: 'e abierta',
          });
          i += 2;
          continue;
        }
      }

      if (di === 'ou' || di === 'où' || di === 'oû') {
        tokens.push({ grapheme: di, ipa: 'u', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_OU', ruleTitle: 'Grupo OU = /u/', explanation: 'Suena exactamente como la «u» española.', approxSpanish: 'u española' });
        i += 2; continue;
      }
      if (di === 'oi' || di === 'oî') {
        tokens.push({ grapheme: di, ipa: 'wa', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_OI', ruleTitle: 'Grupo OI = /wa/', explanation: 'Suena «ua» en una sola sílaba (moi, bonsoir).', spanishTrap: 'No lo leas como «o-i».', approxSpanish: 'ua' });
        i += 2; continue;
      }
      if (di === 'au') {
        tokens.push({ grapheme: 'au', ipa: 'o', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_AU', ruleTitle: 'Grupo AU = /o/', explanation: 'Dos letras que suenan como una sola /o/.', spanishTrap: 'No digas «a-u».', approxSpanish: 'o' });
        i += 2; continue;
      }
      if (di === 'ai' || di === 'aî' || di === 'ei') {
        const ipa = i + 2 === n && di === 'ai' && n <= 4 ? 'e' : 'ɛ';
        tokens.push({ grapheme: di, ipa, category: 'digraph', silent: false, ruleCode: 'DIGRAPH_AI', ruleTitle: 'Grupo AI/EI = /ɛ/', explanation: 'Suena como una sola «e», nunca como diptongo.', spanishTrap: 'Evita pronunciar «a-i».', approxSpanish: 'e' });
        i += 2; continue;
      }
      if (di === 'eu' || di === 'eû') {
        const ipa = i + 2 < n && !isSilentTail(r.slice(i + 2)) ? 'œ' : 'ø';
        tokens.push({ grapheme: di, ipa, category: 'interference', silent: false, ruleCode: 'DIGRAPH_EU', ruleTitle: 'Grupo EU = /ø/ o /œ/', explanation: 'Lengua en «e» y labios redondeados en «o».', spanishTrap: 'No es un diptongo «e-u» español.', approxSpanish: 'e con labios de o' });
        i += 2; continue;
      }
      if (di === 'ui') {
        tokens.push({ grapheme: 'ui', ipa: 'ɥi', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_UI', ruleTitle: 'Grupo UI = /ɥi/', explanation: 'Deslizamiento rápido /ɥi/ (nuit, cuisine).', approxSpanish: 'ui rápida' });
        i += 2; continue;
      }
      if (di === 'ch') {
        tokens.push({ grapheme: 'ch', ipa: 'ʃ', category: 'interference', silent: false, ruleCode: 'DIGRAPH_CH', ruleTitle: 'Grupo CH = /ʃ/', explanation: 'Sonido suave continuo («shhh»).', spanishTrap: 'No es la «ch» fuerte española de «chico».', approxSpanish: 'sh' });
        i += 2; continue;
      }
      if (di === 'ph') {
        tokens.push({ grapheme: 'ph', ipa: 'f', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_PH', ruleTitle: 'Grupo PH = /f/', explanation: 'Suena siempre /f/.', approxSpanish: 'f' });
        i += 2; continue;
      }
      if (di === 'gn') {
        tokens.push({ grapheme: 'gn', ipa: 'ɲ', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_GN', ruleTitle: 'Grupo GN = /ɲ/ (ñ)', explanation: 'Idéntico a la «ñ» española.', approxSpanish: 'ñ' });
        i += 2; continue;
      }
      if (di === 'qu') {
        tokens.push({ grapheme: 'qu', ipa: 'k', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_QU', ruleTitle: 'Grupo QU = /k/', explanation: 'La «u» es muda tras «q» en todos los casos.', approxSpanish: 'k' });
        i += 2; continue;
      }
      if (di === 'gu' && i + 2 < n && FRONT_VOWELS.has(r[i + 2])) {
        tokens.push({ grapheme: 'gu', ipa: 'g', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_GU', ruleTitle: 'Grupo GU ante e/i = /g/', explanation: 'La «u» es muda y mantiene la «g» dura.', approxSpanish: 'g suave' });
        i += 2; continue;
      }
      if (di === 'th') {
        tokens.push({ grapheme: 'th', ipa: 't', category: 'digraph', silent: false, ruleCode: 'DIGRAPH_TH', ruleTitle: 'Grupo TH = /t/', explanation: 'La «h» es muda; suena simplemente /t/.', approxSpanish: 't' });
        i += 2; continue;
      }
      if (di === 'ss') {
        tokens.push({ grapheme: 'ss', ipa: 's', category: 'consonant', silent: false, ruleCode: 'DOUBLE_SS', ruleTitle: 'Doble SS = /s/', explanation: 'Entre vocales se dobla la «s» para mantener sonido /s/ sin vibrar.', approxSpanish: 's' });
        i += 2; continue;
      }
      if ((di === 'an' || di === 'am' || di === 'en' || di === 'em') && !breaksNasal(r, i + 2)) {
        tokens.push({ grapheme: di, ipa: 'ɑ̃', category: 'nasal', silent: false, ruleCode: 'NASAL_AN', ruleTitle: 'Vocal nasal AN/EN = /ɑ̃/', explanation: 'Vocal nasal profunda; la n/m no se pronuncia.', spanishTrap: 'No cierres la boca en «m» ni apoyes la lengua en «n».', approxSpanish: 'a nasal profunda' });
        i += 2; continue;
      }
      if ((di === 'on' || di === 'om') && !breaksNasal(r, i + 2)) {
        tokens.push({ grapheme: di, ipa: 'ɔ̃', category: 'nasal', silent: false, ruleCode: 'NASAL_ON', ruleTitle: 'Vocal nasal ON/OM = /ɔ̃/', explanation: 'Vocal «o» nasal; la n/m no suena.', spanishTrap: 'No pronuncies la «n» final.', approxSpanish: 'o nasal' });
        i += 2; continue;
      }
      if ((di === 'in' || di === 'im' || di === 'yn' || di === 'ym') && !breaksNasal(r, i + 2)) {
        tokens.push({ grapheme: di, ipa: 'ɛ̃', category: 'nasal', silent: false, ruleCode: 'NASAL_IN', ruleTitle: 'Vocal nasal IN/IM = /ɛ̃/', explanation: 'Suena como una «e» abierta nasal (/ɛ̃/), no como «i».', spanishTrap: 'Evita pronunciar «vin» como «bin».', approxSpanish: 'e abierta nasal' });
        i += 2; continue;
      }
      if ((di === 'un' || di === 'um') && !breaksNasal(r, i + 2)) {
        tokens.push({ grapheme: di, ipa: 'œ̃', category: 'nasal', silent: false, ruleCode: 'NASAL_UN', ruleTitle: 'Vocal nasal UN = /œ̃/', explanation: 'Vocal nasal redondeada.', approxSpanish: 'e nasal redondeada' });
        i += 2; continue;
      }
      if (r[i] === r[i + 1] && !VOWELS.has(r[i]) && r[i] !== 'c' && r[i] !== 'g') {
        const base = compileSingleRune(r, i, hasVowelBeforeFinalE, false);
        base.grapheme = di;
        base.ruleCode = 'DOUBLE_CONS';
        base.ruleTitle = 'Consonante doble';
        base.explanation = `Dos consonantes iguales se pronuncian como un único sonido (${base.ipa}).`;
        tokens.push(base);
        i += 2;
        continue;
      }
    }

    tokens.push(compileSingleRune(r, i, hasVowelBeforeFinalE, i === n - 1));
    i++;
  }

  return tokens;
}

function compileSingleRune(r: string[], i: number, hasEarlierVowel: boolean, isFinal: boolean): PhonemeToken {
  const ch = r[i];
  const next = i + 1 < r.length ? r[i + 1] : '';
  const prev = i > 0 ? r[i - 1] : '';

  if (isFinal) {
    if ('stdpxzg'.includes(ch)) {
      return {
        grapheme: ch, ipa: '', category: 'silent', silent: true,
        ruleCode: 'SILENT_FINAL', ruleTitle: 'Consonante final muda (fuera de CaReFuL)',
        explanation: `Al final de palabra solo suelen sonar C, R, F, L. La «${ch.toUpperCase()}» no se pronuncia.`,
        spanishTrap: 'En español pronunciamos la s, d o z final; en francés suelen ser mudas.',
        approxSpanish: '(muda)',
      };
    }
    if (ch === 'e') {
      if (hasEarlierVowel) {
        return {
          grapheme: 'e', ipa: '', category: 'silent', silent: true,
          ruleCode: 'SILENT_E_FINAL', ruleTitle: 'E final muda',
          explanation: 'La «e» final sin tilde no suena, pero hace sonar la consonante anterior (petit vs petite).',
          approxSpanish: '(muda)',
        };
      }
      return {
        grapheme: 'e', ipa: 'ə', category: 'vowel', silent: false,
        ruleCode: 'SCHWA_E', ruleTitle: 'E neutra (/ə/)',
        explanation: 'En palabras cortas (je, le, de, ne, que), suena como una «e» suave.', approxSpanish: 'e neutra',
      };
    }
  }

  switch (ch) {
    case 'h':
      return { grapheme: 'h', ipa: '', category: 'silent', silent: true, ruleCode: 'SILENT_H', ruleTitle: 'H siempre muda', explanation: 'La «h» nunca tiene sonido en francés.', approxSpanish: '(muda)' };
    case 'a': case 'à': case 'â':
      return { grapheme: ch, ipa: 'a', category: 'vowel', silent: false, ruleCode: 'VOWEL_A', ruleTitle: 'Vocal A', explanation: 'Muy cercana a la «a» española.', approxSpanish: 'a' };
    case 'é':
      return { grapheme: 'é', ipa: 'e', category: 'vowel', silent: false, ruleCode: 'ACUTE_E', ruleTitle: 'É cerrada = /e/', explanation: 'Suena siempre «e» cerrada.', approxSpanish: 'e cerrada' };
    case 'è': case 'ê': case 'ë':
      return { grapheme: ch, ipa: 'ɛ', category: 'vowel', silent: false, ruleCode: 'GRAVE_E', ruleTitle: 'È/Ê abierta = /ɛ/', explanation: 'Suena siempre «e» abierta.', approxSpanish: 'e abierta' };
    case 'e':
      if (i + 2 < r.length && !VOWELS.has(r[i + 1]) && !VOWELS.has(r[i + 2]) && r[i + 1] !== 'h') {
        return { grapheme: 'e', ipa: 'ɛ', category: 'vowel', silent: false, ruleCode: 'OPEN_E', ruleTitle: 'E ante dos consonantes = /ɛ/', explanation: 'Suena abierta /ɛ/.', approxSpanish: 'e abierta' };
      }
      if (i + 1 === r.length - 1 && 'crfl'.includes(r[i + 1])) {
        return { grapheme: 'e', ipa: 'ɛ', category: 'vowel', silent: false, ruleCode: 'OPEN_E', ruleTitle: 'E ante final CaReFuL = /ɛ/', explanation: 'Suena abierta /ɛ/.', approxSpanish: 'e abierta' };
      }
      return { grapheme: 'e', ipa: 'ə', category: 'vowel', silent: false, ruleCode: 'SCHWA_E', ruleTitle: 'E neutra = /ə/', explanation: 'Vocal neutra suave.', approxSpanish: 'e neutra' };
    case 'i': case 'î': case 'ï': case 'y':
      return { grapheme: ch, ipa: 'i', category: 'vowel', silent: false, ruleCode: 'VOWEL_I', ruleTitle: 'Vocal I/Y = /i/', explanation: 'Igual que en español.', approxSpanish: 'i' };
    case 'o': case 'ô':
      return { grapheme: ch, ipa: 'o', category: 'vowel', silent: false, ruleCode: 'VOWEL_O', ruleTitle: 'Vocal O', explanation: 'Sonido /o/.', approxSpanish: 'o' };
    case 'u': case 'ù': case 'û':
      return {
        grapheme: ch, ipa: 'y', category: 'interference', silent: false,
        ruleCode: 'VOWEL_U_FR', ruleTitle: 'Vocal francesa U = /y/',
        explanation: 'Lengua en posición de «i» y labios redondeados en «u».',
        spanishTrap: 'Nunca suena como la «u» española (esa se escribe «ou»).', approxSpanish: 'i con labios de u',
      };
    case 'œ':
      return { grapheme: 'œ', ipa: 'œ', category: 'interference', silent: false, ruleCode: 'VOWEL_OE', ruleTitle: 'Ligadura Œ', explanation: 'Vocal anterior redondeada.', approxSpanish: 'e con labios de o' };
    case 'c':
      if (FRONT_VOWELS.has(next)) {
        return { grapheme: 'c', ipa: 's', category: 'consonant', silent: false, ruleCode: 'SOFT_C', ruleTitle: 'C ante e/i/y -> /s/', explanation: 'Delante de e, i, y la «c» siempre es /s/.', approxSpanish: 's' };
      }
      return { grapheme: 'c', ipa: 'k', category: 'consonant', silent: false, ruleCode: isFinal ? 'CAREFUL_FINAL' : 'HARD_C', ruleTitle: isFinal ? 'C final pronunciada (CaReFuL)' : 'C dura -> /k/', explanation: 'Se pronuncia /k/.', approxSpanish: 'k' };
    case 'ç':
      return { grapheme: 'ç', ipa: 's', category: 'consonant', silent: false, ruleCode: 'CEDILLA_C', ruleTitle: 'Cedilla Ç = /s/', explanation: 'Suena siempre /s/ delante de a, o, u (français, garçon).', approxSpanish: 's' };
    case 'g':
      if (FRONT_VOWELS.has(next)) {
        return {
          grapheme: 'g', ipa: 'ʒ', category: 'interference', silent: false,
          ruleCode: 'SOFT_G', ruleTitle: 'G ante e/i/y -> /ʒ/',
          explanation: 'Delante de e, i, y suena suave y sonora /ʒ/, igual que la «j» francesa.',
          spanishTrap: 'No la pronuncies como la «j» fuerte española.', approxSpanish: 'll suave vibrante',
        };
      }
      return { grapheme: 'g', ipa: 'g', category: 'consonant', silent: false, ruleCode: 'HARD_G', ruleTitle: 'G dura -> /g/', explanation: 'Igual que en español «gato».', approxSpanish: 'g' };
    case 'j':
      return {
        grapheme: 'j', ipa: 'ʒ', category: 'interference', silent: false,
        ruleCode: 'CONS_J', ruleTitle: 'Consonante J = /ʒ/',
        explanation: 'Sonido fricativo suave y sonoro.', spanishTrap: 'Nunca es la «j» española de garganta.', approxSpanish: 'll/y suave vibrante',
      };
    case 'r':
      return {
        grapheme: 'r', ipa: 'ʁ', category: 'interference', silent: false,
        ruleCode: 'CONS_R', ruleTitle: isFinal ? 'R final pronunciada (CaReFuL)' : 'R francesa (/ʁ/)',
        explanation: 'Articulada suavemente en la garganta.', spanishTrap: 'No uses la erre vibrante con la punta de la lengua.', approxSpanish: 'r suave',
      };
    case 's':
      if (VOWELS.has(prev) && VOWELS.has(next)) {
        return {
          grapheme: 's', ipa: 'z', category: 'interference', silent: false,
          ruleCode: 'INTERVOCALIC_S', ruleTitle: 'S entre vocales = /z/',
          explanation: 'Una sola «s» entre dos vocales vibra como /z/ (maison, cuisine).',
          spanishTrap: 'Haz vibrar las cuerdas vocales como un zumbido suave.', approxSpanish: 'z zumbante',
        };
      }
      return { grapheme: 's', ipa: 's', category: 'consonant', silent: false, ruleCode: 'CONS_S', ruleTitle: 'S sorda = /s/', explanation: 'Sin vibración.', approxSpanish: 's' };
    case 'v':
      return {
        grapheme: 'v', ipa: 'v', category: 'interference', silent: false,
        ruleCode: 'CONS_V', ruleTitle: 'V labiodental (/v/)',
        explanation: 'Dientes superiores sobre labio inferior con vibración.',
        spanishTrap: 'En francés B y V se pronuncian distinto.', approxSpanish: 'v vibrante',
      };
    case 'z':
      return { grapheme: 'z', ipa: 'z', category: 'consonant', silent: false, ruleCode: 'CONS_Z', ruleTitle: 'Z sonora (/z/)', explanation: 'Zumbido suave sonoro.', approxSpanish: 'z zumbante' };
    case 'x':
      if (i > 0 && prev === 'e' && VOWELS.has(next)) {
        return { grapheme: 'x', ipa: 'gz', category: 'consonant', silent: false, ruleCode: 'CONS_X_GZ', ruleTitle: 'X en ex+vocal = /gz/', explanation: 'Suena /gz/ (exemple).', approxSpanish: 'gz' };
      }
      return { grapheme: 'x', ipa: 'ks', category: 'consonant', silent: false, ruleCode: 'CONS_X', ruleTitle: 'Consonante X = /ks/', explanation: 'Suena /ks/.', approxSpanish: 'ks' };
    default: {
      const upper = ch.toUpperCase();
      const careful = isFinal && (ch === 'f' || ch === 'l');
      return {
        grapheme: ch, ipa: ch, category: 'consonant', silent: false,
        ruleCode: careful ? 'CAREFUL_FINAL' : `CONS_${upper}`,
        ruleTitle: careful ? `${upper} final pronunciada (CaReFuL)` : `Consonante ${upper}`,
        explanation: `Sonido directo /${ch}/.`, approxSpanish: ch,
      };
    }
  }
}

function finalizeWord(orig: string, norm: string, tokens: PhonemeToken[]): WordAnalysis {
  let ipa = '';
  let trapsCount = 0;
  let silentCount = 0;
  for (const t of tokens) {
    ipa += t.ipa;
    if (t.spanishTrap) trapsCount++;
    if (t.silent) silentCount++;
  }
  return { word: orig, normalized: norm, ipa, tokens, trapsCount, silentCount };
}

function breaksNasal(r: string[], afterIdx: number): boolean {
  if (afterIdx >= r.length) return false;
  const next = r[afterIdx];
  return VOWELS.has(next) || next === 'h' || next === 'n' || next === 'm';
}

function isSilentTail(tail: string[]): boolean {
  if (tail.length === 0) return true;
  if (tail.length === 1) return 'stdpxze'.includes(tail[0]);
  return false;
}

function hasEarlierVowelBeforeTail(r: string[]): boolean {
  let end = r.length;
  if (end >= 2 && r[end - 2] === 'e' && r[end - 1] === 's') {
    end -= 2;
  } else if (end >= 1 && r[end - 1] === 'e') {
    end -= 1;
  }
  for (let i = 0; i < end; i++) {
    if (r[i] === 'u' && i > 0 && r[i - 1] === 'q') continue;
    if (VOWELS.has(r[i])) return true;
  }
  return false;
}

function countVowelGroups(r: string[]): number {
  let groups = 0;
  let inVowel = false;
  for (let i = 0; i < r.length; i++) {
    if (i === r.length - 1 && r[i] === 'e' && groups > 0) continue;
    if (VOWELS.has(r[i])) {
      if (!inVowel) {
        groups++;
        inVowel = true;
      }
    } else {
      inVowel = false;
    }
  }
  return groups;
}

function isThirdPersonPluralENT(word: string, r: string[]): boolean {
  if (r.length < 5 || !word.endsWith('ent')) return false;
  if (word.endsWith('ment')) return false;
  if (NASAL_ENT_WORDS.has(word)) return false;
  return true;
}

function startsWithVowelOrSilentH(w: string): boolean {
  if (!w) return false;
  const first = Array.from(w)[0];
  return VOWELS.has(first) || first === 'h';
}

function tokenizeWords(s: string): string[] {
  const matches = s.match(/[\p{L}'’-]+/gu);
  return matches ?? [];
}
