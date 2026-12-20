// Friendly French answer checker with clear word-by-word diagnostics.
import { compilePhrase, type PhraseAnalysis } from './phonetics.js';

export type DiagnosticCode =
  | 'EXACT_MATCH'
  | 'ACCENT_WARNING'
  | 'ELISION_MISSING'
  | 'GENDER_MISMATCH'
  | 'NEGATION_INCOMPLETE'
  | 'WORD_ORDER'
  | 'TOKEN_MISMATCH'
  | 'EMPTY_INPUT';

export interface TokenDiff {
  position: number;
  expected: string;
  actual: string;
  status: 'ok' | 'accent' | 'wrong' | 'missing' | 'extra';
}

export interface Diagnostic {
  passed: boolean;
  exact: boolean;
  code: DiagnosticCode;
  headline: string;
  explanation: string;
  ruleFix?: string;
  userInput: string;
  matchedTarget: string;
  diffs: TokenDiff[];
  targetPhonetics: PhraseAnalysis;
}

export function checkSyntax(userInput: string, acceptedTargets: string[]): Diagnostic {
  const trimmed = userInput.trim();
  const primary = acceptedTargets[0] ?? '';

  if (!trimmed) {
    return {
      passed: false,
      exact: false,
      code: 'EMPTY_INPUT',
      headline: 'Respuesta vacía',
      explanation: 'Escribe o construye tu respuesta en francés para comprobarla.',
      userInput,
      matchedTarget: primary,
      diffs: [],
      targetPhonetics: compilePhrase(primary),
    };
  }

  const normUser = normalizeStrict(trimmed);
  const foldUser = stripDiacritics(normUser);

  for (const target of acceptedTargets) {
    const normTarget = normalizeStrict(target);
    if (normUser === normTarget) {
      return {
        passed: true,
        exact: true,
        code: 'EXACT_MATCH',
        headline: '¡Respuesta exacta!',
        explanation: 'La frase, la ortografía y las tildes coinciden por completo.',
        userInput: trimmed,
        matchedTarget: target,
        diffs: buildDiffs(splitTokens(normTarget), splitTokens(normUser)),
        targetPhonetics: compilePhrase(target),
      };
    }
  }

  for (const target of acceptedTargets) {
    const normTarget = normalizeStrict(target);
    if (foldUser === stripDiacritics(normTarget)) {
      return {
        passed: true,
        exact: false,
        code: 'ACCENT_WARNING',
        headline: '¡Muy bien! Solo faltó una tilde o cedilla',
        explanation: `La estructura es correcta. Forma exacta: «${target}».`,
        ruleFix: 'En francés las tildes (é, è, ê, ç) cambian el sonido. Puedes insertarlas con la barra de teclas.',
        userInput: trimmed,
        matchedTarget: target,
        diffs: buildDiffs(splitTokens(normTarget), splitTokens(normUser)),
        targetPhonetics: compilePhrase(target),
      };
    }
  }

  let bestTarget = primary;
  let bestScore = -1;
  const userTokens = splitTokens(normUser);
  for (const target of acceptedTargets) {
    const sc = tokenOverlap(userTokens, splitTokens(normalizeStrict(target)));
    if (sc > bestScore) {
      bestScore = sc;
      bestTarget = target;
    }
  }

  const normBest = normalizeStrict(bestTarget);
  const targetTokens = splitTokens(normBest);
  const diffs = buildDiffs(targetTokens, userTokens);
  const targetPhonetics = compilePhrase(bestTarget);

  const elisionMsg = detectMissingElision(normUser, normBest);
  if (elisionMsg) {
    return {
      passed: false,
      exact: false,
      code: 'ELISION_MISSING',
      headline: 'Falta unir las palabras con apóstrofo (elisión)',
      explanation: elisionMsg,
      ruleFix: "Ante vocal o «h» muda: je -> j', le/la -> l', ne -> n', de -> d', ce -> c', que -> qu'.",
      userInput: trimmed,
      matchedTarget: bestTarget,
      diffs,
      targetPhonetics,
    };
  }

  const negMsg = detectIncompleteNegation(userTokens, targetTokens);
  if (negMsg) {
    return {
      passed: false,
      exact: false,
      code: 'NEGATION_INCOMPLETE',
      headline: 'Falta una parte de la negación (ne ... pas)',
      explanation: negMsg,
      ruleFix: "En francés escrito la negación rodea al verbo: «ne» (o «n'») antes y «pas» después.",
      userInput: trimmed,
      matchedTarget: bestTarget,
      diffs,
      targetPhonetics,
    };
  }

  const genderMsg = detectGenderMismatch(userTokens, targetTokens);
  if (genderMsg) {
    return {
      passed: false,
      exact: false,
      code: 'GENDER_MISMATCH',
      headline: 'Revisa el género del artículo (le/la, un/une)',
      explanation: genderMsg,
      ruleFix: 'Masculino usa le/un; femenino usa la/une.',
      userInput: trimmed,
      matchedTarget: bestTarget,
      diffs,
      targetPhonetics,
    };
  }

  if (isSameTokenMultiset(userTokens, targetTokens)) {
    return {
      passed: false,
      exact: false,
      code: 'WORD_ORDER',
      headline: 'Las palabras son correctas, pero cambia el orden',
      explanation: `Orden esperado en francés: «${bestTarget}».`,
      ruleFix: 'Orden habitual: Sujeto + (ne) + Verbo + (pas) + Complemento.',
      userInput: trimmed,
      matchedTarget: bestTarget,
      diffs,
      targetPhonetics,
    };
  }

  return {
    passed: false,
    exact: false,
    code: 'TOKEN_MISMATCH',
    headline: 'Casi: revisa la palabra marcada abajo',
    explanation: `Se esperaba «${bestTarget}». Compara palabra por palabra para ver el ajuste.`,
    ruleFix: 'Fíjate en la palabra señalada e inténtalo de nuevo a tu ritmo.',
    userInput: trimmed,
    matchedTarget: bestTarget,
    diffs,
    targetPhonetics,
  };
}

