// FSRS-4.5 (Free Spaced Repetition Scheduler) in TypeScript.

export type Rating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy
export type CardState = 'new' | 'learning' | 'review' | 'relearning';

export interface FSRSCard {
  id: string;
  moduleId: string;
  promptEs: string;
  targetFr: string;
  ruleTag: string;
  explanation: string;
  state: CardState;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  lastReview: string; // ISO string or ''
  due: string;        // ISO string
  scheduledDays: number;
}

export interface IntervalPreview {
  rating: Rating;
  label: string;
  nextDays: number;
  humanInterval: string;
  newStability: number;
  newDifficulty: number;
}

const DEFAULT_WEIGHTS = [
  0.4072, 1.1829, 3.1262, 15.4722,
  7.2102, 0.5316, 1.0651, 0.0234,
  1.616, 0.1544, 1.0824,
  1.9813, 0.0953, 0.2975, 2.2042,
  0.2407, 2.9466,
];

const DECAY = -0.5;
const FACTOR = 19.0 / 81.0;
const TARGET_RETENTION = 0.9;
const MAX_INTERVAL_DAYS = 365.0;
const DAY_MS = 24 * 60 * 60 * 1000;

export class FSRSScheduler {
  private readonly weights = DEFAULT_WEIGHTS;
  private readonly requestRetention = TARGET_RETENTION;

  retrievability(card: FSRSCard, now: Date): number {
    if (card.state === 'new' || card.stability <= 0 || !card.lastReview) return 0;
    const elapsedDays = Math.max(0, (now.getTime() - new Date(card.lastReview).getTime()) / DAY_MS);
    return Math.pow(1 + (FACTOR * elapsedDays) / card.stability, DECAY);
  }

  review(card: FSRSCard, rating: Rating, now: Date): FSRSCard {
    const next: FSRSCard = { ...card, reps: card.reps + 1 };

    if (card.state === 'new' || !card.lastReview) {
      next.stability = this.initStability(rating);
      next.difficulty = this.initDifficulty(rating);
      if (rating === 1) {
        next.state = 'learning';
        next.lapses += 1;
        next.scheduledDays = 1 / 144; // 10 minutes
      } else {
        next.state = 'review';
        next.scheduledDays = this.nextInterval(next.stability);
      }
    } else {
      const elapsedDays = Math.max(0, (now.getTime() - new Date(card.lastReview).getTime()) / DAY_MS);
      const r = Math.pow(1 + (FACTOR * elapsedDays) / Math.max(card.stability, 0.1), DECAY);
      next.difficulty = this.nextDifficulty(card.difficulty, rating);

      if (rating === 1) {
        next.lapses += 1;
        next.state = 'relearning';
        next.stability = this.nextForgetStability(card.difficulty, card.stability, r);
        next.scheduledDays = 1 / 144;
      } else {
        next.state = 'review';
        next.stability = this.nextRecallStability(card.difficulty, card.stability, r, rating);
        next.scheduledDays = this.nextInterval(next.stability);
      }
    }

    next.lastReview = now.toISOString();
    next.due = new Date(now.getTime() + next.scheduledDays * DAY_MS).toISOString();
    next.stability = round2(next.stability);
    next.difficulty = round2(next.difficulty);
    next.scheduledDays = round2(next.scheduledDays);
    return next;
  }

  previewRatings(card: FSRSCard, now: Date): IntervalPreview[] {
    const labels: [Rating, string][] = [
      [1, 'Repetir'],
      [2, 'Difícil'],
      [3, 'Bien'],
      [4, 'Fácil'],
    ];
    return labels.map(([rating, label]) => {
      const sim = this.review(card, rating, now);
      return {
        rating,
        label,
        nextDays: sim.scheduledDays,
        humanInterval: formatInterval(sim.scheduledDays),
        newStability: sim.stability,
        newDifficulty: sim.difficulty,
      };
    });
  }

  private initStability(r: Rating): number {
    return Math.max(this.weights[Math.min(3, Math.max(0, r - 1))], 0.1);
  }

  private initDifficulty(r: Rating): number {
    return clamp(this.weights[4] - (r - 3) * this.weights[5], 1, 10);
  }

  private nextDifficulty(d: number, r: Rating): number {
    const nextD = d - this.weights[6] * (r - 3);
    const reverted = this.weights[7] * this.initDifficulty(3) + (1 - this.weights[7]) * nextD;
    return clamp(reverted, 1, 10);
  }

  private nextRecallStability(d: number, st: number, r: number, rating: Rating): number {
    const hardPenalty = rating === 2 ? this.weights[15] : 1;
    const easyBonus = rating === 4 ? this.weights[16] : 1;
    const gain =
      Math.exp(this.weights[8]) *
      (11 - d) *
      Math.pow(st, -this.weights[9]) *
      (Math.exp((1 - r) * this.weights[10]) - 1) *
      hardPenalty *
      easyBonus;
    return Math.max(st * (1 + gain), 0.1);
  }

  private nextForgetStability(d: number, st: number, r: number): number {
    const nextS =
      this.weights[11] *
      Math.pow(d, -this.weights[12]) *
      (Math.pow(st + 1, this.weights[13]) - 1) *
      Math.exp((1 - r) * this.weights[14]);
    return clamp(nextS, 0.1, st);
  }

  private nextInterval(stability: number): number {
    const interval = (stability / FACTOR) * (Math.pow(this.requestRetention, 1 / DECAY) - 1);
    return Math.round(clamp(interval, 1, MAX_INTERVAL_DAYS));
  }
}

export function formatInterval(days: number): string {
  if (days < 0.05) return '10 min';
  if (days < 1.5) return '1 día';
  if (days < 30) return `${Math.round(days)} días`;
  const months = Math.round(days / 30);
  return months === 1 ? '1 mes' : `${months} meses`;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
