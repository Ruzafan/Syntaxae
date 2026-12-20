import type {
  Achievement,
  ArticleResolution,
  BootstrapResponse,
  EnrichedCardView,
  GoBenchmarkResult,
  GoTelemetry,
  LoyaltyStatus,
  PhraseAnalysis,
  PlacementQuestion,
  PlacementResult,
  PlacementSubmitResponse,
  PracticeAnswerResponse,
  PracticeSession,
  PracticeStepType,
  SensoryPrefs,
  SyntaxDiagnostic,
  TopicSummary,
  VerbAnalysis,
} from '../types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  bootstrap: () => request<BootstrapResponse>('/api/v1/bootstrap'),

  completeModule: (moduleId: string, score: number, total: number) =>
    request<{
      progress: unknown;
      addedCards: number;
      dueCount: number;
      loyalty?: LoyaltyStatus;
      achievements: Achievement[];
      newlyUnlocked: Achievement[];
    }>(`/api/v1/modules/${encodeURIComponent(moduleId)}/complete`, {
      method: 'POST',
      body: JSON.stringify({ score, total }),
    }),

  compilePhonetics: (text: string, options?: { skipAchievement?: boolean }) =>
    request<{
      analysis: PhraseAnalysis;
      compileUs: number;
      achievements: Achievement[];
      newlyUnlocked: Achievement[];
    }>('/api/v1/phonetics/compile', {
      method: 'POST',
      body: JSON.stringify({ text, skipAchievement: Boolean(options?.skipAchievement) }),
    }),

  conjugate: (verb: string) =>
    request<VerbAnalysis>(`/api/v1/morphology/conjugate?verb=${encodeURIComponent(verb)}`),

  resolveArticle: (noun: string, gender: 'm' | 'f', plural: boolean) =>
    request<ArticleResolution>(
      `/api/v1/morphology/article?noun=${encodeURIComponent(noun)}&gender=${gender}&plural=${plural}`
    ),

  checkSyntax: (userInput: string, accepted: string[]) =>
    request<SyntaxDiagnostic>('/api/v1/syntax/check', {
      method: 'POST',
      body: JSON.stringify({ userInput, accepted }),
    }),

  listCards: (onlyDue: boolean) =>
    request<{ cards: EnrichedCardView[]; dueCount: number }>(
      `/api/v1/fsrs/cards?due=${onlyDue ? 'true' : 'false'}`
    ),

  reviewCard: (cardId: string, rating: 1 | 2 | 3 | 4) =>
    request<{
      card: EnrichedCardView;
      dueCount: number;
      loyalty?: LoyaltyStatus;
      achievements: Achievement[];
      newlyUnlocked: Achievement[];
    }>('/api/v1/fsrs/review', {
      method: 'POST',
      body: JSON.stringify({ cardId, rating }),
    }),

  addCard: (payload: {
    promptEs: string;
    targetFr: string;
    ruleTag?: string;
    explanation?: string;
    moduleId?: string;
  }) =>
    request<{ card: unknown; created: boolean; dueCount: number }>('/api/v1/fsrs/cards', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  visitReading: (readingId: string) =>
    request<{
      readingId: string;
      visited: boolean;
      achievements: Achievement[];
      newlyUnlocked: Achievement[];
    }>(`/api/v1/readings/${encodeURIComponent(readingId)}/visit`, {
      method: 'POST',
    }),

  listTopics: () =>
    request<{ topics: TopicSummary[]; selectedTopics: string[] }>('/api/v1/topics'),

  setTopicFocus: (topicIds: string[]) =>
    request<{
      selectedTopics: string[];
      topics: TopicSummary[];
      loyalty?: LoyaltyStatus;
      achievements: Achievement[];
      newlyUnlocked: Achievement[];
    }>('/api/v1/topics/focus', {
      method: 'PUT',
      body: JSON.stringify({ topicIds }),
    }),

  loyaltyCheckIn: () =>
    request<{
      loyalty: LoyaltyStatus;
      checkedInNow: boolean;
      pointsAwarded: number;
      achievements: Achievement[];
      newlyUnlocked: Achievement[];
    }>('/api/v1/loyalty/checkin', {
      method: 'POST',
    }),

  getPlacementQuestions: () =>
    request<{
      questions: PlacementQuestion[];
      currentResult: PlacementResult | null;
    }>('/api/v1/placement/questions'),

  submitPlacement: (answers: { questionId: string; answer: string }[]) =>
    request<PlacementSubmitResponse>('/api/v1/placement/submit', {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  startPracticeSession: (topicId?: string) =>
    request<PracticeSession>('/api/v1/practice/session', {
      method: 'POST',
      body: JSON.stringify(topicId ? { topicId } : {}),
    }),

  submitPracticeAnswer: (payload: {
    topicId: string;
    wordId: string;
    stepType: PracticeStepType;
    userAnswer: string;
    isLastStep: boolean;
  }) =>
    request<PracticeAnswerResponse>('/api/v1/practice/answer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSensory: (prefs: SensoryPrefs) =>
    request<SensoryPrefs>('/api/v1/sensory', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    }),

  telemetry: () => request<GoTelemetry>('/api/v1/go/telemetry'),

  runBenchmark: (iterations: number) =>
    request<GoBenchmarkResult>('/api/v1/go/benchmark', {
      method: 'POST',
      body: JSON.stringify({ iterations }),
    }),
};
