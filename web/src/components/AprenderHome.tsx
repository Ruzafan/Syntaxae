import { useMemo, useState } from 'react';
import type { Achievement, CEFRLevel, LoyaltyStatus, PlacementResult, TopicKind, TopicSummary } from '../types';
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
  onOpenModule: (moduleId: string) => void;
  onGoToReview: () => void;
  onGoToAchievements: () => void;
  onOpenExtra: (view: 'guides' | 'pronunciation' | 'readings' | 'golab') => void;
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 20;

const LEVEL_FILTERS: Array<'Todos' | CEFRLevel> = ['Todos', 'A1', 'A2', 'B1', 'B2'];
const KIND_FILTERS: Array<{ id: 'all' | TopicKind; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'vocab', label: 'Vocabulario' },
  { id: 'grammar', label: 'Verbos y gramática' },
];

const SHORT_CUES: Record<string, string> = {
  casa: 'casa, cocina, rutina',
  amigos: 'saludar, planes, charlar',
  francia: 'tren, hotel, direcciones',
  comida: 'café, panadería, pedir',
  tiempo_libre: 'música, paseos, calma',
  familia: 'presentarte, edad, familia',
  compras: 'tallas, ropa, pagar',
  salud: 'médico, farmacia, síntomas',
  trabajo: 'oficina, reuniones, clases',
  tiempo_ciudad: 'clima, horas, barrio',
  viajes_b1: 'retrasos, reservas, vuelos',
  tecnologia: 'apps, red, privacidad',
  emociones: 'empatía, trato, carácter',
  cultura: 'cine, libros, actualidad',
  debate: 'matizar, conectores, ideas',
  entorno_pro: 'plazos, proyectos, acuerdo',
  sociedad: 'sostenibilidad, ciudad, futuro',
  expresiones_b2: 'giros naturales y estilo',
  verbos_esenciales: 'je suis, j’ai, je vais, je fais',
  verbos_er: 'parler, manger, habiter',
  articulos_negacion: "l', du, ne…pas, est-ce que",
  pasado_a2: "j'ai parlé, je suis allé, j'étais",
  verbos_modales_b1: 'pouvoir, vouloir, en, y, lui',
  tiempos_b2: 'futuro, condicional, subjuntivo',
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
  onOpenModule,
  onGoToReview,
  onGoToAchievements,
  onOpenExtra,
}: AprenderHomeProps) {
  const [showMoreTools, setShowMoreTools] = useState(false);
  const [kindFilter, setKindFilter] = useState<'all' | TopicKind>('all');
  const [levelFilter, setLevelFilter] = useState<'Todos' | CEFRLevel>('Todos');

  const activeTopicId = selectedTopics[0] ?? topics[0]?.id ?? 'casa';
  const activeTopic = topics.find((t) => t.id === activeTopicId) ?? topics[0];

  const topicsByKind = useMemo(() => {
    if (kindFilter === 'all') return topics;
    return topics.filter((t) => (t.kind ?? 'vocab') === kindFilter);
  }, [topics, kindFilter]);

  const visibleTopics = useMemo(() => {
    if (levelFilter === 'Todos') return topicsByKind;
    return topicsByKind.filter((t) => t.level === levelFilter);
  }, [topicsByKind, levelFilter]);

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
      {/* Compact Daily Loyalty Strip */}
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

      {/* Compact On-Demand CEFR Level Test Strip (A0 -> B2) */}
      <section className="level-strip" aria-label="Examen de nivel">
        {placement ? (
          <>
            <div className="level-strip-info">
              <span className="level-mini-pill">Nivel {placement.level}</span>
              <strong>{placement.label}</strong>
              <span className="loyalty-days tabular-nums">
                · {placement.score}/{placement.total}
              </span>
            </div>
            <div className="level-strip-actions">
              {placement.recommendedModule && (
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => onOpenModule(placement.recommendedModule)}
                >
                  <PathIcon size={14} />
                  <span>Guía recomendada</span>
                </button>
              )}
              <button type="button" className="warm-link" onClick={onStartLevelTest}>
                Repetir examen
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="level-strip-info">
              <strong>¿Cuál es tu nivel de francés?</strong>
              <span className="loyalty-days">· A0–B2 · 12 preguntas</span>
            </div>
            <button type="button" className="btn btn-quiet" onClick={onStartLevelTest}>
              Examen de nivel
            </button>
          </>
        )}
      </section>

      {/* Warm CTA Card */}
      <section className="warm-cta-card" aria-label="Práctica rápida">
        <div className="warm-cta-meta">
          <span>
            {activeTopic
              ? `${activeTopic.title} (${activeTopic.level}) · sin prisa`
              : 'Tu práctica · sin prisa'}
          </span>
          <span className="tabular-nums">10 preguntas</span>
        </div>

        <button
          type="button"
          className="btn btn-primary warm-cta-btn"
          disabled={loadingSession || !activeTopic}
          onClick={() => activeTopic && onStartPractice(activeTopic.id)}
        >
          <PlayIcon size={20} />
          <span>{loadingSession ? 'Preparando...' : 'Practicar 10 preguntas'}</span>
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

      {/* Always-visible compact quick tools row (mobile-friendly 1-tap access above 18 topics) */}
      <nav className="quick-tools-row" aria-label="Accesos rápidos">
        <button type="button" className="quick-tool-pill" onClick={() => onOpenExtra('guides')}>
          <PathIcon size={15} />
          <span>Guías A0–B2</span>
        </button>
        <button type="button" className="quick-tool-pill" onClick={() => onOpenExtra('readings')}>
          <BookIcon size={15} />
          <span>Lecturas</span>
        </button>
        <button type="button" className="quick-tool-pill" onClick={() => onOpenExtra('pronunciation')}>
          <SoundIcon size={15} />
          <span>Pronunciación</span>
        </button>
      </nav>

      {/* Topic Grid with kind + CEFR level filters */}
      <section aria-labelledby="topics-heading">
        <div className="topics-header-row">
          <h1 id="topics-heading" className="topics-heading" style={{ margin: 0 }}>
            ¿Qué te motiva hoy?
          </h1>
          <span className="topic-count-tag tabular-nums">
            {topics.length} bloques · {topics.reduce((acc, t) => acc + t.totalWords, 0)} tarjetas
          </span>
        </div>

        <div className="filter-pills" role="group" aria-label="Filtrar por tipo de práctica" style={{ marginBottom: 8 }}>
          {KIND_FILTERS.map((kf) => {
            const count =
              kf.id === 'all'
                ? topics.length
                : topics.filter((t) => (t.kind ?? 'vocab') === kf.id).length;
            return (
              <button
                key={kf.id}
                type="button"
                className="chip-toggle"
                aria-pressed={kindFilter === kf.id}
                onClick={() => setKindFilter(kf.id)}
              >
                {kf.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="filter-pills" role="group" aria-label="Filtrar temas por nivel" style={{ marginBottom: 14 }}>
          {LEVEL_FILTERS.map((lv) => {
            const count =
              lv === 'Todos'
                ? topicsByKind.length
                : topicsByKind.filter((t) => t.level === lv).length;
            return (
              <button
                key={lv}
                type="button"
                className="chip-toggle"
                aria-pressed={levelFilter === lv}
                onClick={() => setLevelFilter(lv)}
              >
                {lv} ({count})
              </button>
            );
          })}
        </div>

        <div className="topic-grid" role="radiogroup" aria-label="Temas de vocabulario, verbos y gramática">
          {visibleTopics.map((topic, idx) => {
            const isActive = topic.id === activeTopicId;
            const isRecommended = placement?.recommendedTopic === topic.id;
            const isGrammar = topic.kind === 'grammar';
            const isWide = visibleTopics.length % 2 === 1 && idx === visibleTopics.length - 1;
            const ratio = topic.totalWords > 0 ? topic.practicedWords / topic.totalWords : 0;
            const dashOffset = RING_CIRCUMFERENCE * (1 - Math.max(ratio, 0.04));
            const cue = SHORT_CUES[topic.id] ?? topic.sampleWords.slice(0, 3).join(', ');
            const themeClass = `topic-theme--${topic.id} topic-level--${topic.level.toLowerCase()}`;

            return (
              <button
                key={topic.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                disabled={loadingSession}
                className={`topic-card ${themeClass} ${isActive ? 'topic-card--selected' : ''} ${isWide ? 'topic-card--wide' : ''}`}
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {isRecommended && (
                        <span className="topic-rec-badge" title="Recomendado según tu examen de nivel">
                          ★ Tu nivel
                        </span>
                      )}
                      {isGrammar && (
                        <span className="topic-kind-badge">Gramática</span>
                      )}
                      <span className={`topic-level-badge topic-level-badge--${topic.level.toLowerCase()}`}>
                        {topic.level}
                      </span>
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'wrap' }}>
                    {isRecommended && (
                      <span className="topic-rec-badge" title="Recomendado según tu examen de nivel">
                        ★ Tu nivel
                      </span>
                    )}
                    {isGrammar && (
                      <span className="topic-kind-badge">Gramática</span>
                    )}
                    <span className={`topic-level-badge topic-level-badge--${topic.level.toLowerCase()}`}>
                      {topic.level}
                    </span>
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

      {/* Discreet technical tools drawer */}
      <div className="more-tools-box">
        <button
          type="button"
          className="more-tools-toggle"
          aria-expanded={showMoreTools}
          onClick={() => setShowMoreTools((v) => !v)}
        >
          <span>Más opciones</span>
          <ChevronDownIcon size={15} />
        </button>

        {showMoreTools && (
          <div className="more-tools-grid">
            <button type="button" className="btn btn-quiet" onClick={onStartLevelTest}>
              <StarIcon size={15} />
              <span>Examen de nivel</span>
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
