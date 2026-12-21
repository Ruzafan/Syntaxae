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

export interface RuleRow {
  input: string;
  output: string;
  example: string;
  note: string;
}

export interface SyntaxSegment {
  text: string;
  role: 'subject' | 'verb' | 'article' | 'negation' | 'object' | 'connector' | 'pragmatic' | string;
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
}

export interface ModuleProgress {
  moduleId: string;
  completed: boolean;
  bestScore: number;
  totalDrills: number;
  completedAt?: string;
  lastStudiedAt?: string;
}

export interface SensoryPrefs {
  reducedMotion: boolean;
  silentMode: boolean;
  speechRate: number;
  darkMode: boolean;
  showIpa: boolean;
  showLiteralEs: boolean;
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

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: string;
  unlocked: boolean;
  unlockedAt?: string;
  progressCurrent: number;
  progressTarget: number;
}

export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2';
export type TopicKind = 'vocab' | 'grammar';

export interface TopicSummary {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  level: CEFRLevel;
  kind: TopicKind;
  totalWords: number;
  practicedWords: number;
  masteredWords: number;
  sampleWords: string[];
  selected: boolean;
}

export type PracticeStepType = 'listen_pick' | 'es_to_fr' | 'build_phrase';

export interface IntroWord {
  id: string;
  fr: string;
  es: string;
  ipa: string;
  tip: string;
}

export interface PracticeStep {
  stepIndex: number;
  type: PracticeStepType;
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
  topicLevel?: CEFRLevel;
  topicKind?: TopicKind;
  totalSteps: number;
  newWords?: IntroWord[];
  steps: PracticeStep[];
}

export interface WeekDayStatus {
  date: string;
  label: string;
  active: boolean;
  isToday: boolean;
}

export interface LoyaltyStatus {
  totalPoints: number;
  totalDays: number;
  currentStreak: number;
  bestStreak: number;
  checkedInToday: boolean;
  levelName: string;
  nextLevelPoints: number;
  weekDays: WeekDayStatus[];
}

export interface PracticeAnswerResponse {
  correct: boolean;
  expected: string;
  feedback: string;
  tip: string;
  ipa: string;
  phraseFr?: string;
  phraseEs?: string;
  topicProgress: TopicSummary;
  dueCount: number;
  loyalty: LoyaltyStatus;
  achievements: Achievement[];
  newlyUnlocked: Achievement[];
}

export type PlacementLevelCode = 'A0' | 'A0+' | 'A1' | 'A1+' | 'A2' | 'B1' | 'B2';

export interface PlacementQuestion {
  id: string;
  order: number;
  tier: 'A1' | 'A2' | 'B1' | 'B2' | PlacementLevelCode;
  skill: string;
  prompt: string;
  frenchText?: string;
  ipa?: string;
  options: string[];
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

export interface PlacementSubmitResponse {
  result: PlacementResult;
  pointsAwarded: number;
  loyalty: LoyaltyStatus;
  achievements: Achievement[];
  newlyUnlocked: Achievement[];
  topics: TopicSummary[];
  selectedTopics: string[];
}

export interface BootstrapResponse {
  modules: Module[];
  readings: Reading[];
  readingsVisited: Record<string, boolean>;
  topics: TopicSummary[];
  selectedTopics: string[];
  loyalty: LoyaltyStatus;
  placement?: PlacementResult | null;
  progress: Record<string, ModuleProgress>;
  sensory: SensoryPrefs;
  achievements: Achievement[];
  dueCount: number;
  totalCards: number;
  totalReviews: number;
  knownVerbs: string[];
  goVersion: string;
  serverTimeUtc: string;
}

export interface TokenDiff {
  position: number;
  expected: string;
  actual: string;
  status: 'ok' | 'accent' | 'wrong' | 'missing' | 'extra';
}

export interface SyntaxDiagnostic {
  passed: boolean;
  exact: boolean;
  code: string;
  headline: string;
  explanation: string;
  ruleFix?: string;
  userInput: string;
  matchedTarget: string;
  diffs: TokenDiff[];
  targetPhonetics: PhraseAnalysis;
}

export interface FSRSCard {
  id: string;
  moduleId: string;
  promptEs: string;
  targetFr: string;
  ruleTag: string;
  explanation: string;
  state: 'new' | 'learning' | 'review' | 'relearning';
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  lastReview: string;
  due: string;
  scheduledDays: number;
}

export interface IntervalPreview {
  rating: 1 | 2 | 3 | 4;
  label: string;
  nextDays: number;
  humanInterval: string;
  newStability: number;
  newDifficulty: number;
}

export interface EnrichedCardView {
  card: FSRSCard;
  dueNow: boolean;
  retrievability: number;
  previews: IntervalPreview[];
  phonetics: PhraseAnalysis;
}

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

export interface RequestMetric {
  method: string;
  path: string;
  status: number;
  durationUs: number;
  timestamp: string;
}

export interface GoTelemetry {
  goVersion: string;
  os: string;
  arch: string;
  numCPU: number;
  numGoroutines: number;
  heapAllocKB: number;
  sysMemoryMB: number;
  numGC: number;
  uptimeSeconds: number;
  totalRequests: number;
  avgLatencyUs: number;
  recentRequests: RequestMetric[];
  externalDeps: number;
  storageEngine?: string;
  storagePath?: string;
  packages: { name: string; role: string }[];
}

export interface GoBenchmarkResult {
  iterations: number;
  goroutinesUsed: number;
  sequentialMs: number;
  concurrentMs: number;
  speedup: number;
  phrasesPerSecond: number;
  wordsCompiled: number;
  verifiedEqualWork: boolean;
}
