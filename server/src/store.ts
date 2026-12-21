// Persistent store supporting MySQL (Hostinger / Docker via mysql2/promise)
// with automatic local JSON fallback when DB_HOST is not configured.
import fs from 'node:fs/promises';
import path from 'node:path';
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';
import { CurriculumCatalog } from './curriculum.js';
import { FSRSScheduler, type FSRSCard, type IntervalPreview, type Rating } from './fsrs.js';
import { evaluatePlacement, type PlacementResult, type PlacementSubmissionItem } from './placement.js';
import { VocabCatalog, validatePracticeAnswer, type CEFRLevel, type PracticeSession, type StepType, type TopicKind } from './vocab.js';

export interface SensoryPrefs {
  reducedMotion: boolean;
  silentMode: boolean;
  speechRate: number;
  darkMode: boolean;
  showIpa: boolean;
  showLiteralEs: boolean;
}

export interface ModuleProgress {
  moduleId: string;
  completed: boolean;
  bestScore: number;
  totalDrills: number;
  completedAt?: string;
  lastStudiedAt?: string;
}

export interface ReviewLog {
  cardId: string;
  rating: Rating;
  stability: number;
  difficulty: number;
  reviewedAt: string;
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

export interface WordProgress {
  wordId: string;
  topicId: string;
  attempts: number;
  correctCount: number;
  mastered: boolean;
  lastPracticed?: string;
}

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

export interface CardView {
  card: FSRSCard;
  dueNow: boolean;
  retrievability: number;
  previews: IntervalPreview[];
}

export interface PracticeAnswerResult {
  correct: boolean;
  expected: string;
  feedback: string;
  tip: string;
  ipa: string;
  phraseFr: string;
  phraseEs: string;
  topicProgress: TopicSummary;
  dueCount: number;
  loyalty: LoyaltyStatus;
  achievements: Achievement[];
  newlyUnlocked: Achievement[];
}

export interface RequestMetric {
  method: string;
  path: string;
  status: number;
  durationUs: number;
  timestamp: string;
}

export interface UserState {
  version: number;
  updatedAt: string;
  sensory: SensoryPrefs;
  modules: Record<string, ModuleProgress>;
  cards: Record<string, FSRSCard>;
  reviews: ReviewLog[];
  readingsVisited: Record<string, boolean>;
  phoneticsChecks: number;
  achievements: Record<string, string>;
  selectedTopics: string[];
  vocabProgress: Record<string, WordProgress>;
  practiceSessionsCompleted: number;
  phraseBuildsCorrect: number;
  checkInDays: Record<string, string>;
  totalPoints: number;
  placement?: PlacementResult;
}

export interface StoreConfig {
  dbHost?: string;
  dbPort?: number;
  dbUser?: string;
  dbPassword?: string;
  dbName?: string;
  jsonFallbackPath?: string; // ':memory:' for tests
}

export class SyntaxeStore {
  private pool: Pool | null = null;
  private storageEngine = 'En memoria';
  private storagePath = '';
  private jsonPath = '';
  private state: UserState;
  private saveQueue: Promise<void> = Promise.resolve();

  readonly scheduler = new FSRSScheduler();
  readonly catalog: CurriculumCatalog;
  readonly vocabCat: VocabCatalog;

  private readonly metrics: RequestMetric[] = [];
  private reqTotal = 0;
  private sessionSeq = 0;
  private pendingReviews: ReviewLog[] = [];
  private readonly startedAt = Date.now();

  private constructor(catalog: CurriculumCatalog, vocabCat: VocabCatalog, initialState: UserState) {
    this.catalog = catalog;
    this.vocabCat = vocabCat;
    this.state = initialState;
  }

  static async create(catalog: CurriculumCatalog, vocabCat: VocabCatalog, cfg: StoreConfig = {}): Promise<SyntaxeStore> {
    const now = new Date();
    const store = new SyntaxeStore(catalog, vocabCat, defaultState(catalog, now));

    if (cfg.dbHost && cfg.dbUser && cfg.dbName) {
      store.pool = mysql.createPool({
        host: cfg.dbHost,
        port: cfg.dbPort || 3306,
        user: cfg.dbUser,
        password: cfg.dbPassword || '',
        database: cfg.dbName,
        charset: 'utf8mb4',
        waitForConnections: true,
        connectionLimit: 5,
        queueLimit: 0,
      });
      await store.initMySQLSchema();
      store.storageEngine = 'MySQL';
      store.storagePath = `${cfg.dbHost}:${cfg.dbPort || 3306}/${cfg.dbName}`;
      await store.loadFromMySQL();
      store.normalizeState(now);
      store.syncCatalogSeedCardCopy();
      store.evaluateAchievements(now);
      await store.persist();
    } else if (cfg.jsonFallbackPath && cfg.jsonFallbackPath !== ':memory:') {
      store.jsonPath = cfg.jsonFallbackPath;
      store.storageEngine = 'JSON local';
      store.storagePath = cfg.jsonFallbackPath;
      await store.loadFromJSON();
      store.normalizeState(now);
      store.syncCatalogSeedCardCopy();
      store.evaluateAchievements(now);
      await store.persist();
    }

    return store;
  }

  async close(): Promise<void> {
    await this.saveQueue;
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }

  storageInfo(): { engine: string; path: string } {
    return { engine: this.storageEngine, path: this.storagePath };
  }

  snapshot(): UserState {
    return structuredClone(this.state);
  }

  async updateSensory(prefs: SensoryPrefs): Promise<SensoryPrefs> {
    const speechRate = prefs.speechRate >= 0.5 && prefs.speechRate <= 1.3 ? prefs.speechRate : 0.85;
    this.state.sensory = { ...prefs, speechRate };
    this.state.updatedAt = new Date().toISOString();
    await this.persist();
    return { ...this.state.sensory };
  }

  loyalty(now: Date = new Date()): LoyaltyStatus {
    return this.buildLoyalty(now);
  }

