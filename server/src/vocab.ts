// 18 motivating French vocabulary topics (180 cards, A1 -> B2) and 10-step unique active-repetition sessions.
import { compilePhrase } from './phonetics.js';
import { checkSyntax } from './syntax.js';

export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2';
export type TopicKind = 'vocab' | 'grammar';
export type StepType = 'listen_pick' | 'es_to_fr' | 'build_phrase';

export const PRACTICE_SESSION_SIZE = 10;

export interface WordCard {
  id: string;
  topicId: string;
  level: CEFRLevel;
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
  level: CEFRLevel;
  kind: TopicKind;
  words: WordCard[];
}

export interface IntroWord {
  id: string;
  fr: string;
  es: string;
  ipa: string;
  tip: string;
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
  isNew?: boolean;
  options?: string[];
  blocks?: string[];
  expected: string;
}

export interface PracticeSession {
  sessionId: string;
  topicId: string;
  topicTitle: string;
  topicLevel: CEFRLevel;
  topicKind: TopicKind;
  totalSteps: number;
  newWords?: IntroWord[];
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
  level: CEFRLevel;
  kind?: TopicKind;
  words: RawWord[];
}

const RAW_TOPICS: RawTopic[] = [
  // ===================== A1 (6 topics · 60 cards) =====================
  {
    id: 'casa',
    title: 'En casa',
    subtitle: 'Objetos y rutinas del día a día',
    icon: 'home',
    level: 'A1',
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
    level: 'A1',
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
    level: 'A1',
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
    level: 'A1',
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
    level: 'A1',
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
  {
    id: 'familia',
    title: 'Familia y presentaciones',
    subtitle: 'Hablar de ti, tu edad y tu gente',
    icon: 'heart',
    level: 'A1',
    words: [
      { id: 'fam-01', fr: "je m'appelle", es: 'me llamo', tip: '«ll» suena /l/, «e» muda', phraseFr: "Je m'appelle Luc", phraseEs: 'Me llamo Luc', blocks: ['Je', "m'appelle", 'Luc'] },
      { id: 'fam-02', fr: 'enchanté', es: 'encantado', tip: '«en» y «an» nasales /ɑ̃/', phraseFr: 'Bonjour, enchanté !', phraseEs: '¡Hola, encantado!', blocks: ['Bonjour,', 'enchanté !'] },
      { id: 'fam-03', fr: 'la famille', es: 'la familia', tip: '«ill» suena /ij/', phraseFr: "J'aime ma famille", phraseEs: 'Quiero a mi familia', blocks: ["J'aime", 'ma', 'famille'] },
      { id: 'fam-04', fr: 'mon père', es: 'mi padre', tip: '«è» abierta, «e» muda', phraseFr: 'Mon père travaille', phraseEs: 'Mi padre trabaja', blocks: ['Mon', 'père', 'travaille'] },
      { id: 'fam-05', fr: 'ma mère', es: 'mi madre', tip: '«è» abierta', phraseFr: 'Ma mère est ici', phraseEs: 'Mi madre está aquí', blocks: ['Ma', 'mère', 'est', 'ici'] },
      { id: 'fam-06', fr: 'mon frère', es: 'mi hermano', tip: '«r» suave al final', phraseFr: 'Mon frère est grand', phraseEs: 'Mi hermano es alto', blocks: ['Mon', 'frère', 'est', 'grand'] },
      { id: 'fam-07', fr: 'ma sœur', es: 'mi hermana', tip: '«œu» redondeada', phraseFr: 'Ma sœur lit', phraseEs: 'Mi hermana lee', blocks: ['Ma', 'sœur', 'lit'] },
      { id: 'fam-08', fr: "j'ai vingt ans", es: 'tengo veinte años', tip: '«t» enlaza con «ans»', phraseFr: "J'ai vingt ans", phraseEs: 'Tengo veinte años', blocks: ["J'ai", 'vingt', 'ans'] },
      { id: 'fam-09', fr: "j'habite ici", es: 'vivo aquí', tip: '«h» muda, «j\'»', phraseFr: "J'habite ici maintenant", phraseEs: 'Vivo aquí ahora', blocks: ["J'habite", 'ici', 'maintenant'] },
      { id: 'fam-10', fr: 'un enfant', es: 'un niño', tip: '«en» y «an» nasales', phraseFr: "C'est un enfant", phraseEs: 'Es un niño', blocks: ["C'est", 'un', 'enfant'] },
    ],
  },

  // ===================== A2 (4 topics · 40 cards) =====================
  {
    id: 'compras',
    title: 'De compras y ropa',
    subtitle: 'Tallas, colores, precios y probarse ropa',
    icon: 'bag',
    level: 'A2',
    words: [
      { id: 'comp-01', fr: 'le magasin', es: 'la tienda', tip: '«s» entre vocales = /z/', phraseFr: 'Le magasin est ouvert', phraseEs: 'La tienda está abierta', blocks: ['Le', 'magasin', 'est', 'ouvert'] },
      { id: 'comp-02', fr: 'la taille', es: 'la talla', tip: '«ill» suena /j/', phraseFr: 'Quelle est votre taille ?', phraseEs: '¿Cuál es su talla?', blocks: ['Quelle', 'est', 'votre', 'taille ?'] },
      { id: 'comp-03', fr: 'essayer', es: 'probarse', tip: '«ay» = /ɛj/, «er» = /e/', phraseFr: 'Je peux essayer ça ?', phraseEs: '¿Puedo probarme esto?', blocks: ['Je', 'peux', 'essayer', 'ça ?'] },
      { id: 'comp-04', fr: 'trop cher', es: 'demasiado caro', tip: '«p» muda, «r» suena', phraseFr: "C'est trop cher", phraseEs: 'Es demasiado caro', blocks: ["C'est", 'trop', 'cher'] },
      { id: 'comp-05', fr: 'en solde', es: 'en rebajas', tip: '«en» vocal nasal', phraseFr: 'Ce manteau est en solde', phraseEs: 'Este abrigo está rebajado', blocks: ['Ce', 'manteau', 'est', 'en solde'] },
      { id: 'comp-06', fr: 'une chemise', es: 'una camisa', tip: '«ch» = sh, «s» = /z/', phraseFr: 'Une chemise bleue', phraseEs: 'Una camisa azul', blocks: ['Une', 'chemise', 'bleue'] },
      { id: 'comp-07', fr: 'des chaussures', es: 'unos zapatos', tip: '«au» = o, «u» francesa', phraseFr: 'Je cherche des chaussures', phraseEs: 'Busco unos zapatos', blocks: ['Je', 'cherche', 'des', 'chaussures'] },
      { id: 'comp-08', fr: 'la carte bancaire', es: 'la tarjeta bancaria', tip: '«ai» = e, «e» muda', phraseFr: 'Je paie par carte', phraseEs: 'Pago con tarjeta', blocks: ['Je', 'paie', 'par', 'carte'] },
      { id: 'comp-09', fr: 'un sac', es: 'una bolsa', tip: '«c» final sí suena', phraseFr: "Un sac, s'il vous plaît", phraseEs: 'Una bolsa, por favor', blocks: ['Un', 'sac,', "s'il", 'vous plaît'] },
      { id: 'comp-10', fr: 'le ticket de caisse', es: 'el tique de compra', tip: '«qu» = /k/, «ai» = e', phraseFr: 'Voici votre ticket', phraseEs: 'Aquí tiene su tique', blocks: ['Voici', 'votre', 'ticket'] },
    ],
  },
  {
    id: 'salud',
    title: 'Salud y farmacia',
    subtitle: 'Síntomas, médico y cuidarse',
    icon: 'heart_pulse',
    level: 'A2',
    words: [
      { id: 'salud-01', fr: 'le médecin', es: 'el médico', tip: '«in» vocal nasal /ɛ̃/', phraseFr: 'Je vais chez le médecin', phraseEs: 'Voy al médico', blocks: ['Je', 'vais', 'chez', 'le médecin'] },
      { id: 'salud-02', fr: 'la pharmacie', es: 'la farmacia', tip: '«ph» = /f/, «c» = /s/', phraseFr: 'Où est la pharmacie ?', phraseEs: '¿Dónde está la farmacia?', blocks: ['Où', 'est', 'la', 'pharmacie ?'] },
      { id: 'salud-03', fr: "j'ai mal à la tête", es: 'me duele la cabeza', tip: '«ê» abierta, «e» muda', phraseFr: "J'ai mal à la tête", phraseEs: 'Me duele la cabeza', blocks: ["J'ai", 'mal', 'à la', 'tête'] },
      { id: 'salud-04', fr: 'la fièvre', es: 'la fiebre', tip: '«è» abierta', phraseFr: 'Il a de la fièvre', phraseEs: 'Él tiene fiebre', blocks: ['Il', 'a', 'de la', 'fièvre'] },
      { id: 'salud-05', fr: 'un médicament', es: 'un medicamento', tip: '«-ment» = /mɑ̃/', phraseFr: 'Prenez ce médicament', phraseEs: 'Tome este medicamento', blocks: ['Prenez', 'ce', 'médicament'] },
      { id: 'salud-06', fr: 'une ordonnance', es: 'una receta médica', tip: '«an» nasal, «c» = /s/', phraseFr: "J'ai une ordonnance", phraseEs: 'Tengo una receta', blocks: ["J'ai", 'une', 'ordonnance'] },
      { id: 'salud-07', fr: 'un rendez-vous', es: 'una cita', tip: '«ez» = e, «s» muda', phraseFr: 'Je voudrais un rendez-vous', phraseEs: 'Quisiera pedir cita', blocks: ['Je', 'voudrais', 'un', 'rendez-vous'] },
      { id: 'salud-08', fr: 'se sentir mieux', es: 'sentirse mejor', tip: '«x» final muda', phraseFr: 'Je me sens mieux', phraseEs: 'Me siento mejor', blocks: ['Je', 'me', 'sens', 'mieux'] },
      { id: 'salud-09', fr: 'un rhume', es: 'un resfriado', tip: '«h» muda, «u» francesa', phraseFr: "J'ai un petit rhume", phraseEs: 'Tengo un resfriado leve', blocks: ["J'ai", 'un', 'petit', 'rhume'] },
      { id: 'salud-10', fr: 'fatigué', es: 'cansado', tip: '«gu» = /g/, «é» clara', phraseFr: 'Je suis très fatigué', phraseEs: 'Estoy muy cansado', blocks: ['Je', 'suis', 'très', 'fatigué'] },
    ],
  },
  {
    id: 'trabajo',
    title: 'Trabajo y estudios',
    subtitle: 'Reuniones, horarios y vida académica',
    icon: 'briefcase',
    level: 'A2',
    words: [
      { id: 'trab-01', fr: 'le bureau', es: 'la oficina / escritorio', tip: '«eau» = /o/', phraseFr: 'Je travaille au bureau', phraseEs: 'Trabajo en la oficina', blocks: ['Je', 'travaille', 'au', 'bureau'] },
      { id: 'trab-02', fr: 'une réunion', es: 'una reunión', tip: '«on» vocal nasal', phraseFr: "J'ai une réunion demain", phraseEs: 'Tengo una reunión mañana', blocks: ["J'ai", 'une', 'réunion', 'demain'] },
      { id: 'trab-03', fr: 'un collègue', es: 'un compañero de trabajo', tip: '«è» abierta, «gu» = /g/', phraseFr: 'Mon collègue est sympa', phraseEs: 'Mi compañero es majo', blocks: ['Mon', 'collègue', 'est', 'sympa'] },
      { id: 'trab-04', fr: 'un emploi du temps', es: 'un horario', tip: '«p» y «s» mudas', phraseFr: 'Mon emploi du temps', phraseEs: 'Mi horario', blocks: ['Mon', 'emploi', 'du', 'temps'] },
      { id: 'trab-05', fr: 'envoyer un message', es: 'enviar un mensaje', tip: '«oy» = /waj/', phraseFr: "J'envoie un message", phraseEs: 'Envío un mensaje', blocks: ["J'envoie", 'un', 'message'] },
      { id: 'trab-06', fr: 'un cours', es: 'una clase / curso', tip: '«s» final muda', phraseFr: 'Le cours commence tôt', phraseEs: 'La clase empieza pronto', blocks: ['Le', 'cours', 'commence', 'tôt'] },
      { id: 'trab-07', fr: 'préparer un examen', es: 'preparar un examen', tip: '«en» suena /ɛ̃/ aquí', phraseFr: 'Je prépare un examen', phraseEs: 'Preparo un examen', blocks: ['Je', 'prépare', 'un', 'examen'] },
      { id: 'trab-08', fr: 'en retard', es: 'con retraso / tarde', tip: '«d» final muda', phraseFr: 'Je suis en retard', phraseEs: 'Llego tarde', blocks: ['Je', 'suis', 'en', 'retard'] },
      { id: 'trab-09', fr: 'à temps', es: 'a tiempo', tip: '«p» y «s» mudas', phraseFr: "J'arrive à temps", phraseEs: 'Llego a tiempo', blocks: ["J'arrive", 'à', 'temps'] },
      { id: 'trab-10', fr: 'prendre des notes', es: 'tomar apuntes', tip: '«s» plural muda', phraseFr: 'Je prends des notes', phraseEs: 'Tomo apuntes', blocks: ['Je', 'prends', 'des', 'notes'] },
    ],
  },
  {
    id: 'tiempo_ciudad',
    title: 'Clima, horas y ciudad',
    subtitle: 'Quedar a una hora y orientarse',
    icon: 'sun',
    level: 'A2',
    words: [
      { id: 'clim-01', fr: 'il fait beau', es: 'hace buen tiempo', tip: '«eau» = /o/, «t» muda', phraseFr: "Aujourd'hui il fait beau", phraseEs: 'Hoy hace buen tiempo', blocks: ["Aujourd'hui", 'il', 'fait', 'beau'] },
      { id: 'clim-02', fr: 'il pleut', es: 'llueve', tip: '«eu» redondeada, «t» muda', phraseFr: 'Il pleut ce matin', phraseEs: 'Llueve esta mañana', blocks: ['Il', 'pleut', 'ce', 'matin'] },
      { id: 'clim-03', fr: 'il fait froid', es: 'hace frío', tip: '«oi» = ua, «d» muda', phraseFr: 'En hiver il fait froid', phraseEs: 'En invierno hace frío', blocks: ['En hiver', 'il', 'fait', 'froid'] },
      { id: 'clim-04', fr: 'quelle heure est-il ?', es: '¿qué hora es?', tip: 'enlace /t/ en «est-il»', phraseFr: 'Quelle heure est-il ?', phraseEs: '¿Qué hora es?', blocks: ['Quelle', 'heure', 'est-il ?'] },
      { id: 'clim-05', fr: 'à côté de', es: 'al lado de', tip: '«é» cerrada', phraseFr: "C'est à côté de moi", phraseEs: 'Está a mi lado', blocks: ["C'est", 'à côté', 'de', 'moi'] },
      { id: 'clim-06', fr: 'en face de', es: 'enfrente de', tip: '«c» ante «e» = /s/', phraseFr: 'En face de la gare', phraseEs: 'Enfrente de la estación', blocks: ['En face', 'de', 'la gare'] },
      { id: 'clim-07', fr: 'le quartier', es: 'el barrio', tip: '«qu» = /k/, «ier» = /je/', phraseFr: 'Un quartier très calme', phraseEs: 'Un barrio muy tranquilo', blocks: ['Un', 'quartier', 'très', 'calme'] },
      { id: 'clim-08', fr: 'la bibliothèque', es: 'la biblioteca', tip: '«th» = /t/, «è» abierta', phraseFr: 'Je vais à la bibliothèque', phraseEs: 'Voy a la biblioteca', blocks: ['Je vais', 'à la', 'bibliothèque'] },
      { id: 'clim-09', fr: 'en avance', es: 'con antelación', tip: '«an» vocal nasal', phraseFr: 'Je suis en avance', phraseEs: 'Llego con tiempo', blocks: ['Je', 'suis', 'en', 'avance'] },
      { id: 'clim-10', fr: 'le nuage', es: 'la nube', tip: '«u» francesa, «g» = /ʒ/', phraseFr: 'Il y a des nuages', phraseEs: 'Hay nubes', blocks: ['Il y a', 'des', 'nuages'] },
    ],
  },

  // ===================== B1 (4 topics · 40 cards) =====================
  {
    id: 'viajes_b1',
    title: 'Viajes e imprevistos',
    subtitle: 'Reservas, retrasos y planes pasados',
    icon: 'compass',
    level: 'B1',
    words: [
      { id: 'viaj-01', fr: 'une correspondance', es: 'un transbordo / conexión', tip: '«an» nasal', phraseFr: "J'ai raté ma correspondance", phraseEs: 'He perdido mi conexión', blocks: ["J'ai", 'raté', 'ma', 'correspondance'] },
      { id: 'viaj-02', fr: 'le retard', es: 'el retraso', tip: '«d» final muda', phraseFr: 'Le train a du retard', phraseEs: 'El tren lleva retraso', blocks: ['Le', 'train', 'a', 'du retard'] },
      { id: 'viaj-03', fr: 'annuler', es: 'cancelar', tip: '«er» = /e/', phraseFr: 'Je dois annuler mon vol', phraseEs: 'Debo cancelar mi vuelo', blocks: ['Je', 'dois', 'annuler', 'mon vol'] },
      { id: 'viaj-04', fr: 'rembourser', es: 'reembolsar', tip: '«em» nasal, «ou» = /u/', phraseFr: 'On peut me rembourser ?', phraseEs: '¿Me lo pueden reembolsar?', blocks: ['On', 'peut', 'me', 'rembourser ?'] },
      { id: 'viaj-05', fr: 'la valise', es: 'la maleta', tip: '«s» suave /z/', phraseFr: 'Ma valise est perdue', phraseEs: 'Mi maleta se ha perdido', blocks: ['Ma', 'valise', 'est', 'perdue'] },
      { id: 'viaj-06', fr: "l'hébergement", es: 'el alojamiento', tip: '«h» muda, «-ment» nasal', phraseFr: "L'hébergement est compris", phraseEs: 'El alojamiento está incluido', blocks: ["L'hébergement", 'est', 'compris'] },
      { id: 'viaj-07', fr: 'se renseigner', es: 'informarse', tip: '«gn» suena /ɲ/ (ñ)', phraseFr: 'Je vais me renseigner', phraseEs: 'Voy a informarme', blocks: ['Je', 'vais', 'me', 'renseigner'] },
      { id: 'viaj-08', fr: 'le séjour', es: 'la estancia', tip: '«é» cerrada, «ou» = /u/', phraseFr: "C'était un beau séjour", phraseEs: 'Fue una buena estancia', blocks: ["C'était", 'un', 'beau', 'séjour'] },
      { id: 'viaj-09', fr: 'le quai', es: 'el andén', tip: '«qu» = /k/, «ai» = /e/', phraseFr: 'Le train part du quai', phraseEs: 'El tren sale del andén', blocks: ['Le train', 'part', 'du', 'quai'] },
      { id: 'viaj-10', fr: 'à pied', es: 'a pie', tip: '«d» final muda', phraseFr: 'Nous y allons à pied', phraseEs: 'Vamos allí a pie', blocks: ['Nous', 'y allons', 'à', 'pied'] },
    ],
  },
  {
    id: 'tecnologia',
    title: 'Tecnología y comunicación',
    subtitle: 'Aplicaciones, red y hábitos digitales',
    icon: 'smartphone',
    level: 'B1',
    words: [
      { id: 'tech-01', fr: 'un ordinateur', es: 'un ordenador', tip: '«eu» redondeada', phraseFr: 'Mon ordinateur est lent', phraseEs: 'Mi ordenador va lento', blocks: ['Mon', 'ordinateur', 'est', 'lent'] },
      { id: 'tech-02', fr: 'le mot de passe', es: 'la contraseña', tip: '«t» final muda', phraseFr: "J'ai oublié mon mot de passe", phraseEs: 'Olvidé mi contraseña', blocks: ["J'ai oublié", 'mon', 'mot', 'de passe'] },
      { id: 'tech-03', fr: 'télécharger', es: 'descargar', tip: '«ch» = sh, «er» = /e/', phraseFr: "Je télécharge l'application", phraseEs: 'Descargo la aplicación', blocks: ['Je', 'télécharge', "l'application"] },
      { id: 'tech-04', fr: 'partager', es: 'compartir', tip: '«g» suave ante «e»', phraseFr: 'Je partage ce lien', phraseEs: 'Comparto este enlace', blocks: ['Je', 'partage', 'ce', 'lien'] },
      { id: 'tech-05', fr: 'le réseau', es: 'la red / cobertura', tip: '«eau» = /o/', phraseFr: "Il n'y a pas de réseau", phraseEs: 'No hay cobertura', blocks: ["Il n'y a", 'pas', 'de', 'réseau'] },
      { id: 'tech-06', fr: 'un fichier', es: 'un archivo', tip: '«ch» = sh, «ier» = /je/', phraseFr: "J'envoie le fichier", phraseEs: 'Envío el archivo', blocks: ["J'envoie", 'le', 'fichier'] },
      { id: 'tech-07', fr: 'mettre à jour', es: 'actualizar', tip: '«ou» = /u/', phraseFr: 'Il faut mettre à jour', phraseEs: 'Hay que actualizar', blocks: ['Il faut', 'mettre', 'à', 'jour'] },
      { id: 'tech-08', fr: 'la vie privée', es: 'la privacidad', tip: '«ée» cerrada y clara', phraseFr: 'Protéger la vie privée', phraseEs: 'Proteger la privacidad', blocks: ['Protéger', 'la', 'vie', 'privée'] },
      { id: 'tech-09', fr: 'un écran', es: 'una pantalla', tip: '«an» vocal nasal', phraseFr: 'Je regarde moins mon écran', phraseEs: 'Miro menos la pantalla', blocks: ['Je regarde', 'moins', 'mon', 'écran'] },
      { id: 'tech-10', fr: 'se déconnecter', es: 'desconectarse', tip: '«er» = /e/', phraseFr: "J'ai besoin de me déconnecter", phraseEs: 'Necesito desconectar', blocks: ["J'ai besoin", 'de', 'me', 'déconnecter'] },
    ],
  },
  {
    id: 'emociones',
    title: 'Emociones y relaciones',
    subtitle: 'Sentimientos, empatía y convivencia',
    icon: 'smile',
    level: 'B1',
    words: [
      { id: 'emo-01', fr: 'ravi de te voir', es: 'encantado de verte', tip: '«i» clara, «oi» = ua', phraseFr: 'Je suis ravi de te voir', phraseEs: 'Me alegro de verte', blocks: ['Je', 'suis', 'ravi', 'de te voir'] },
      { id: 'emo-02', fr: 'confiant', es: 'confiado', tip: '«on» y «an» nasales', phraseFr: 'Je me sens confiant', phraseEs: 'Me siento confiado', blocks: ['Je', 'me', 'sens', 'confiant'] },
      { id: 'emo-03', fr: 'inquiétant', es: 'preocupante', tip: '«qu» = /k/, «t» muda', phraseFr: "Ce n'est pas inquiétant", phraseEs: 'No es preocupante', blocks: ["Ce n'est", 'pas', 'inquiétant'] },
      { id: 'emo-04', fr: 'bienveillant', es: 'amable / comprensivo', tip: '«ill» = /j/, «t» muda', phraseFr: 'Un accueil très bienveillant', phraseEs: 'Una acogida muy cálida', blocks: ['Un accueil', 'très', 'bienveillant'] },
      { id: 'emo-05', fr: "s'entendre bien", es: 'llevarse bien', tip: '«en» nasal', phraseFr: 'On s’entend très bien', phraseEs: 'Nos llevamos muy bien', blocks: ['On', 's’entend', 'très', 'bien'] },
      { id: 'emo-06', fr: 'faire confiance', es: 'confiar en', tip: '«an» nasal, «c» = /s/', phraseFr: 'Je te fais confiance', phraseEs: 'Confío en ti', blocks: ['Je', 'te', 'fais', 'confiance'] },
      { id: 'emo-07', fr: 'déçu', es: 'decepcionado', tip: '«ç» = /s/, «u» francesa', phraseFr: 'Je suis un peu déçu', phraseEs: 'Estoy algo decepcionado', blocks: ['Je suis', 'un peu', 'déçu'] },
      { id: 'emo-08', fr: 'fier', es: 'orgulloso', tip: '«r» final sí suena', phraseFr: 'Je suis fier de toi', phraseEs: 'Estoy orgulloso de ti', blocks: ['Je suis', 'fier', 'de', 'toi'] },
      { id: 'emo-09', fr: 'la patience', es: 'la paciencia', tip: '«ti» suena /sj/', phraseFr: 'Il faut de la patience', phraseEs: 'Hace falta paciencia', blocks: ['Il faut', 'de la', 'patience'] },
      { id: 'emo-10', fr: 'se disputer', es: 'discutir', tip: '«u» francesa', phraseFr: 'Éviter de se disputer', phraseEs: 'Evitar discutir', blocks: ['Éviter', 'de', 'se', 'disputer'] },
    ],
  },
  {
    id: 'cultura',
    title: 'Cultura, cine y noticias',
    subtitle: 'Comentar obras, libros y actualidad',
    icon: 'film',
    level: 'B1',
    words: [
      { id: 'cult-01', fr: 'une exposition', es: 'una exposición', tip: '«tion» = /sjɔ̃/', phraseFr: "J'ai vu une exposition", phraseEs: 'He visto una exposición', blocks: ["J'ai", 'vu', 'une', 'exposition'] },
      { id: 'cult-02', fr: 'un roman', es: 'una novela', tip: '«an» vocal nasal', phraseFr: 'Je lis un roman policier', phraseEs: 'Leo una novela policiaca', blocks: ['Je lis', 'un', 'roman', 'policier'] },
      { id: 'cult-03', fr: 'le réalisateur', es: 'el director de cine', tip: '«s» suave /z/', phraseFr: "J'aime ce réalisateur", phraseEs: 'Me gusta este director', blocks: ["J'aime", 'ce', 'réalisateur'] },
      { id: 'cult-04', fr: 'le scénario', es: 'el guion', tip: '«sc» = /s/', phraseFr: 'Le scénario est original', phraseEs: 'El guion es original', blocks: ['Le', 'scénario', 'est', 'original'] },
      { id: 'cult-05', fr: 'émouvant', es: 'conmovedor', tip: '«ou» = /u/, «t» muda', phraseFr: 'Ce film est émouvant', phraseEs: 'Esta película es conmovedora', blocks: ['Ce film', 'est', 'émouvant'] },
      { id: 'cult-06', fr: 'un spectacle', es: 'un espectáculo', tip: '«e» final muda', phraseFr: 'Un spectacle en direct', phraseEs: 'Un espectáculo en directo', blocks: ['Un', 'spectacle', 'en', 'direct'] },
      { id: 'cult-07', fr: "l'actualité", es: 'la actualidad / noticias', tip: '«é» cerrada', phraseFr: "Je suis l'actualité", phraseEs: 'Sigo la actualidad', blocks: ['Je', 'suis', "l'actualité"] },
      { id: 'cult-08', fr: 'un débat', es: 'un debate', tip: '«t» final muda', phraseFr: 'Un débat intéressant', phraseEs: 'Un debate interesante', blocks: ['Un', 'débat', 'intéressant'] },
      { id: 'cult-09', fr: 'recommander', es: 'recomendar', tip: '«om» y «an» nasales', phraseFr: 'Je recommande ce livre', phraseEs: 'Recomiendo este libro', blocks: ['Je', 'recommande', 'ce', 'livre'] },
      { id: 'cult-10', fr: 'un chef-d’œuvre', es: 'una obra maestra', tip: '«f» muda en «chef-d’œuvre»', phraseFr: "C'est un vrai chef-d’œuvre", phraseEs: 'Es una verdadera obra maestra', blocks: ["C'est", 'un', 'vrai', 'chef-d’œuvre'] },
    ],
  },

  // ===================== B2 (4 topics · 40 cards) =====================
  {
    id: 'debate',
    title: 'Opiniones y debate',
    subtitle: 'Matizar, conceder y argumentar',
    icon: 'scale',
    level: 'B2',
    words: [
      { id: 'deb-01', fr: 'en revanche', es: 'en cambio / por otro lado', tip: '«ch» = sh, «en/an» nasales', phraseFr: "En revanche, c'est utile", phraseEs: 'En cambio, es útil', blocks: ['En', 'revanche,', "c'est", 'utile'] },
      { id: 'deb-02', fr: 'néanmoins', es: 'no obstante / sin embargo', tip: '«s» final muda', phraseFr: 'C’est lent, néanmoins fiable', phraseEs: 'Es lento, no obstante fiable', blocks: ['C’est lent,', 'néanmoins', 'fiable'] },
      { id: 'deb-03', fr: 'à vrai dire', es: 'a decir verdad', tip: '«ai» = e', phraseFr: 'À vrai dire, je doute', phraseEs: 'A decir verdad, dudo', blocks: ['À', 'vrai dire,', 'je', 'doute'] },
      { id: 'deb-04', fr: 'il vaut mieux', es: 'conviene más / vale más', tip: '«au» = /o/, «x» muda', phraseFr: 'Il vaut mieux vérifier', phraseEs: 'Vale más verificar', blocks: ['Il', 'vaut', 'mieux', 'vérifier'] },
      { id: 'deb-05', fr: 'nuancer', es: 'matizar', tip: '«u» francesa, «c» = /s/', phraseFr: 'Il faut nuancer ce point', phraseEs: 'Hay que matizar este punto', blocks: ['Il faut', 'nuancer', 'ce', 'point'] },
      { id: 'deb-06', fr: 'soutenir une thèse', es: 'sostener una postura', tip: '«th» = /t/, «è» abierta', phraseFr: 'Je soutiens cette idée', phraseEs: 'Apoyo esta idea', blocks: ['Je', 'soutiens', 'cette', 'idée'] },
      { id: 'deb-07', fr: 'bien que', es: 'aunque (+ subjuntivo)', tip: '«qu» = /k/', phraseFr: 'Bien qu’il soit tard', phraseEs: 'Aunque sea tarde', blocks: ['Bien', 'qu’il', 'soit', 'tard'] },
      { id: 'deb-08', fr: 'd’ailleurs', es: 'por cierto / además', tip: '«ill» = /j/, «s» muda', phraseFr: 'D’ailleurs, je suis prêt', phraseEs: 'Por cierto, estoy listo', blocks: ['D’ailleurs,', 'je', 'suis', 'prêt'] },
      { id: 'deb-09', fr: 'mettre en avant', es: 'destacar / poner de relieve', tip: '«en/an» nasales', phraseFr: 'Il met en avant ce fait', phraseEs: 'Destaca este hecho', blocks: ['Il met', 'en avant', 'ce', 'fait'] },
      { id: 'deb-10', fr: 'un compromis', es: 'un término medio / acuerdo', tip: '«s» final muda', phraseFr: 'Trouver un bon compromis', phraseEs: 'Encontrar un buen acuerdo', blocks: ['Trouver', 'un', 'bon', 'compromis'] },
    ],
  },
  {
    id: 'entorno_pro',
    title: 'Entorno profesional',
    subtitle: 'Negociación, objetivos y gestión',
    icon: 'award',
    level: 'B2',
    words: [
      { id: 'pro-01', fr: 'un délai', es: 'un plazo', tip: '«ai» = /ɛ/', phraseFr: 'Le délai est respecté', phraseEs: 'Se ha cumplido el plazo', blocks: ['Le', 'délai', 'est', 'respecté'] },
      { id: 'pro-02', fr: 'un enjeu', es: 'un desafío clave / reto', tip: '«en» nasal, «eu» redondeada', phraseFr: "C'est un enjeu majeur", phraseEs: 'Es un reto importante', blocks: ["C'est", 'un', 'enjeu', 'majeur'] },
      { id: 'pro-03', fr: 'mener à bien', es: 'llevar a buen término', tip: '«ien» nasal', phraseFr: 'Mener ce projet à bien', phraseEs: 'Sacar adelante este proyecto', blocks: ['Mener', 'ce projet', 'à', 'bien'] },
      { id: 'pro-04', fr: 'un bilan', es: 'un balance / resumen', tip: '«an» vocal nasal', phraseFr: 'Faire un bilan clair', phraseEs: 'Hacer un balance claro', blocks: ['Faire', 'un', 'bilan', 'clair'] },
      { id: 'pro-05', fr: 'embaucher', es: 'contratar', tip: '«em» nasal, «au» = /o/', phraseFr: "L'équipe va embaucher", phraseEs: 'El equipo va a contratar', blocks: ["L'équipe", 'va', 'embaucher'] },
      { id: 'pro-06', fr: 'négocier', es: 'negociar', tip: '«ci» = /sj/', phraseFr: 'Nous devons négocier', phraseEs: 'Debemos negociar', blocks: ['Nous', 'devons', 'négocier'] },
      { id: 'pro-07', fr: 'efficace', es: 'eficaz', tip: '«c» ante «e» = /s/', phraseFr: 'Une méthode très efficace', phraseEs: 'Un método muy eficaz', blocks: ['Une méthode', 'très', 'efficace'] },
      { id: 'pro-08', fr: 'un retour', es: 'una valoración / feedback', tip: '«ou» = /u/', phraseFr: 'Merci pour ton retour', phraseEs: 'Gracias por tu valoración', blocks: ['Merci', 'pour', 'ton', 'retour'] },
      { id: 'pro-09', fr: 'le télétravail', es: 'el teletrabajo', tip: '«ail» suena /aj/', phraseFr: 'Le télétravail se développe', phraseEs: 'El teletrabajo avanza', blocks: ['Le', 'télétravail', 'se', 'développe'] },
      { id: 'pro-10', fr: 'une échéance', es: 'una fecha límite', tip: '«ch» = sh, «an» nasal', phraseFr: "L'échéance approche vite", phraseEs: 'La fecha límite se acerca', blocks: ["L'échéance", 'approche', 'vite'] },
    ],
  },
  {
    id: 'sociedad',
    title: 'Sociedad y medio ambiente',
    subtitle: 'Sostenibilidad, ciudad y bienestar',
    icon: 'globe',
    level: 'B2',
    words: [
      { id: 'soc-01', fr: 'le développement durable', es: 'el desarrollo sostenible', tip: '«u» francesa', phraseFr: 'Viser le développement durable', phraseEs: 'Apuntar a la sostenibilidad', blocks: ['Viser', 'le développement', 'durable'] },
      { id: 'soc-02', fr: 'le gaspillage', es: 'el desperdicio / derroche', tip: '«ill» suena /j/', phraseFr: 'Réduire le gaspillage', phraseEs: 'Reducir el desperdicio', blocks: ['Réduire', 'le', 'gaspillage'] },
      { id: 'soc-03', fr: 'les énergies renouvelables', es: 'las energías renovables', tip: '«ou» = /u/', phraseFr: 'Des énergies renouvelables', phraseEs: 'Energías renovables', blocks: ['Des', 'énergies', 'renouvelables'] },
      { id: 'soc-04', fr: 'sensibiliser', es: 'concienciar', tip: '«en» nasal, «s» = /z/', phraseFr: 'Sensibiliser les citoyens', phraseEs: 'Concienciar a la ciudadanía', blocks: ['Sensibiliser', 'les', 'citoyens'] },
      { id: 'soc-05', fr: 'une inégalité', es: 'una desigualdad', tip: '«é» cerrada', phraseFr: 'Lutter contre les inégalités', phraseEs: 'Luchar contra las desigualdades', blocks: ['Lutter', 'contre', 'les inégalités'] },
      { id: 'soc-06', fr: 'le recyclage', es: 'el reciclaje', tip: '«g» suave ante «e»', phraseFr: 'Favoriser le recyclage', phraseEs: 'Favorecer el reciclaje', blocks: ['Favoriser', 'le', 'recyclage'] },
      { id: 'soc-07', fr: 'un mode de vie', es: 'un estilo de vida', tip: '«e» final muda', phraseFr: 'Changer de mode de vie', phraseEs: 'Cambiar de estilo de vida', blocks: ['Changer', 'de mode', 'de vie'] },
      { id: 'soc-08', fr: 'la cohésion', es: 'la cohesión', tip: '«h» muda, «s» = /z/', phraseFr: 'Renforcer la cohésion', phraseEs: 'Reforzar la cohesión', blocks: ['Renforcer', 'la', 'cohésion'] },
      { id: 'soc-09', fr: 'à long terme', es: 'a largo plazo', tip: '«g» final muda', phraseFr: 'Agir à long terme', phraseEs: 'Actuar a largo plazo', blocks: ['Agir', 'à', 'long', 'terme'] },
      { id: 'soc-10', fr: 'la mobilité douce', es: 'la movilidad sostenible', tip: '«ou» = /u/', phraseFr: 'Encourager la mobilité douce', phraseEs: 'Fomentar la movilidad sostenible', blocks: ['Encourager', 'la mobilité', 'douce'] },
    ],
  },
  {
    id: 'expresiones_b2',
    title: 'Matices y expresiones',
    subtitle: 'Giros naturales del francés real',
    icon: 'sparkles',
    level: 'B2',
    words: [
      { id: 'exp-01', fr: 'avoir le trac', es: 'tener nervios antes de actuar', tip: '«c» final suena', phraseFr: "J'ai un peu le trac", phraseEs: 'Tengo un poco de nervios', blocks: ["J'ai", 'un peu', 'le', 'trac'] },
      { id: 'exp-02', fr: 'tomber à pic', es: 'venir como anillo al dedo', tip: '«om» nasal, «c» suena', phraseFr: 'Ce conseil tombe à pic', phraseEs: 'Este consejo viene genial', blocks: ['Ce conseil', 'tombe', 'à', 'pic'] },
      { id: 'exp-03', fr: 'faire le point', es: 'hacer balance / revisar', tip: '«oin» nasal, «t» muda', phraseFr: 'On fait le point demain', phraseEs: 'Revisamos todo mañana', blocks: ['On fait', 'le point', 'demain'] },
      { id: 'exp-04', fr: 'y voir plus clair', es: 'verlo más claro', tip: '«ai» = e, «r» suena', phraseFr: "J'y vois plus clair", phraseEs: 'Lo veo más claro', blocks: ["J'y", 'vois', 'plus', 'clair'] },
      { id: 'exp-05', fr: 'prendre du recul', es: 'tomar perspectiva', tip: '«l» final suena', phraseFr: 'Il faut prendre du recul', phraseEs: 'Conviene tomar perspectiva', blocks: ['Il faut', 'prendre', 'du recul'] },
      { id: 'exp-06', fr: 'en fin de compte', es: 'al fin y al cabo', tip: '«p» muda en «compte»', phraseFr: 'En fin de compte, oui', phraseEs: 'Al fin y al cabo, sí', blocks: ['En fin', 'de compte,', 'oui'] },
      { id: 'exp-07', fr: 'avoir la tête ailleurs', es: 'estar en las nubes', tip: '«ill» = /j/', phraseFr: "J'ai la tête ailleurs", phraseEs: 'Estoy despistado', blocks: ["J'ai", 'la tête', 'ailleurs'] },
      { id: 'exp-08', fr: 'quitte à', es: 'ya puestos a / aunque cueste', tip: '«qu» = /k/', phraseFr: 'Quitte à recommencer demain', phraseEs: 'Aunque toque empezar mañana', blocks: ['Quitte à', 'recommencer', 'demain'] },
      { id: 'exp-09', fr: 'coup de pouce', es: 'un empujón / pequeña ayuda', tip: '«p» muda en «coup»', phraseFr: 'Merci pour ce coup de pouce', phraseEs: 'Gracias por esta ayuda', blocks: ['Merci', 'pour ce', 'coup de pouce'] },
      { id: 'exp-10', fr: 'ça vaut le coup', es: 'merece la pena', tip: '«au» = /o/, «p» muda', phraseFr: 'Franchement, ça vaut le coup', phraseEs: 'Sinceramente, merece la pena', blocks: ['Franchement,', 'ça vaut', 'le coup'] },
    ],
  },

  // ===================== GRAMÁTICA Y VERBOS (6 decks · 60 cards, A1 -> B2) =====================
  {
    id: 'verbos_esenciales',
    title: 'être, avoir, aller y faire',
    subtitle: 'Los 4 verbos imprescindibles en presente',
    icon: 'grammar',
    level: 'A1',
    kind: 'grammar',
    words: [
      { id: 've-01', fr: 'je suis', es: 'yo soy / estoy (être)', tip: '«s» final muda · être cubre ser y estar', phraseFr: "Je suis prêt aujourd'hui", phraseEs: 'Estoy listo hoy', blocks: ['Je', 'suis', 'prêt', "aujourd'hui"] },
      { id: 've-02', fr: 'nous sommes', es: 'nosotros somos / estamos (être)', tip: '«-mes» casi muda (/sɔm/)', phraseFr: 'Nous sommes en France', phraseEs: 'Estamos en Francia', blocks: ['Nous', 'sommes', 'en', 'France'] },
      { id: 've-03', fr: 'vous êtes', es: 'ustedes son / usted está (être)', tip: 'Enlace /z/ obligatorio: vous‿êtes', phraseFr: 'Vous êtes très gentil', phraseEs: 'Usted es muy amable', blocks: ['Vous', 'êtes', 'très', 'gentil'] },
      { id: 've-04', fr: "j'ai", es: 'yo tengo (avoir)', tip: "Contracción obligatoria je + ai → j'ai", phraseFr: "J'ai une bonne idée", phraseEs: 'Tengo una buena idea', blocks: ["J'ai", 'une', 'bonne', 'idée'] },
      { id: 've-05', fr: 'elle a', es: 'ella tiene (avoir)', tip: 'Sin tilde: «a» = verbo; «à» = preposición', phraseFr: 'Elle a un chat noir', phraseEs: 'Ella tiene un gato negro', blocks: ['Elle', 'a', 'un', 'chat noir'] },
      { id: 've-06', fr: 'ils ont', es: 'ellos tienen (avoir)', tip: 'Enlace /z/: ils‿ont (no confundir con ils sont)', phraseFr: 'Ils ont beaucoup de temps', phraseEs: 'Ellos tienen mucho tiempo', blocks: ['Ils', 'ont', 'beaucoup', 'de temps'] },
      { id: 've-07', fr: 'je vais', es: 'yo voy (aller)', tip: '«ai» = /ɛ/ · forma el futuro cercano sin «à»', phraseFr: 'Je vais étudier demain', phraseEs: 'Voy a estudiar mañana', blocks: ['Je', 'vais', 'étudier', 'demain'] },
      { id: 've-08', fr: 'ils vont', es: 'ellos van (aller)', tip: '«on» nasal, «t» final muda', phraseFr: 'Ils vont à la gare', phraseEs: 'Ellos van a la estación', blocks: ['Ils', 'vont', 'à la', 'gare'] },
      { id: 've-09', fr: 'je fais', es: 'yo hago (faire)', tip: 'je, tu e il suenan igual (/fɛ/)', phraseFr: 'Je fais du sport', phraseEs: 'Hago deporte', blocks: ['Je', 'fais', 'du', 'sport'] },
      { id: 've-10', fr: 'vous faites', es: 'usted hace / hacéis (faire)', tip: 'Forma irregular (no *faisez)', phraseFr: 'Que faites-vous ce soir ?', phraseEs: '¿Qué hace esta noche?', blocks: ['Que', 'faites-vous', 'ce', 'soir ?'] },
    ],
  },
  {
    id: 'verbos_er',
    title: 'Verbos regulares en -er',
    subtitle: 'El patrón del 80% de los verbos franceses',
    icon: 'grammar',
    level: 'A1',
    kind: 'grammar',
    words: [
      { id: 'ver-01', fr: 'je parle', es: 'yo hablo (parler)', tip: 'Quita -er y añade -e (/paʁl/)', phraseFr: 'Je parle un peu français', phraseEs: 'Hablo un poco de francés', blocks: ['Je', 'parle', 'un peu', 'français'] },
      { id: 'ver-02', fr: 'tu parles', es: 'tú hablas (parler)', tip: '«-es» final muda: suena igual que je parle', phraseFr: 'Tu parles très bien', phraseEs: 'Hablas muy bien', blocks: ['Tu', 'parles', 'très', 'bien'] },
      { id: 'ver-03', fr: 'il travaille', es: 'él trabaja (travailler)', tip: '«ill» = /j/, «e» final muda', phraseFr: 'Il travaille au bureau', phraseEs: 'Él trabaja en la oficina', blocks: ['Il', 'travaille', 'au', 'bureau'] },
      { id: 'ver-04', fr: 'nous parlons', es: 'nosotros hablamos (parler)', tip: 'Terminación nasal -ons (/ɔ̃/)', phraseFr: 'Nous parlons chaque jour', phraseEs: 'Hablamos cada día', blocks: ['Nous', 'parlons', 'chaque', 'jour'] },
      { id: 'ver-05', fr: 'vous écoutez', es: 'usted escucha / escucháis (écouter)', tip: 'Terminación -ez suena /e/ cerrada', phraseFr: 'Vous écoutez la radio', phraseEs: 'Usted escucha la radio', blocks: ['Vous', 'écoutez', 'la', 'radio'] },
      { id: 'ver-06', fr: 'ils mangent', es: 'ellos comen (manger)', tip: '«-ent» verbal NUNCA suena (/mɑ̃ʒ/)', phraseFr: 'Ils mangent au restaurant', phraseEs: 'Ellos comen en el restaurante', blocks: ['Ils', 'mangent', 'au', 'restaurant'] },
      { id: 'ver-07', fr: 'nous mangeons', es: 'nosotros comemos (manger)', tip: 'Añade «e» antes de -ons para mantener /ʒ/', phraseFr: 'Nous mangeons du fromage', phraseEs: 'Comemos queso', blocks: ['Nous', 'mangeons', 'du', 'fromage'] },
      { id: 'ver-08', fr: 'nous commençons', es: 'nosotros empezamos (commencer)', tip: 'Usa «ç» antes de -ons para mantener /s/', phraseFr: 'Nous commençons à neuf heures', phraseEs: 'Empezamos a las nueve', blocks: ['Nous', 'commençons', 'à neuf', 'heures'] },
      { id: 'ver-09', fr: "j'habite", es: 'yo vivo (habiter)', tip: "«h» muda → contracción obligatoria j'habite", phraseFr: "J'habite en Espagne", phraseEs: 'Vivo en España', blocks: ["J'habite", 'en', 'Espagne'] },
      { id: 'ver-10', fr: "j'aime", es: 'me gusta / amo (aimer)', tip: "je + aime → j'aime (/ʒɛm/)", phraseFr: "J'aime apprendre le français", phraseEs: 'Me gusta aprender francés', blocks: ["J'aime", 'apprendre', 'le', 'français'] },
    ],
  },
  {
    id: 'articulos_negacion',
    title: 'Artículos, elisión y negación',
    subtitle: "Usar le/la/l', «ne...pas» y «Est-ce que»",
    icon: 'grammar',
    level: 'A1',
    kind: 'grammar',
    words: [
      { id: 'an-01', fr: "l'ami", es: "el amigo (contracción l')", tip: "Ante vocal, le/la se contraen en «l'»", phraseFr: "C'est l'ami de Luc", phraseEs: 'Es el amigo de Luc', blocks: ["C'est", "l'ami", 'de', 'Luc'] },
      { id: 'an-02', fr: "l'heure", es: "la hora (contracción ante h)", tip: "«h» muda: la + heure → l'heure", phraseFr: "C'est l'heure du café", phraseEs: 'Es la hora del café', blocks: ["C'est", "l'heure", 'du', 'café'] },
      { id: 'an-03', fr: 'des livres', es: 'unos libros (artículo plural)', tip: '«des» sirve para masculino y femenino plural', phraseFr: "J'ai des livres français", phraseEs: 'Tengo unos libros franceses', blocks: ["J'ai", 'des', 'livres', 'français'] },
      { id: 'an-04', fr: 'du pain', es: 'pan / algo de pan (partitivo)', tip: 'de + le se fusiona siempre en «du»', phraseFr: 'Je voudrais du pain', phraseEs: 'Quisiera pan', blocks: ['Je', 'voudrais', 'du', 'pain'] },
      { id: 'an-05', fr: 'je ne suis pas', es: 'no soy / no estoy (negación)', tip: 'ne + verbo + pas rodean al verbo', phraseFr: 'Je ne suis pas pressé', phraseEs: 'No tengo prisa', blocks: ['Je', 'ne suis', 'pas', 'pressé'] },
      { id: 'an-06', fr: "je n'ai pas", es: "no tengo (elisión n')", tip: "Ante vocal, ne se contrae en «n'»", phraseFr: "Je n'ai pas de clé", phraseEs: 'No tengo llave', blocks: ['Je', "n'ai", 'pas', 'de clé'] },
      { id: 'an-07', fr: "ce n'est pas", es: "no es (negación de c'est)", tip: "Negación fija: c'est ↔ ce n'est pas", phraseFr: "Ce n'est pas compliqué", phraseEs: 'No es complicado', blocks: ['Ce', "n'est", 'pas', 'compliqué'] },
      { id: 'an-08', fr: 'est-ce que tu es', es: '¿eres / estás tú? (pregunta)', tip: 'Est-ce que + frase normal sin invertir', phraseFr: 'Est-ce que tu es prêt ?', phraseEs: '¿Estás listo?', blocks: ['Est-ce que', 'tu', 'es', 'prêt ?'] },
      { id: 'an-09', fr: "est-ce qu'il a", es: '¿tiene él? (pregunta + elisión)', tip: "Ante vocal: que → qu'", phraseFr: "Est-ce qu'il a du temps ?", phraseEs: '¿Tiene él tiempo?', blocks: ['Est-ce', "qu'il", 'a', 'du temps ?'] },
      { id: 'an-10', fr: 'je ne comprends pas', es: 'no entiendo (negación verbal)', tip: '«d» y «s» finales mudas en comprends', phraseFr: 'Désolé, je ne comprends pas', phraseEs: 'Lo siento, no entiendo', blocks: ['Désolé,', 'je ne', 'comprends', 'pas'] },
    ],
  },
  {
    id: 'pasado_a2',
    title: 'Passé composé e imparfait',
    subtitle: 'Contar qué hiciste y describir recuerdos',
    icon: 'grammar',
    level: 'A2',
    kind: 'grammar',
    words: [
      { id: 'pas-01', fr: "j'ai parlé", es: 'hablé / he hablado', tip: 'Passé composé regular (-er → -é)', phraseFr: "Hier, j'ai parlé avec Marc", phraseEs: 'Ayer hablé con Marc', blocks: ['Hier,', "j'ai", 'parlé', 'avec Marc'] },
      { id: 'pas-02', fr: "j'ai mangé", es: 'comí / he comido', tip: 'Participio -é suena /e/', phraseFr: "J'ai mangé une crêpe", phraseEs: 'Comí una crepe', blocks: ["J'ai", 'mangé', 'une', 'crêpe'] },
      { id: 'pas-03', fr: "j'ai pris", es: 'tomé / cogí (prendre)', tip: 'Participio irregular de prendre: pris', phraseFr: "J'ai pris le métro tôt", phraseEs: 'Tomé el metro temprano', blocks: ["J'ai", 'pris', 'le métro', 'tôt'] },
      { id: 'pas-04', fr: 'je suis allé', es: 'fui (aller con être)', tip: 'Los verbos de movimiento usan «être»', phraseFr: 'Je suis allé à Paris', phraseEs: 'Fui a París', blocks: ['Je', 'suis', 'allé', 'à Paris'] },
      { id: 'pas-05', fr: 'elle est arrivée', es: 'ella llegó (concordancia)', tip: 'Con être, añade -e en femenino', phraseFr: 'Elle est arrivée ce matin', phraseEs: 'Ella llegó esta mañana', blocks: ['Elle est', 'arrivée', 'ce', 'matin'] },
      { id: 'pas-06', fr: "je n'ai pas compris", es: 'no entendí / no he entendido', tip: 'ne ... pas rodea siempre al auxiliar', phraseFr: "Je n'ai pas compris la question", phraseEs: 'No entendí la pregunta', blocks: ['Je', "n'ai pas", 'compris', 'la question'] },
      { id: 'pas-07', fr: "j'étais", es: 'yo era / estaba (imparfait)', tip: 'Única raíz irregular del imparfait: être → ét-', phraseFr: "Quand j'étais jeune", phraseEs: 'Cuando era joven', blocks: ['Quand', "j'étais", 'jeune'] },
      { id: 'pas-08', fr: "c'était", es: 'era / fue (valoración pasada)', tip: 'Imprescindible para opinar sobre el pasado', phraseFr: "C'était vraiment super", phraseEs: 'Fue realmente genial', blocks: ["C'était", 'vraiment', 'super'] },
      { id: 'pas-09', fr: 'il faisait beau', es: 'hacía buen tiempo (imparfait)', tip: 'Clima y escenario siempre en imparfait', phraseFr: 'Il faisait beau à Lyon', phraseEs: 'Hacía buen tiempo en Lyon', blocks: ['Il', 'faisait', 'beau', 'à Lyon'] },
      { id: 'pas-10', fr: 'nous avions', es: 'nosotros teníamos (imparfait)', tip: 'Raíz de «nous avons» + -ions', phraseFr: 'Nous avions un petit chien', phraseEs: 'Teníamos un perro pequeño', blocks: ['Nous', 'avions', 'un', 'petit chien'] },
    ],
  },
  {
    id: 'verbos_modales_b1',
    title: 'Poder, querer, tomar y pronombres',
    subtitle: 'Verbos irregulares clave + «en» e «y»',
    icon: 'grammar',
    level: 'B1',
    kind: 'grammar',
    words: [
      { id: 'vb1-01', fr: 'je peux', es: 'yo puedo (pouvoir)', tip: 'je peux, tu peux, il peut (/pø/)', phraseFr: 'Je peux vous aider ?', phraseEs: '¿Puedo ayudarle?', blocks: ['Je', 'peux', 'vous', 'aider ?'] },
      { id: 'vb1-02', fr: 'vous pouvez', es: 'usted puede (pouvoir)', tip: 'Clave para pedir con educación', phraseFr: 'Vous pouvez répéter ?', phraseEs: '¿Puede repetir?', blocks: ['Vous', 'pouvez', 'répéter ?'] },
      { id: 'vb1-03', fr: 'je voudrais', es: 'quisiera (condicional cortés)', tip: 'Mucho más educado que «je veux»', phraseFr: 'Je voudrais réserver une table', phraseEs: 'Quisiera reservar una mesa', blocks: ['Je voudrais', 'réserver', 'une', 'table'] },
      { id: 'vb1-04', fr: 'ils veulent', es: 'ellos quieren (vouloir)', tip: 'Raíz fuerte veul- + -ent muda', phraseFr: 'Ils veulent partir demain', phraseEs: 'Ellos quieren salir mañana', blocks: ['Ils', 'veulent', 'partir', 'demain'] },
      { id: 'vb1-05', fr: 'je prends', es: 'yo tomo (prendre)', tip: '«d» y «s» finales mudas', phraseFr: 'Je prends un aller simple', phraseEs: 'Tomo un billete de ida', blocks: ['Je prends', 'un aller', 'simple'] },
      { id: 'vb1-06', fr: 'ils prennent', es: 'ellos toman (prendre)', tip: 'Duplica la «n» antes de -ent muda', phraseFr: 'Ils prennent toujours le bus', phraseEs: 'Siempre toman el autobús', blocks: ['Ils', 'prennent', 'toujours', 'le bus'] },
      { id: 'vb1-07', fr: 'je sais', es: 'yo sé (savoir)', tip: 'je sais, tu sais, il sait (/sɛ/)', phraseFr: 'Je sais parler un peu', phraseEs: 'Sé hablar un poco', blocks: ['Je', 'sais', 'parler', 'un peu'] },
      { id: 'vb1-08', fr: "j'en veux", es: 'quiero (de eso / cantidad)', tip: '«en» sustituye «de + cosa» o cantidades', phraseFr: "Du thé ? Oui, j'en veux bien", phraseEs: '¿Té? Sí, quiero un poco', blocks: ['Du thé ?', 'Oui,', "j'en", 'veux bien'] },
      { id: 'vb1-09', fr: "j'y vais", es: 'voy allí (pronombre y)', tip: '«y» sustituye un lugar o «à + cosa»', phraseFr: "J'y vais tout de suite", phraseEs: 'Voy allí ahora mismo', blocks: ["J'y", 'vais', 'tout de', 'suite'] },
      { id: 'vb1-10', fr: 'je lui parle', es: 'le hablo (COI él/ella)', tip: '«lui» sustituye «à lui» y «à elle»', phraseFr: 'Je lui parle ce soir', phraseEs: 'Le hablo esta noche', blocks: ['Je', 'lui', 'parle', 'ce soir'] },
    ],
  },
  {
    id: 'tiempos_b2',
    title: 'Futuro, condicional y subjuntivo',
    subtitle: 'Hipótesis con «si» y subjuntivo B2',
    icon: 'grammar',
    level: 'B2',
    kind: 'grammar',
    words: [
      { id: 'tb2-01', fr: 'je parlerai', es: 'yo hablaré (futur simple)', tip: 'Infinitivo + -ai (terminación de avoir)', phraseFr: 'Demain, je parlerai plus vite', phraseEs: 'Mañana hablaré más rápido', blocks: ['Demain,', 'je', 'parlerai', 'plus vite'] },
      { id: 'tb2-02', fr: 'nous partirons', es: 'partiremos (futur simple)', tip: 'Infinitivo + -ons', phraseFr: 'Nous partirons en été', phraseEs: 'Partiremos en verano', blocks: ['Nous', 'partirons', 'en', 'été'] },
      { id: 'tb2-03', fr: 'je voyagerais', es: 'yo viajaría (conditionnel)', tip: 'Raíz de futuro + -ais (imparfait)', phraseFr: 'Je voyagerais en train', phraseEs: 'Viajaría en tren', blocks: ['Je', 'voyagerais', 'en', 'train'] },
      { id: 'tb2-04', fr: "j'aimerais", es: 'me gustaría (conditionnel)', tip: 'Ideal para deseos y sugerencias', phraseFr: "J'aimerais découvrir Marseille", phraseEs: 'Me gustaría conocer Marsella', blocks: ["J'aimerais", 'découvrir', 'Marseille'] },
      { id: 'tb2-05', fr: "si j'avais", es: 'si tuviera (si + imparfait)', tip: 'NUNCA condicional detrás de «si»', phraseFr: "Si j'avais le temps, j'irais", phraseEs: 'Si tuviera tiempo, iría', blocks: ["Si j'avais", 'le temps,', "j'irais"] },
      { id: 'tb2-06', fr: 'il faut que je sois', es: 'hace falta que esté (subj.)', tip: '«il faut que» activa subjuntivo', phraseFr: 'Il faut que je sois prêt', phraseEs: 'Hace falta que esté listo', blocks: ['Il faut', 'que', 'je sois', 'prêt'] },
      { id: 'tb2-07', fr: "bien qu'il soit", es: 'aunque sea / esté (subj.)', tip: '«bien que» exige siempre subjuntivo', phraseFr: "Bien qu'il soit tard, on reste", phraseEs: 'Aunque sea tarde, nos quedamos', blocks: ["Bien qu'il", 'soit tard,', 'on', 'reste'] },
      { id: 'tb2-08', fr: 'pour que tu comprennes', es: 'para que entiendas (subj.)', tip: 'Finalidad con sujetos distintos → subjuntivo', phraseFr: 'Je répète pour que tu comprennes', phraseEs: 'Repito para que entiendas', blocks: ['Je répète', 'pour que', 'tu', 'comprennes'] },
      { id: 'tb2-09', fr: "bien qu'il pleuve", es: 'aunque llueva (subj. pleuvoir)', tip: 'Subjuntivo irregular de pleuvoir: pleuve', phraseFr: "Bien qu'il pleuve, je marche", phraseEs: 'Aunque llueva, camino', blocks: ["Bien qu'il", 'pleuve,', 'je', 'marche'] },
      { id: 'tb2-10', fr: "j'aurais voulu", es: 'habría querido (cond. pasado)', tip: 'Condicional de avoir + participio', phraseFr: "J'aurais voulu venir aussi", phraseEs: 'Habría querido venir también', blocks: ["J'aurais", 'voulu', 'venir', 'aussi'] },
    ],
  },
];

export class VocabCatalog {
  readonly topics: Topic[];
  private readonly byTopic = new Map<string, Topic>();
  private readonly byWordId = new Map<string, WordCard>();
  private readonly byLevel = new Map<CEFRLevel, WordCard[]>();

  constructor() {
    this.topics = RAW_TOPICS.map((rt) => {
      const kind: TopicKind = rt.kind ?? 'vocab';
      const words: WordCard[] = rt.words.map((rw) => ({
        ...rw,
        topicId: rt.id,
        level: rt.level,
        ipa: compilePhrase(rw.fr).fullIpa,
        phraseIpa: compilePhrase(rw.phraseFr).fullIpa,
      }));
      return { id: rt.id, title: rt.title, subtitle: rt.subtitle, icon: rt.icon, level: rt.level, kind, words };
    });

    for (const t of this.topics) {
      this.byTopic.set(t.id, t);
      const levelList = this.byLevel.get(t.level) ?? [];
      for (const w of t.words) {
        this.byWordId.set(w.id, w);
        levelList.push(w);
      }
      this.byLevel.set(t.level, levelList);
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

  /**
   * Builds a session of up to 10 DISTINCT words (zero repeated wordIds within a session!).
   * Uses a varied rhythm of listen_pick, es_to_fr, and build_phrase steps.
   */
  buildSession(
    topicId: string,
    priorityWordIds: string[],
    seed: number,
    seenWordIds?: Set<string>
  ): PracticeSession {
    const topic = this.byTopic.get(topicId);
    if (!topic) throw new Error(`Tema no encontrado: ${topicId}`);
    if (topic.words.length < 4) throw new Error(`El tema ${topicId} no tiene suficientes palabras`);

    const rng = mulberry32(seed);
    const targetCount = Math.min(PRACTICE_SESSION_SIZE, topic.words.length);
    const chosen: WordCard[] = [];
    const seen = new Set<string>();

    for (const id of priorityWordIds) {
      if (chosen.length === targetCount) break;
      const w = this.byWordId.get(id);
      if (w && w.topicId === topic.id && !seen.has(w.id)) {
        chosen.push(w);
        seen.add(w.id);
      }
    }

    const remaining = topic.words.filter((w) => !seen.has(w.id));
    shuffleInPlace(remaining, rng);
    for (const w of remaining) {
      if (chosen.length === targetCount) break;
      chosen.push(w);
      seen.add(w.id);
    }

    // Balanced step pattern for 10 unique words: 4 listen_pick, 3 es_to_fr, 3 build_phrase
    const pattern: StepType[] = [
      'listen_pick',
      'es_to_fr',
      'listen_pick',
      'build_phrase',
      'es_to_fr',
      'listen_pick',
      'build_phrase',
      'es_to_fr',
      'listen_pick',
      'build_phrase',
    ];

    const distractorPool =
      topic.words.length >= 4 ? topic.words : (this.byLevel.get(topic.level) ?? topic.words);

    const newWords: IntroWord[] = seenWordIds
      ? chosen
          .filter((w) => !seenWordIds.has(w.id))
          .map((w) => ({ id: w.id, fr: w.fr, es: w.es, ipa: w.ipa, tip: w.tip }))
      : [];

    const steps: PracticeStep[] = chosen.map((word, i) => {
      const type = pattern[i % pattern.length];
      const isNew = seenWordIds ? !seenWordIds.has(word.id) : false;
      if (type === 'listen_pick') {
        return {
          stepIndex: i + 1,
          type,
          wordId: word.id,
          prompt: `¿Qué significa «${word.fr}»?`,
          french: word.fr,
          spanish: word.es,
          tip: word.tip,
          ipa: word.ipa,
          isNew,
          options: pickOptions(distractorPool, this.byLevel.get(topic.level) ?? [], word.id, true, rng),
          expected: word.es,
        };
      }
      if (type === 'es_to_fr') {
        return {
          stepIndex: i + 1,
          type,
          wordId: word.id,
          prompt: `¿Cómo se dice «${word.es}»?`,
          french: word.fr,
          spanish: word.es,
          tip: word.tip,
          ipa: word.ipa,
          isNew,
          options: pickOptions(distractorPool, this.byLevel.get(topic.level) ?? [], word.id, false, rng),
          expected: word.fr,
        };
      }
      return {
        stepIndex: i + 1,
        type,
        wordId: word.id,
        prompt: `Ordena: «${word.phraseEs}»`,
        french: word.phraseFr,
        spanish: word.phraseEs,
        tip: word.tip,
        ipa: word.phraseIpa,
        isNew,
        blocks: shuffleBlocks(word.blocks, rng),
        expected: word.phraseFr,
      };
    });

    return {
      sessionId: `sess-${topic.id}-${seed}`,
      topicId: topic.id,
      topicTitle: topic.title,
      topicLevel: topic.level,
      topicKind: topic.kind,
      totalSteps: steps.length,
      newWords,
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

function pickOptions(
  pool: WordCard[],
  fallbackPool: WordCard[],
  targetId: string,
  spanish: boolean,
  rng: () => number
): string[] {
  let targetVal = '';
  const distractors: string[] = [];
  for (const w of pool) {
    const val = spanish ? w.es : w.fr;
    if (w.id === targetId) targetVal = val;
    else distractors.push(val);
  }
  shuffleInPlace(distractors, rng);

  const opts = [targetVal];
  const addUnique = (val: string) => {
    const norm = val.trim().toLowerCase();
    if (norm && !opts.some((o) => o.trim().toLowerCase() === norm)) {
      opts.push(val);
    }
  };

  for (const d of distractors) {
    if (opts.length === 4) break;
    addUnique(d);
  }
  if (opts.length < 4) {
    const extras = fallbackPool.filter((w) => w.id !== targetId).map((w) => (spanish ? w.es : w.fr));
    shuffleInPlace(extras, rng);
    for (const d of extras) {
      if (opts.length === 4) break;
      addUnique(d);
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
