import { useMemo, useState } from 'react';
import type { Achievement, LoyaltyStatus, PlacementResult, TopicSummary } from '../types';
import {
  BookIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  CpuIcon,
  PathIcon,
  PlayIcon,
  SoundIcon,
  StarIcon,
  TopicIcon,
  TrophyIcon,
} from './Icons';

interface AprenderHomeProps {
  topics: TopicSummary[];
  selectedTopics: string[];
  loyalty: LoyaltyStatus | null;
  placement: PlacementResult | null;
  achievements: Achievement[];
  dueCount: number;
  loadingSession: boolean;
  onSelectTopic: (topicId: string) => void;
  onStartPractice: (topicId: string) => void;
  onStartLevelTest: () => void;
  onGoToReview: () => void;
  onGoToAchievements: () => void;
  onOpenExtra: (view: 'guides' | 'pronunciation' | 'readings' | 'golab') => void;
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 20;

const SHORT_CUES: Record<string, string> = {
  casa: 'casa, cocina, rutina',
  amigos: 'saludar, planes, charlar',
  francia: 'tren, hotel, direcciones',
  comida: 'café, panadería, pedir',
  tiempo_libre: 'música, paseos, calma',
};

export function AprenderHome({
  topics,
  selectedTopics,
  loyalty,
  placement,
  achievements,
  dueCount,
  loadingSession,
  onSelectTopic,
  onStartPractice,
  onStartLevelTest,
  onGoToReview,
  onGoToAchievements,
  onOpenExtra,
}: AprenderHomeProps) {
  const [showMoreTools, setShowMoreTools] = useState(false);

  const activeTopicId = selectedTopics[0] ?? topics[0]?.id ?? 'casa';
  const activeTopic = topics.find((t) => t.id === activeTopicId) ?? topics[0];

  const unlockedAchievements = useMemo(
    () => achievements.filter((a) => a.unlocked),
    [achievements]
  );

  const stripAchievements = useMemo(() => {
    if (unlockedAchievements.length > 0) {
      return [...unlockedAchievements]
        .sort((a, b) => (b.unlockedAt || '').localeCompare(a.unlockedAt || ''))
        .slice(0, 3);
    }
    return achievements
      .filter((a) => ['checkin_first', 'topic_chosen', 'first_micro_session'].includes(a.id))
      .slice(0, 2);
  }, [achievements, unlockedAchievements]);

  return (
    <div className="home-stack">
      {/* Compact Daily Loyalty Strip (1 row desktop / max 2 lines mobile, zero paragraphs) */}
      {loyalty && (
        <section className="loyalty-strip" aria-label="Fidelización diaria">
          <div className="loyalty-meta">
            <span className="loyalty-points-pill">
              <span aria-hidden="true">✦</span>
              <span>{loyalty.totalPoints} pts</span>
            </span>
            <span className="loyalty-level-wrap">
              <strong>{loyalty.levelName}</strong>
              <span className="loyalty-days">
                · {loyalty.totalDays} {loyalty.totalDays === 1 ? 'día' : 'días'}
              </span>
            </span>
          </div>

          <div className="loyalty-week" aria-label="Días activos esta semana">
            {loyalty.weekDays.map((day) => (
              <span
                key={day.date}
                title={`${day.date}${day.active ? ' · sumado' : ''}`}
                aria-label={`${day.label}: ${day.active ? 'activo' : 'pendiente'}`}
                className={`loyalty-day ${day.active ? 'loyalty-day--active' : ''} ${day.isToday ? 'loyalty-day--today' : ''}`}
              >
                {day.label}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Compact Level Test Strip */}
      <section className="level-strip" aria-label="Test de nivel">
        {placement ? (
          <>
            <div className="level-strip-info">
              <span className="level-mini-pill">Nivel {placement.level}</span>
              <strong>{placement.label}</strong>
              <span className="loyalty-days tabular-nums">
                · {placement.score}/{placement.total}
              </span>
            </div>
            <button type="button" className="warm-link" onClick={onStartLevelTest}>
              Repetir test
            </button>
          </>
        ) : (
          <>
            <div className="level-strip-info">
              <strong>¿Cuál es tu nivel de francés?</strong>
              <span className="loyalty-days">· 8 preguntas rápidas</span>
            </div>
            <button type="button" className="btn btn-quiet" onClick={onStartLevelTest}>
              Hacer test (2 min)
            </button>
          </>
        )}
      </section>

      {/* Warm CTA Card */}
      <section className="warm-cta-card" aria-label="Práctica rápida">
        <div className="warm-cta-meta">
          <span>{activeTopic ? `${activeTopic.title} · sin prisa` : 'Tu práctica · sin prisa'}</span>
          <span className="tabular-nums">5 pasos</span>
        </div>

        <button
          type="button"
          className="btn btn-primary warm-cta-btn"
          disabled={loadingSession || !activeTopic}
          onClick={() => activeTopic && onStartPractice(activeTopic.id)}
        >
          <PlayIcon size={20} />
          <span>{loadingSession ? 'Preparando...' : 'Practicar 3 min'}</span>
        </button>

        {dueCount > 0 && (
          <div className="warm-cta-secondary">
            <span className="tabular-nums">
              {dueCount} {dueCount === 1 ? 'palabra para repasar' : 'palabras para repasar'}
            </span>
            <button type="button" className="warm-link" onClick={onGoToReview}>
              Repasar
            </button>
          </div>
        )}
      </section>

      {/* Topic Grid: "¿Qué te motiva hoy?" */}
      <section aria-labelledby="topics-heading">
        <h1 id="topics-heading" className="topics-heading">
          ¿Qué te motiva hoy?
        </h1>

        <div className="topic-grid" role="radiogroup" aria-label="Temas de vocabulario">
          {topics.map((topic, idx) => {
            const isActive = topic.id === activeTopicId;
            const isWide = topics.length % 2 === 1 && idx === topics.length - 1;
            const ratio = topic.totalWords > 0 ? topic.practicedWords / topic.totalWords : 0;
            const dashOffset = RING_CIRCUMFERENCE * (1 - Math.max(ratio, 0.04));
            const cue = SHORT_CUES[topic.id] ?? topic.sampleWords.slice(0, 3).join(', ');

            return (
              <button
                key={topic.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                className={`topic-card topic-theme--${topic.id} ${isActive ? 'topic-card--selected' : ''} ${isWide ? 'topic-card--wide' : ''}`}
                onClick={() => onSelectTopic(topic.id)}
              >
                <div className="topic-card-top">
                  <div className="topic-ring-wrap">
                    <svg className="topic-ring-svg" viewBox="0 0 48 48" aria-hidden="true">
                      <circle cx="24" cy="24" r="20" className="topic-ring-bg" />
                      <circle
                        cx="24"
                        cy="24"
                        r="20"
                        className="topic-ring-fg"
                        strokeDasharray={RING_CIRCUMFERENCE}
                        strokeDashoffset={dashOffset}
                      />
                    </svg>
                    <div className="topic-icon-bubble">
                      <TopicIcon icon={topic.icon} size={20} />
                    </div>
                  </div>

                  {!isWide && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="topic-count-tag">
                        {topic.practicedWords}/{topic.totalWords}
                      </span>
                      {isActive && (
                        <span className="topic-check" aria-hidden="true">
                          <CheckCircleIcon size={20} />
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="topic-body">
                  <span className="topic-title">{topic.title}</span>
                  <span className="topic-samples">{cue}</span>
                </div>

                {isWide && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <span className="topic-count-tag">
                      {topic.practicedWords}/{topic.totalWords}
                    </span>
                    {isActive && (
                      <span className="topic-check" aria-hidden="true">
                        <CheckCircleIcon size={20} />
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Achievements Strip */}
      <button
        type="button"
        className="home-ach-strip"
        onClick={onGoToAchievements}
        aria-label="Ver todos los logros"
      >
        <div className="home-ach-head">
          <span className="home-ach-title">
            <span style={{ color: 'var(--tertiary)', display: 'inline-flex' }}>
              <TrophyIcon size={18} />
            </span>
            <span>Logros</span>
          </span>
          <span className="topic-count-tag">
            {unlockedAchievements.length} / {achievements.length}
          </span>
        </div>

        <div className="home-ach-pills">
          {stripAchievements.map((ach, idx) => (
            <span
              key={ach.id}
              className={`ach-pill ${
                ach.unlocked
                  ? idx % 2 === 0
                    ? 'ach-pill--warm'
                    : 'ach-pill--botanical'
                  : 'ach-pill--pending'
              }`}
            >
              <StarIcon size={13} filled={ach.unlocked} />
              <span>{ach.title}</span>
            </span>
          ))}
        </div>
      </button>

      {/* Discreet Collapsible Extra Tools */}
      <div className="more-tools-box">
        <button
          type="button"
          className="more-tools-toggle"
          aria-expanded={showMoreTools}
          onClick={() => setShowMoreTools((v) => !v)}
        >
          <span>Más herramientas</span>
          <ChevronDownIcon size={15} />
        </button>

        {showMoreTools && (
          <div className="more-tools-grid">
            <button type="button" className="btn btn-quiet" onClick={() => onOpenExtra('guides')}>
              <PathIcon size={15} />
              <span>Guías M0–M6</span>
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => onOpenExtra('pronunciation')}
            >
              <SoundIcon size={15} />
              <span>Pronunciación</span>
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => onOpenExtra('readings')}>
              <BookIcon size={15} />
              <span>Lecturas</span>
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => onOpenExtra('golab')}>
              <CpuIcon size={15} />
              <span>Motor Node.js</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