  async checkInToday(now: Date = new Date()): Promise<{
    loyalty: LoyaltyStatus;
    checkedInNow: boolean;
    pointsAwarded: number;
    newlyUnlocked: Achievement[];
  }> {
    const { checkedInNow, pointsAwarded } = this.ensureDailyCheckIn(now);
    const newlyUnlocked = this.evaluateAchievements(now);
    if (checkedInNow || newlyUnlocked.length > 0) {
      this.state.updatedAt = now.toISOString();
      await this.persist();
    }
    return {
      loyalty: this.buildLoyalty(now),
      checkedInNow,
      pointsAwarded,
      newlyUnlocked,
    };
  }

  async completeModule(
    moduleId: string,
    score: number,
    total: number,
    now: Date = new Date()
  ): Promise<{ progress: ModuleProgress; addedCards: number; newlyUnlocked: Achievement[] }> {
    this.ensureDailyCheckIn(now);
    const iso = now.toISOString();
    const prev = this.state.modules[moduleId] ?? {
      moduleId,
      completed: false,
      bestScore: 0,
      totalDrills: total,
    };
    const updated: ModuleProgress = {
      moduleId,
      completed: true,
      bestScore: Math.max(prev.bestScore, score),
      totalDrills: total,
      completedAt: prev.completedAt || iso,
      lastStudiedAt: iso,
    };
    this.state.modules[moduleId] = updated;

    let addedCards = 0;
    for (const card of this.catalog.moduleFSRSCards(moduleId, now)) {
      if (!this.state.cards[card.id]) {
        this.state.cards[card.id] = card;
        addedCards++;
      }
    }
    if (!prev.completed) {
      this.state.totalPoints += 3;
    }
    const newlyUnlocked = this.evaluateAchievements(now);
    this.state.updatedAt = iso;
    await this.persist();
    return { progress: updated, addedCards, newlyUnlocked };
  }

  async recordPhoneticsCheck(now: Date = new Date()): Promise<Achievement[]> {
    this.state.phoneticsChecks += 1;
    const newly = this.evaluateAchievements(now);
    this.state.updatedAt = now.toISOString();
    await this.persist();
    return newly;
  }

  async markReadingVisited(readingId: string, now: Date = new Date()): Promise<Achievement[]> {
    this.state.readingsVisited[readingId] = true;
    const newly = this.evaluateAchievements(now);
    this.state.updatedAt = now.toISOString();
    await this.persist();
    return newly;
  }

  achievements(): Achievement[] {
    return this.buildAchievements();
  }

  placement(): PlacementResult | null {
    return this.state.placement ? structuredClone(this.state.placement) : null;
  }

  async submitPlacement(
    answers: PlacementSubmissionItem[],
    now: Date = new Date()
  ): Promise<{
    result: PlacementResult;
    pointsAwarded: number;
    loyalty: LoyaltyStatus;
    achievements: Achievement[];
    newlyUnlocked: Achievement[];
  }> {
    this.ensureDailyCheckIn(now);
    const firstTime = !this.state.placement;
    const result = evaluatePlacement(answers, now);
    this.state.placement = result;

    let pointsAwarded = 0;
    if (firstTime) {
      this.state.totalPoints += 2;
      pointsAwarded = 2;
    }

    // If the user hasn't picked a focus topic yet, preselect the recommended one!
    if (this.state.selectedTopics.length === 0 && this.vocabCat.getTopic(result.recommendedTopic)) {
      this.state.selectedTopics = [result.recommendedTopic];
    }

    const newlyUnlocked = this.evaluateAchievements(now);
    this.state.updatedAt = now.toISOString();
    await this.persist();

    return {
      result,
      pointsAwarded,
      loyalty: this.buildLoyalty(now),
      achievements: this.buildAchievements(),
      newlyUnlocked,
    };
  }

  listTopics(): { topics: TopicSummary[]; selectedTopics: string[] } {
    return {
      topics: this.buildTopicSummaries(),
      selectedTopics: [...this.state.selectedTopics],
    };
  }

  async setSelectedTopics(
    topicIds: string[],
    now: Date = new Date()
  ): Promise<{ selectedTopics: string[]; topics: TopicSummary[]; newlyUnlocked: Achievement[] }> {
    const cleaned: string[] = [];
    const seen = new Set<string>();
    for (const raw of topicIds) {
      const id = raw.trim();
      if (!id || seen.has(id)) continue;
      if (!this.vocabCat.getTopic(id)) {
        throw new Error(`Tema desconocido: ${id}`);
      }
      seen.add(id);
      cleaned.push(id);
    }
    this.state.selectedTopics = cleaned;
    const newlyUnlocked = this.evaluateAchievements(now);
    this.state.updatedAt = now.toISOString();
    await this.persist();
    return {
      selectedTopics: [...this.state.selectedTopics],
      topics: this.buildTopicSummaries(),
      newlyUnlocked,
    };
  }

  buildPracticeSession(topicId: string, now: Date = new Date()): PracticeSession {
    let chosenTopic = topicId.trim();
    if (!chosenTopic) {
      chosenTopic = this.state.selectedTopics[0] ?? this.vocabCat.defaultTopicId();
    }
    const topic = this.vocabCat.getTopic(chosenTopic);
    if (!topic) throw new Error(`Tema no encontrado: ${chosenTopic}`);

    this.sessionSeq += 1;
    const seed = (now.getTime() ^ Math.imul(this.sessionSeq, 2654435761)) >>> 0;
    const nowMs = now.getTime();
    const seenWordIds = new Set<string>();
    const scored = topic.words.map((w, idx) => {
      const wp = this.state.vocabProgress[w.id];
      if (wp && wp.attempts > 0) seenWordIds.add(w.id);
      const card = this.state.cards[`vocab-${w.id}`];
      let tier = 1;
      if (card && new Date(card.due).getTime() <= nowMs && wp && wp.attempts > 0) tier = 0;
      else if (!wp || wp.correctCount === 0) tier = 1;
      else if (!wp.mastered) tier = 2;
      else tier = 3;
      const lastMs = wp?.lastPracticed ? new Date(wp.lastPracticed).getTime() : 0;
      const jitter = ((seed + Math.imul(idx + 1, 2246822519)) >>> 0) % 10007;
      return { id: w.id, tier, lastMs, jitter };
    });

    scored.sort((a, b) => a.tier - b.tier || a.lastMs - b.lastMs || a.jitter - b.jitter);
    return this.vocabCat.buildSession(topic.id, scored.map((s) => s.id), seed, seenWordIds);
  }