function detectMissingElision(user: string, target: string): string {
  const pairs: [string, string][] = [
    ['je ', "j'"], ['le ', "l'"], ['la ', "l'"], ['ne ', "n'"],
    ['de ', "d'"], ['ce ', "c'"], ['que ', "qu'"], ['si ', "s'"],
  ];
  for (const [uncontracted, contracted] of pairs) {
    if (target.includes(contracted) && user.includes(uncontracted)) {
      const repaired = user.replaceAll(uncontracted, contracted);
      if (stripDiacritics(repaired) === stripDiacritics(target)) {
        return `Escribiste «${uncontracted.trim()}...» separado, pero antes de vocal o «h» muda se une como «${contracted}».`;
      }
    }
  }
  return '';
}

function detectIncompleteNegation(userTokens: string[], targetTokens: string[]): string {
  const targetHasPas = targetTokens.some((t) => stripDiacritics(t) === 'pas');
  const targetHasNe = targetTokens.some((t) => stripDiacritics(t) === 'ne' || t.startsWith("n'"));
  if (!targetHasPas || !targetHasNe) return '';

  const userHasPas = userTokens.some((t) => stripDiacritics(t) === 'pas');
  const userHasNe = userTokens.some((t) => stripDiacritics(t) === 'ne' || t.startsWith("n'"));

  if (userHasNe && !userHasPas) {
    return "Pusiste «ne/n'», pero falta «pas» después del verbo.";
  }
  if (userHasPas && !userHasNe) {
    return "Pusiste «pas», pero falta «ne» (o «n'» ante vocal) antes del verbo.";
  }
  return '';
}

function detectGenderMismatch(userTokens: string[], targetTokens: string[]): string {
  if (userTokens.length !== targetTokens.length) return '';
  const swaps: Record<string, string> = { le: 'la', la: 'le', un: 'une', une: 'un', mon: 'ma', ma: 'mon' };
  let mismatchCount = 0;
  let msg = '';
  for (let i = 0; i < targetTokens.length; i++) {
    const u = stripDiacritics(userTokens[i]);
    const t = stripDiacritics(targetTokens[i]);
    if (u !== t) {
      mismatchCount++;
      if (swaps[u] === t) {
        const next = i + 1 < targetTokens.length ? ` para «${targetTokens[i + 1]}»` : '';
        msg = `Usaste «${userTokens[i]}» en lugar de «${targetTokens[i]}»${next}.`;
      }
    }
  }
  return mismatchCount === 1 ? msg : '';
}

function buildDiffs(expected: string[], actual: string[]): TokenDiff[] {
  const maxLen = Math.max(expected.length, actual.length);
  const out: TokenDiff[] = [];
  for (let i = 0; i < maxLen; i++) {
    const exp = expected[i] ?? '';
    const act = actual[i] ?? '';
    let status: TokenDiff['status'] = 'wrong';
    if (exp === act) status = 'ok';
    else if (exp && !act) status = 'missing';
    else if (!exp && act) status = 'extra';
    else if (stripDiacritics(exp) === stripDiacritics(act)) status = 'accent';
    out.push({ position: i, expected: exp, actual: act, status });
  }
  return out;
}

export function normalizeStrict(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/’/g, "'")
    .replace(/[^\p{L}\p{N}'\-\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripDiacritics(s: string): string {
  return s
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function splitTokens(s: string): string[] {
  return s ? s.split(' ') : [];
}

function tokenOverlap(a: string[], b: string[]): number {
  const counts = new Map<string, number>();
  for (const tok of b) {
    const k = stripDiacritics(tok);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  let hits = 0;
  for (const tok of a) {
    const k = stripDiacritics(tok);
    const c = counts.get(k) ?? 0;
    if (c > 0) {
      hits++;
      counts.set(k, c - 1);
    }
  }
  return hits;
}

function isSameTokenMultiset(a: string[], b: string[]): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  const counts = new Map<string, number>();
  for (const tok of a) {
    const k = stripDiacritics(tok);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  for (const tok of b) {
    const k = stripDiacritics(tok);
    const next = (counts.get(k) ?? 0) - 1;
    if (next < 0) return false;
    counts.set(k, next);
  }
  return true;
}