  async recordPracticeAnswer(
    topicId: string,
    wordId: string,
    stepType: StepType,
    userAnswer: string,
    isLastStep: boolean,
    now: Date = new Date()
  ): Promise<PracticeAnswerResult> {
    const word = this.vocabCat.getWord(wordId.trim());
    if (!word) throw new Error(`Palabra no encontrada: ${wordId}`);
    const resolvedTopicId = word.topicId;
    if (topicId.trim() && topicId.trim() !== resolvedTopicId && !this.vocabCat.getTopic(topicId.trim())) {
      throw new Error(`Tema no encontrado: ${topicId}`);
    }

    const { correct, expected, ipa } = validatePracticeAnswer(word, stepType, userAnswer);
    const feedback = correct ? '¡Exacto!' : `Respuesta: «${expected}»`;
    const iso = now.toISOString();

    this.ensureDailyCheckIn(now);

    const wp: WordProgress = this.state.vocabProgress[word.id] ?? {
      wordId: word.id,
      topicId: resolvedTopicId,
      attempts: 0,
      correctCount: 0,
      mastered: false,
    };
    wp.attempts += 1;
    if (correct) {
      wp.correctCount += 1;
      if (stepType === 'build_phrase') {
        this.state.phraseBuildsCorrect += 1;
      }
    }
    wp.lastPracticed = iso;

    const cardId = `vocab-${word.id}`;
    let card = this.state.cards[cardId];
    if (!card) {
      const topic = this.vocabCat.getTopic(resolvedTopicId);
      card = {
        id: cardId,
        moduleId: `topic-${resolvedTopicId}`,
        promptEs: word.es,
        targetFr: word.fr,
        ruleTag: topic?.title ?? 'Vocabulario',
        explanation: `${word.tip} · ${word.phraseFr} (${word.phraseEs})`,
        state: 'new',
        stability: 0,
        difficulty: 0,
        reps: 0,
        lapses: 0,
        lastReview: '',
        due: iso,
        scheduledDays: 0,
      };
    }
    const updatedCard = this.scheduler.review(card, correct ? 3 : 1, now);
    this.state.cards[cardId] = updatedCard;

    if (wp.correctCount >= 2 || (updatedCard.reps >= 2 && updatedCard.stability >= 3)) {
      wp.mastered = true;
    }
    this.state.vocabProgress[word.id] = wp;

    if (isLastStep) {
      this.state.practiceSessionsCompleted += 1;
      this.state.totalPoints += 2;
    }

    const newlyUnlocked = this.evaluateAchievements(now);
    this.state.updatedAt = iso;
    await this.persist();

    const nowMs = now.getTime();
    let dueCount = 0;
    for (const c of Object.values(this.state.cards)) {
      if (new Date(c.due).getTime() <= nowMs) dueCount++;
    }

    const topicProgress = this.buildTopicSummaries().find((t) => t.id === resolvedTopicId)!;

    return {
      correct,
      expected,
      feedback,
      tip: word.tip,
      ipa,
      phraseFr: word.phraseFr,
      phraseEs: word.phraseEs,
      topicProgress,
      dueCount,
      loyalty: this.buildLoyalty(now),
      achievements: this.buildAchievements(),
      newlyUnlocked,
    };
  }

  async addCustomCard(cardInput: {
    id: string;
    moduleId: string;
    promptEs: string;
    targetFr: string;
    ruleTag: string;
    explanation: string;
  }): Promise<{ card: FSRSCard; created: boolean }> {
    const existing = this.state.cards[cardInput.id];
    if (existing) return { card: existing, created: false };
    const iso = new Date().toISOString();
    const card: FSRSCard = {
      ...cardInput,
      state: 'new',
      stability: 0,
      difficulty: 0,
      reps: 0,
      lapses: 0,
      lastReview: '',
      due: iso,
      scheduledDays: 0,
    };
    this.state.cards[card.id] = card;
    this.state.updatedAt = iso;
    await this.persist();
    return { card, created: true };
  }

  listCards(onlyDue: boolean, now: Date = new Date()): CardView[] {
    const nowMs = now.getTime();
    const out: CardView[] = [];
    for (const c of Object.values(this.state.cards)) {
      const dueNow = new Date(c.due).getTime() <= nowMs;
      if (onlyDue && !dueNow) continue;
      out.push({
        card: c,
        dueNow,
        retrievability: this.scheduler.retrievability(c, now),
        previews: this.scheduler.previewRatings(c, now),
      });
    }
    out.sort((a, b) => {
      if (a.dueNow !== b.dueNow) return a.dueNow ? -1 : 1;
      const diff = new Date(a.card.due).getTime() - new Date(b.card.due).getTime();
      if (diff !== 0) return diff;
      return a.card.id.localeCompare(b.card.id);
    });
    return out;
  }

  async reviewCard(
    cardId: string,
    rating: Rating,
    now: Date = new Date()
  ): Promise<{ cardView: CardView; newlyUnlocked: Achievement[] }> {
    if (rating < 1 || rating > 4) throw new Error('rating debe estar entre 1 y 4');
    const card = this.state.cards[cardId];
    if (!card) throw new Error('Tarjeta no encontrada');

    this.ensureDailyCheckIn(now);
    const updated = this.scheduler.review(card, rating, now);
    this.state.cards[cardId] = updated;
    const entry: ReviewLog = {
      cardId,
      rating,
      stability: updated.stability,
      difficulty: updated.difficulty,
      reviewedAt: now.toISOString(),
    };
    this.state.reviews.push(entry);
    if (this.pool) {
      this.pendingReviews.push(entry);
    }
    if (this.state.reviews.length > 500) {
      this.state.reviews = this.state.reviews.slice(-500);
    }

    const newlyUnlocked = this.evaluateAchievements(now);
    this.state.updatedAt = now.toISOString();
    await this.persist();

    return {
      cardView: {
        card: updated,
        dueNow: new Date(updated.due).getTime() <= now.getTime(),
        retrievability: this.scheduler.retrievability(updated, now),
        previews: this.scheduler.previewRatings(updated, now),
      },
      newlyUnlocked,
    };
  }

  recordMetric(m: RequestMetric): void {
    this.reqTotal += 1;
    if (this.metrics.length >= 40) this.metrics.shift();
    this.metrics.push(m);
  }

  recentMetrics(): { recent: RequestMetric[]; totalReqs: number; uptimeSec: number } {
    return {
      recent: [...this.metrics],
      totalReqs: this.reqTotal,
      uptimeSec: Math.floor((Date.now() - this.startedAt) / 1000),
    };
  }

  private ensureDailyCheckIn(now: Date): { checkedInNow: boolean; pointsAwarded: number } {
    const key = formatLocalDate(now);
    if (this.state.checkInDays[key]) {
      return { checkedInNow: false, pointsAwarded: 0 };
    }
    this.state.checkInDays[key] = now.toISOString();
    this.state.totalPoints += 1;
    return { checkedInNow: true, pointsAwarded: 1 };
  }

  private buildLoyalty(now: Date): LoyaltyStatus {
    const todayKey = formatLocalDate(now);
    const checkedInToday = Boolean(this.state.checkInDays[todayKey]);

    const weekday = now.getDay(); // 0=Sun..6=Sat
    const offsetFromMonday = (weekday + 6) % 7;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offsetFromMonday);
    const labels = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
    const weekDays: WeekDayStatus[] = labels.map((label, i) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const key = formatLocalDate(d);
      return {
        date: key,
        label,
        active: Boolean(this.state.checkInDays[key]),
        isToday: key === todayKey,
      };
    });

    const { current, best } = computeStreaks(this.state.checkInDays, now);
    const { levelName, nextLevelPoints } = loyaltyLevel(this.state.totalPoints);

    return {
      totalPoints: this.state.totalPoints,
      totalDays: Object.keys(this.state.checkInDays).length,
      currentStreak: current,
      bestStreak: best,
      checkedInToday,
      levelName,
      nextLevelPoints,
      weekDays,
    };
  }

  private buildTopicSummaries(): TopicSummary[] {
    const selectedSet = new Set(this.state.selectedTopics);
    return this.vocabCat.topics.map((t) => {
      let practiced = 0;
      let mastered = 0;
      for (const w of t.words) {
        const wp = this.state.vocabProgress[w.id];
        if (wp) {
          if (wp.correctCount >= 1) practiced++;
          if (wp.mastered) mastered++;
        }
      }
      return {
        id: t.id,
        title: t.title,
        subtitle: t.subtitle,
        icon: t.icon,
        level: t.level,
        kind: t.kind,
        totalWords: t.words.length,
        practicedWords: practiced,
        masteredWords: mastered,
        sampleWords: t.words.slice(0, 3).map((w) => w.fr),
        selected: selectedSet.has(t.id),
      };
    });
  }

  private buildAchievements(): Achievement[] {
    let completedCount = 0;
    let hasPerfect = false;
    let m0Done = false;
    for (const [id, m] of Object.entries(this.state.modules)) {
      if (m.completed) {
        completedCount++;
        if (id === 'm0-phonetics') m0Done = true;
        if (m.totalDrills > 0 && m.bestScore >= m.totalDrills) hasPerfect = true;
      }
    }
    const reviewsCount = this.state.reviews.length;
    const readingsCount = Object.values(this.state.readingsVisited).filter(Boolean).length;
    const phonChecks = this.state.phoneticsChecks;

    let practicedWordsTotal = 0;
    let masteredWordsTotal = 0;
    const practicedByTopic = new Map<string, number>();
    for (const wp of Object.values(this.state.vocabProgress)) {
      if (wp.correctCount >= 1) {
        practicedWordsTotal++;
        practicedByTopic.set(wp.topicId, (practicedByTopic.get(wp.topicId) ?? 0) + 1);
      }
      if (wp.mastered) masteredWordsTotal++;
    }
    let bestTopicPracticed = 0;
    let topicsWithProgress = 0;
    for (const count of practicedByTopic.values()) {
      if (count > 0) topicsWithProgress++;
      if (count > bestTopicPracticed) bestTopicPracticed = count;
    }

    const selectedTopicsCount = this.state.selectedTopics.length;
    const microSessions = this.state.practiceSessionsCompleted;
    const phraseBuilds = this.state.phraseBuildsCorrect;
    const checkInDays = Object.keys(this.state.checkInDays).length;
    const totalPoints = this.state.totalPoints;

    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
    const b2i = (b: boolean) => (b ? 1 : 0);

    const defs = [
      { id: 'first_sound', title: 'Primer sonido descifrado', desc: 'Analiza 1 palabra o frase en Pronunciación.', category: 'Exploración', current: clamp(phonChecks, 1), target: 1, met: phonChecks >= 1 },
      { id: 'm0_master', title: 'Oído afinado', desc: 'Completa el módulo M0 de lectura y pronunciación.', category: 'Ruta', current: b2i(m0Done), target: 1, met: m0Done },
      { id: 'perfect_lesson', title: 'Precisión sin prisa', desc: 'Completa cualquier módulo con todos los ejercicios correctos.', category: 'Ruta', current: b2i(hasPerfect), target: 1, met: hasPerfect },
      { id: 'first_review', title: 'Primera semilla', desc: 'Repasa tu primera tarjeta en la sección Repasar.', category: 'Memoria', current: clamp(reviewsCount, 1), target: 1, met: reviewsCount >= 1 },
      { id: 'review_five', title: 'Memoria en marcha', desc: 'Acumula 5 tarjetas repasadas a tu ritmo.', category: 'Memoria', current: clamp(reviewsCount, 5), target: 5, met: reviewsCount >= 5 },
      { id: 'first_reading', title: 'Primera lectura', desc: 'Explora tu primera lectura guiada en francés.', category: 'Exploración', current: clamp(readingsCount, 1), target: 1, met: readingsCount >= 1 },
      { id: 'halfway_route', title: 'Mitad del camino', desc: 'Completa 3 módulos distintos de la ruta.', category: 'Ruta', current: clamp(completedCount, 3), target: 3, met: completedCount >= 3 },
      { id: 'route_complete', title: 'Base A1 lograda', desc: 'Completa los 7 módulos de la ruta A0–A1.', category: 'Ruta', current: clamp(completedCount, 7), target: 7, met: completedCount >= 7 },
      { id: 'topic_chosen', title: 'Tu primer foco', desc: 'Elige al menos 1 tema de vocabulario.', category: 'Vocabulario', current: clamp(selectedTopicsCount, 1), target: 1, met: selectedTopicsCount >= 1 },
      { id: 'first_micro_session', title: '10 pasos seguidos', desc: 'Completa tu primera sesión de 10 pasos.', category: 'Práctica', current: clamp(microSessions, 1), target: 1, met: microSessions >= 1 },
      { id: 'vocab_10', title: '10 palabras tuyas', desc: 'Practica con acierto 10 palabras distintas.', category: 'Vocabulario', current: clamp(practicedWordsTotal, 10), target: 10, met: practicedWordsTotal >= 10 },
      { id: 'vocab_25', title: '25 palabras en marcha', desc: 'Alcanza 25 palabras distintas practicadas.', category: 'Vocabulario', current: clamp(practicedWordsTotal, 25), target: 25, met: practicedWordsTotal >= 25 },
      { id: 'topic_completed', title: 'Tema dominado', desc: 'Practica con acierto las 10 palabras de cualquier tema.', category: 'Vocabulario', current: clamp(bestTopicPracticed, 10), target: 10, met: bestTopicPracticed >= 10 },
      // Additional milestones (total 32)
      { id: 'checkin_first', title: '¡Qué bien verte!', desc: 'Registra tu primer día en Syntaxe.', category: 'Constancia', current: clamp(checkInDays, 1), target: 1, met: checkInDays >= 1 },
      { id: 'checkin_3_days', title: '3 días sumando', desc: 'Entra 3 días distintos a tu ritmo.', category: 'Constancia', current: clamp(checkInDays, 3), target: 3, met: checkInDays >= 3 },
      { id: 'checkin_7_days', title: 'Primera semana', desc: 'Alcanza 7 días activos en Syntaxe.', category: 'Constancia', current: clamp(checkInDays, 7), target: 7, met: checkInDays >= 7 },
      { id: 'checkin_14_days', title: 'Hábito real', desc: 'Alcanza 14 días activos acumulados.', category: 'Constancia', current: clamp(checkInDays, 14), target: 14, met: checkInDays >= 14 },
      { id: 'points_50', title: '50 puntos de constancia', desc: 'Acumula 50 puntos con tu práctica diaria.', category: 'Constancia', current: clamp(totalPoints, 50), target: 50, met: totalPoints >= 50 },
      { id: 'vocab_5', title: 'Primeras 5 palabras', desc: 'Acierta 5 palabras distintas en práctica.', category: 'Vocabulario', current: clamp(practicedWordsTotal, 5), target: 5, met: practicedWordsTotal >= 5 },
      { id: 'vocab_50', title: '50 palabras tuyas', desc: 'Practica con acierto 50 palabras distintas.', category: 'Vocabulario', current: clamp(practicedWordsTotal, 50), target: 50, met: practicedWordsTotal >= 50 },
      { id: 'vocab_100', title: '100 palabras dominadas', desc: 'Practica con acierto 100 palabras entre A1 y B2.', category: 'Vocabulario', current: clamp(practicedWordsTotal, 100), target: 100, met: practicedWordsTotal >= 100 },
      { id: 'topics_explorer_3', title: 'Curiosidad en marcha', desc: 'Practica palabras en 3 temas distintos.', category: 'Vocabulario', current: clamp(topicsWithProgress, 3), target: 3, met: topicsWithProgress >= 3 },
      { id: 'topics_all_5', title: '5 temas en marcha', desc: 'Practica al menos 1 palabra en 5 temas distintos.', category: 'Vocabulario', current: clamp(topicsWithProgress, 5), target: 5, met: topicsWithProgress >= 5 },
      { id: 'mastered_10', title: '10 palabras sólidas', desc: 'Domina 10 palabras con repetición activa.', category: 'Vocabulario', current: clamp(masteredWordsTotal, 10), target: 10, met: masteredWordsTotal >= 10 },
      { id: 'micro_3', title: 'Ritmo sereno', desc: 'Completa 3 sesiones de práctica.', category: 'Práctica', current: clamp(microSessions, 3), target: 3, met: microSessions >= 3 },
      { id: 'micro_10', title: 'Constancia práctica', desc: 'Completa 10 sesiones de práctica.', category: 'Práctica', current: clamp(microSessions, 10), target: 10, met: microSessions >= 10 },
      { id: 'first_phrase_built', title: 'Primera frase armada', desc: 'Acierta tu primer ejercicio de ordenar frase.', category: 'Práctica', current: clamp(phraseBuilds, 1), target: 1, met: phraseBuilds >= 1 },
      { id: 'review_20', title: 'Memoria firme', desc: 'Acumula 20 tarjetas repasadas a tu ritmo.', category: 'Memoria', current: clamp(reviewsCount, 20), target: 20, met: reviewsCount >= 20 },
      { id: 'readings_all_4', title: 'Lector en francés', desc: 'Explora 4 lecturas guiadas.', category: 'Exploración', current: clamp(readingsCount, 4), target: 4, met: readingsCount >= 4 },
      { id: 'readings_all_7', title: 'Biblioteca completa', desc: 'Explora las 7 lecturas guiadas (A0–B2).', category: 'Exploración', current: clamp(readingsCount, 7), target: 7, met: readingsCount >= 7 },
      { id: 'route_b2_complete', title: 'Ruta A0–B2 lograda', desc: 'Completa los 12 módulos desde A0 hasta B2.', category: 'Ruta', current: clamp(completedCount, 12), target: 12, met: completedCount >= 12 },
      { id: 'level_test_done', title: 'Nivel descubierto', desc: 'Completa el examen de nivel para conocer tu punto de partida.', category: 'Exploración', current: b2i(Boolean(this.state.placement)), target: 1, met: Boolean(this.state.placement) },
    ];

    return defs.map((d) => {
      const unlockedAt = this.state.achievements[d.id];
      const unlocked = Boolean(unlockedAt) || d.met;
      return {
        id: d.id,
        title: d.title,
        description: d.desc,
        category: d.category,
        unlocked,
        unlockedAt: unlockedAt || undefined,
        progressCurrent: unlocked && d.current < d.target ? d.target : d.current,
        progressTarget: d.target,
      };
    });
  }

  private evaluateAchievements(now: Date): Achievement[] {
    const iso = now.toISOString();
    const newly: Achievement[] = [];
    for (let pass = 0; pass < 2; pass++) {
      const all = this.buildAchievements();
      let passUnlocked = 0;
      for (const a of all) {
        if (a.unlocked && !this.state.achievements[a.id]) {
          this.state.achievements[a.id] = iso;
          this.state.totalPoints += 1;
          newly.push({ ...a, unlockedAt: iso });
          passUnlocked++;
        }
      }
      if (passUnlocked === 0) break;
    }
    return newly;
  }

  private normalizeState(now: Date): void {
    this.state.version = Math.max(this.state.version || 2, 2);
    this.state.modules ||= {};
    this.state.cards ||= {};
    this.state.reviews ||= [];
    this.state.readingsVisited ||= {};
    this.state.achievements ||= {};
    this.state.selectedTopics ||= [];
    this.state.vocabProgress ||= {};
    this.state.checkInDays ||= {};
    if (Object.keys(this.state.cards).length === 0) {
      for (const c of this.catalog.initialFSRSCards(now)) {
        this.state.cards[c.id] = c;
      }
    }
    if (!this.state.sensory || this.state.sensory.speechRate <= 0) {
      this.state.sensory = defaultSensory();
    }
  }

  private syncCatalogSeedCardCopy(): void {
    for (const mod of this.catalog.modules) {
      for (const sc of mod.seedCards) {
        const card = this.state.cards[sc.id];
        if (!card) continue;
        card.moduleId = mod.id;
        card.promptEs = sc.promptEs;
        card.targetFr = sc.targetFr;
        card.ruleTag = sc.ruleTag;
        card.explanation = sc.explanation;
      }
    }
  }

  private persist(): Promise<void> {
    if (!this.pool && !this.jsonPath) return Promise.resolve();
    const snapshot = structuredClone(this.state);
    const reviewsToInsert = this.pendingReviews.splice(0, this.pendingReviews.length);
    this.saveQueue = this.saveQueue.then(async () => {
      if (this.pool) {
        try {
          await this.saveToMySQL(snapshot, reviewsToInsert);
        } catch (err) {
          // Restore failed review entries so the next persist retries them
          this.pendingReviews.unshift(...reviewsToInsert);
          throw err;
        }
      } else if (this.jsonPath) {
        await this.saveToJSON(snapshot);
      }
    });
    return this.saveQueue;
  }

  // ---- MySQL persistence (Hostinger / Docker) ----

  private async initMySQLSchema(): Promise<void> {
    if (!this.pool) return;
    const statements = [
      `CREATE TABLE IF NOT EXISTS syntaxe_profile (
        id TINYINT PRIMARY KEY,
        version INT NOT NULL DEFAULT 2,
        sensory_json TEXT NOT NULL,
        selected_topics_json TEXT NOT NULL,
        phonetics_checks INT NOT NULL DEFAULT 0,
        practice_sessions_completed INT NOT NULL DEFAULT 0,
        phrase_builds_correct INT NOT NULL DEFAULT 0,
        total_points INT NOT NULL DEFAULT 0,
        placement_json TEXT NULL,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS syntaxe_modules (
        module_id VARCHAR(64) PRIMARY KEY,
        completed TINYINT(1) NOT NULL DEFAULT 0,
        best_score INT NOT NULL DEFAULT 0,
        total_drills INT NOT NULL DEFAULT 0,
        completed_at VARCHAR(40) NOT NULL DEFAULT '',
        last_studied_at VARCHAR(40) NOT NULL DEFAULT ''
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS syntaxe_cards (
        id VARCHAR(120) PRIMARY KEY,
        module_id VARCHAR(64) NOT NULL,
        prompt_es TEXT NOT NULL,
        target_fr TEXT NOT NULL,
        rule_tag VARCHAR(120) NOT NULL,
        explanation TEXT NOT NULL,
        state VARCHAR(24) NOT NULL,
        stability DOUBLE NOT NULL DEFAULT 0,
        difficulty DOUBLE NOT NULL DEFAULT 0,
        reps INT NOT NULL DEFAULT 0,
        lapses INT NOT NULL DEFAULT 0,
        last_review VARCHAR(40) NOT NULL DEFAULT '',
        due VARCHAR(40) NOT NULL,
        scheduled_days DOUBLE NOT NULL DEFAULT 0
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS syntaxe_reviews (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        card_id VARCHAR(120) NOT NULL,
        rating TINYINT NOT NULL,
        stability DOUBLE NOT NULL,
        difficulty DOUBLE NOT NULL,
        reviewed_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS syntaxe_vocab_progress (
        word_id VARCHAR(64) PRIMARY KEY,
        topic_id VARCHAR(64) NOT NULL,
        attempts INT NOT NULL DEFAULT 0,
        correct_count INT NOT NULL DEFAULT 0,
        mastered TINYINT(1) NOT NULL DEFAULT 0,
        last_practiced VARCHAR(40) NOT NULL DEFAULT ''
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS syntaxe_achievements (
        achievement_id VARCHAR(64) PRIMARY KEY,
        unlocked_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS syntaxe_checkins (
        day_key VARCHAR(16) PRIMARY KEY,
        checked_in_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS syntaxe_readings_visited (
        reading_id VARCHAR(64) PRIMARY KEY,
        visited TINYINT(1) NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    ];
    for (const sql of statements) {
      await this.pool.query(sql);
    }
    // Safe migration for existing MySQL tables created before placement_json was added
    try {
      await this.pool.query('ALTER TABLE syntaxe_profile ADD COLUMN placement_json TEXT NULL');
    } catch {
      // Column already exists
    }
  }

  private async loadFromMySQL(): Promise<void> {
    if (!this.pool) return;
    const [profiles] = await this.pool.query<RowDataPacket[]>('SELECT * FROM syntaxe_profile WHERE id = 1');
    if (profiles.length === 0) return;

    const p = profiles[0];
    this.state.version = Number(p.version) || 2;
    this.state.sensory = JSON.parse(String(p.sensory_json || '{}'));
    this.state.selectedTopics = JSON.parse(String(p.selected_topics_json || '[]'));
    this.state.phoneticsChecks = Number(p.phonetics_checks) || 0;
    this.state.practiceSessionsCompleted = Number(p.practice_sessions_completed) || 0;
    this.state.phraseBuildsCorrect = Number(p.phrase_builds_correct) || 0;
    this.state.totalPoints = Number(p.total_points) || 0;
    this.state.placement = p.placement_json ? JSON.parse(String(p.placement_json)) : undefined;
    this.state.updatedAt = String(p.updated_at || new Date().toISOString());

    const [mods] = await this.pool.query<RowDataPacket[]>('SELECT * FROM syntaxe_modules');
    this.state.modules = {};
    for (const r of mods) {
      this.state.modules[String(r.module_id)] = {
        moduleId: String(r.module_id),
        completed: Boolean(r.completed),
        bestScore: Number(r.best_score) || 0,
        totalDrills: Number(r.total_drills) || 0,
        completedAt: String(r.completed_at || '') || undefined,
        lastStudiedAt: String(r.last_studied_at || '') || undefined,
      };
    }

    const [cards] = await this.pool.query<RowDataPacket[]>('SELECT * FROM syntaxe_cards');
    this.state.cards = {};
    for (const r of cards) {
      this.state.cards[String(r.id)] = {
        id: String(r.id),
        moduleId: String(r.module_id),
        promptEs: String(r.prompt_es),
        targetFr: String(r.target_fr),
        ruleTag: String(r.rule_tag),
        explanation: String(r.explanation),
        state: String(r.state) as FSRSCard['state'],
        stability: Number(r.stability) || 0,
        difficulty: Number(r.difficulty) || 0,
        reps: Number(r.reps) || 0,
        lapses: Number(r.lapses) || 0,
        lastReview: String(r.last_review || ''),
        due: String(r.due),
        scheduledDays: Number(r.scheduled_days) || 0,
      };
    }

    const [revs] = await this.pool.query<RowDataPacket[]>('SELECT * FROM syntaxe_reviews ORDER BY id ASC');
    this.state.reviews = revs.map((r) => ({
      cardId: String(r.card_id),
      rating: Number(r.rating) as Rating,
      stability: Number(r.stability) || 0,
      difficulty: Number(r.difficulty) || 0,
      reviewedAt: String(r.reviewed_at),
    }));

    const [vps] = await this.pool.query<RowDataPacket[]>('SELECT * FROM syntaxe_vocab_progress');
    this.state.vocabProgress = {};
    for (const r of vps) {
      this.state.vocabProgress[String(r.word_id)] = {
        wordId: String(r.word_id),
        topicId: String(r.topic_id),
        attempts: Number(r.attempts) || 0,
        correctCount: Number(r.correct_count) || 0,
        mastered: Boolean(r.mastered),
        lastPracticed: String(r.last_practiced || '') || undefined,
      };
    }

    const [achs] = await this.pool.query<RowDataPacket[]>('SELECT * FROM syntaxe_achievements');
    this.state.achievements = {};
    for (const r of achs) {
      this.state.achievements[String(r.achievement_id)] = String(r.unlocked_at);
    }

    const [checks] = await this.pool.query<RowDataPacket[]>('SELECT * FROM syntaxe_checkins');
    this.state.checkInDays = {};
    for (const r of checks) {
      this.state.checkInDays[String(r.day_key)] = String(r.checked_in_at);
    }

    const [reads] = await this.pool.query<RowDataPacket[]>('SELECT * FROM syntaxe_readings_visited');
    this.state.readingsVisited = {};
    for (const r of reads) {
      if (Boolean(r.visited)) this.state.readingsVisited[String(r.reading_id)] = true;
    }
  }

  private async saveToMySQL(snap: UserState, newReviews: ReviewLog[]): Promise<void> {
    if (!this.pool) return;
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();

      await conn.query(
        `REPLACE INTO syntaxe_profile
         (id, version, sensory_json, selected_topics_json, phonetics_checks, practice_sessions_completed, phrase_builds_correct, total_points, placement_json, updated_at)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          snap.version,
          JSON.stringify(snap.sensory),
          JSON.stringify(snap.selectedTopics),
          snap.phoneticsChecks,
          snap.practiceSessionsCompleted,
          snap.phraseBuildsCorrect,
          snap.totalPoints,
          snap.placement ? JSON.stringify(snap.placement) : null,
          snap.updatedAt,
        ]
      );

      const modRows = Object.values(snap.modules).map((m) => [
        m.moduleId, m.completed ? 1 : 0, m.bestScore, m.totalDrills, m.completedAt || '', m.lastStudiedAt || '',
      ]);
      if (modRows.length > 0) {
        await conn.query(
          `REPLACE INTO syntaxe_modules (module_id, completed, best_score, total_drills, completed_at, last_studied_at)
           VALUES ?`,
          [modRows]
        );
      }

      const cardRows = Object.values(snap.cards).map((c) => [
        c.id, c.moduleId, c.promptEs, c.targetFr, c.ruleTag, c.explanation,
        c.state, c.stability, c.difficulty, c.reps, c.lapses, c.lastReview || '', c.due, c.scheduledDays,
      ]);
      if (cardRows.length > 0) {
        await conn.query(
          `REPLACE INTO syntaxe_cards
           (id, module_id, prompt_es, target_fr, rule_tag, explanation, state, stability, difficulty, reps, lapses, last_review, due, scheduled_days)
           VALUES ?`,
          [cardRows]
        );
      }

      if (newReviews.length > 0) {
        const revRows = newReviews.map((r) => [r.cardId, r.rating, r.stability, r.difficulty, r.reviewedAt]);
        await conn.query(
          'INSERT INTO syntaxe_reviews (card_id, rating, stability, difficulty, reviewed_at) VALUES ?',
          [revRows]
        );
        // Keep only the latest 500 reviews without rewriting the table on every save
        await conn.query(
          `DELETE FROM syntaxe_reviews WHERE id NOT IN (
             SELECT id FROM (SELECT id FROM syntaxe_reviews ORDER BY id DESC LIMIT 500) AS recent_reviews
           )`
        );
      }

      const vpRows = Object.values(snap.vocabProgress).map((wp) => [
        wp.wordId, wp.topicId, wp.attempts, wp.correctCount, wp.mastered ? 1 : 0, wp.lastPracticed || '',
      ]);
      if (vpRows.length > 0) {
        await conn.query(
          `REPLACE INTO syntaxe_vocab_progress (word_id, topic_id, attempts, correct_count, mastered, last_practiced)
           VALUES ?`,
          [vpRows]
        );
      }

      const achRows = Object.entries(snap.achievements).map(([id, unlockedAt]) => [id, unlockedAt]);
      if (achRows.length > 0) {
        await conn.query(
          'REPLACE INTO syntaxe_achievements (achievement_id, unlocked_at) VALUES ?',
          [achRows]
        );
      }

      const checkRows = Object.entries(snap.checkInDays).map(([dayKey, checkedAt]) => [dayKey, checkedAt]);
      if (checkRows.length > 0) {
        await conn.query(
          'REPLACE INTO syntaxe_checkins (day_key, checked_in_at) VALUES ?',
          [checkRows]
        );
      }

      const readRows = Object.entries(snap.readingsVisited)
        .filter(([, visited]) => visited)
        .map(([rid]) => [rid, 1]);
      if (readRows.length > 0) {
        await conn.query(
          'REPLACE INTO syntaxe_readings_visited (reading_id, visited) VALUES ?',
          [readRows]
        );
      }

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  // ---- Local JSON fallback (when DB_HOST is not set) ----

  private async loadFromJSON(): Promise<void> {
    if (!this.jsonPath) return;
    try {
      const raw = await fs.readFile(this.jsonPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<UserState>;
      this.state = { ...this.state, ...parsed };
    } catch {
      // Fresh state
    }
  }

  private async saveToJSON(snap: UserState): Promise<void> {
    if (!this.jsonPath) return;
    await fs.mkdir(path.dirname(this.jsonPath), { recursive: true });
    const tmp = `${this.jsonPath}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(snap, null, 2), 'utf8');
    await fs.rename(tmp, this.jsonPath);
  }
}

function defaultSensory(): SensoryPrefs {
  return {
    reducedMotion: false,
    silentMode: false,
    speechRate: 0.85,
    darkMode: false,
    showIpa: true,
    showLiteralEs: true,
  };
}

function defaultState(catalog: CurriculumCatalog, now: Date): UserState {
  const cards: Record<string, FSRSCard> = {};
  for (const c of catalog.initialFSRSCards(now)) {
    cards[c.id] = c;
  }
  return {
    version: 2,
    updatedAt: now.toISOString(),
    sensory: defaultSensory(),
    modules: {},
    cards,
    reviews: [],
    readingsVisited: {},
    phoneticsChecks: 0,
    achievements: {},
    selectedTopics: [],
    vocabProgress: {},
    practiceSessionsCompleted: 0,
    phraseBuildsCorrect: 0,
    checkInDays: {},
    totalPoints: 0,
  };
}

function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function loyaltyLevel(points: number): { levelName: string; nextLevelPoints: number } {
  if (points >= 150) return { levelName: 'Francés en tu día', nextLevelPoints: 0 };
  if (points >= 70) return { levelName: 'Compañero diario', nextLevelPoints: 150 };
  if (points >= 30) return { levelName: 'Buen hábito', nextLevelPoints: 70 };
  if (points >= 10) return { levelName: 'Ritmo constante', nextLevelPoints: 30 };
  return { levelName: 'Primeros pasos', nextLevelPoints: 10 };
}

function computeStreaks(days: Record<string, string>, now: Date): { current: number; best: number } {
  const keys = Object.keys(days).sort();
  if (keys.length === 0) return { current: 0, best: 0 };

  let run = 1;
  let best = 1;
  for (let i = 1; i < keys.length; i++) {
    const prev = Date.parse(`${keys[i - 1]}T00:00:00Z`);
    const curr = Date.parse(`${keys[i]}T00:00:00Z`);
    const diffDays = Math.round((curr - prev) / 86_400_000);
    if (diffDays === 1) {
      run++;
      if (run > best) best = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }

  let current = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days[formatLocalDate(cursor)]) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (days[formatLocalDate(cursor)]) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { current, best };
}
