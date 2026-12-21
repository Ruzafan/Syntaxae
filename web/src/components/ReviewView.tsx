import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import { useFeedbackSound } from '../hooks/useFeedbackSound';
import type { Achievement, EnrichedCardView, LoyaltyStatus, SensoryPrefs, SyntaxDiagnostic } from '../types';
import { AccentBar } from './AccentBar';
import { BookIcon, PlayIcon, SpeakerIcon } from './Icons';
import { PhonemeStrip } from './PhonemeStrip';

interface ReviewViewProps {
  sensory: SensoryPrefs;
  onSpeak: (text: string) => void;
  onDueCountChange: (dueCount: number) => void;
  onAchievementsUpdate: (all: Achievement[], newly: Achievement[], loyalty?: LoyaltyStatus) => void;
  onGoToHome?: () => void;
  onGoToReadings?: () => void;
}

type CardFilter = 'all' | 'due' | 'consolidated';

function humanCardState(state: EnrichedCardView['card']['state'], dueNow: boolean): string {
  if (state === 'new') return 'Nueva';
  if (state === 'review' && !dueNow) return 'Consolidada';
  return 'En práctica';
}

export function ReviewView({
  sensory,
  onSpeak,
  onDueCountChange,
  onAchievementsUpdate,
  onGoToHome,
  onGoToReadings,
}: ReviewViewProps) {
  const [dueCards, setDueCards] = useState<EnrichedCardView[]>([]);
  const [allCards, setAllCards] = useState<EnrichedCardView[]>([]);
  const [initialDueTotal, setInitialDueTotal] = useState(0);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'queue' | 'database'>('queue');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CardFilter>('all');
  const [revealed, setRevealed] = useState(false);
  const [showWriteInput, setShowWriteInput] = useState(false);
  const [typed, setTyped] = useState('');
  const [diag, setDiag] = useState<SyntaxDiagnostic | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { unlockAudio, playSuccess } = useFeedbackSound(sensory.silentMode);

  const loadCards = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const allRes = await api.listCards(false);
      const dueList = allRes.cards.filter((c) => c.dueNow);
      setAllCards(allRes.cards);
      setDueCards(dueList);
      setInitialDueTotal(dueList.length);
      setReviewedCount(0);
      onDueCountChange(allRes.dueCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las tarjetas.');
    } finally {
      setLoading(false);
    }
  }, [onDueCountChange]);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const active = dueCards[0];

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCards.filter((item) => {
      if (statusFilter === 'due' && !item.dueNow) return false;
      if (statusFilter === 'consolidated' && !(item.card.state === 'review' && !item.dueNow)) return false;
      if (!q) return true;
      return (
        item.card.promptEs.toLowerCase().includes(q) ||
        item.card.targetFr.toLowerCase().includes(q) ||
        item.card.ruleTag.toLowerCase().includes(q)
      );
    });
  }, [allCards, searchQuery, statusFilter]);

  const handleInsertAccent = (ch: string) => {
    const el = inputRef.current;
    if (!el) {
      setTyped((prev) => prev + ch);
      return;
    }
    const start = el.selectionStart ?? typed.length;
    const end = el.selectionEnd ?? typed.length;
    const next = typed.slice(0, start) + ch + typed.slice(end);
    setTyped(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + ch.length, start + ch.length);
    });
  };

  const handleReveal = async () => {
    if (!active) return;
    setError('');
    if (typed.trim()) {
      unlockAudio();
      try {
        const d = await api.checkSyntax(typed, [active.card.targetFr]);
        setDiag(d);
        if (d.passed) {
          playSuccess();
        }
      } catch {
        setDiag(null);
      }
    }
    setRevealed(true);
  };

  const handleRate = async (rating: 1 | 2 | 3 | 4) => {
    if (!active || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.reviewCard(active.card.id, rating);
      if (res.achievements) {
        onAchievementsUpdate(res.achievements, res.newlyUnlocked ?? [], res.loyalty);
      }
      const updated = res.card;
      const merged: EnrichedCardView = {
        ...updated,
        phonetics: updated.phonetics ?? active.phonetics,
      };

      setAllCards((prev) => prev.map((c) => (c.card.id === merged.card.id ? merged : c)));
      setDueCards((prev) => {
        const rest = prev.filter((c) => c.card.id !== merged.card.id);
        return merged.dueNow ? [...rest, merged] : rest;
      });
      if (!merged.dueNow) {
        setReviewedCount((n) => n + 1);
      }
      onDueCountChange(res.dueCount);

      setRevealed(false);
      setShowWriteInput(false);
      setTyped('');
      setDiag(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el repaso. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Repasar</h1>
        <div className="segment-tabs" role="tablist" aria-label="Vista de repaso" style={{ marginBottom: 0 }}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'queue'}
            className="segment-tab"
            onClick={() => setMode('queue')}
          >
            Hoy ({dueCards.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'database'}
            className="segment-tab"
            onClick={() => setMode('database')}
          >
            Todas ({allCards.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="diag-box diag-box--err" role="alert" style={{ marginTop: 0, marginBottom: 14 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="panel">Cargando...</div>
      ) : mode === 'database' ? (
        <div className="panel">
          <div className="review-filter-bar">
            <input
              type="search"
              className="text-input"
              placeholder="Buscar palabra, frase o tema..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Buscar tarjetas"
            />
            <div className="filter-pills" role="group" aria-label="Filtrar tarjetas por estado">
              {(
                [
                  ['all', 'Todas'],
                  ['due', 'Pendientes'],
                  ['consolidated', 'Consolidadas'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="chip-toggle"
                  aria-pressed={statusFilter === id}
                  onClick={() => setStatusFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="spec-table-wrap">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>Español</th>
                  <th>Francés</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {filteredCards.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: '18px 12px' }}>
                      No hay tarjetas que coincidan con tu búsqueda.
                    </td>
                  </tr>
                ) : (
                  filteredCards.map((item) => {
                    const statusLabel = humanCardState(item.card.state, item.dueNow);
                    return (
                      <tr key={item.card.id}>
                        <td>{item.card.promptEs}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
                            <div>
                              <strong>{item.card.targetFr}</strong>
                              {sensory.showIpa && (
                                <div className="phoneme-ipa">{item.phonetics.fullIpa}</div>
                              )}
                            </div>
                            <button
                              type="button"
                              className="icon-audio-btn"
                              disabled={sensory.silentMode}
                              onClick={() => onSpeak(item.card.targetFr)}
                              aria-label={`Escuchar ${item.card.targetFr}`}
                              title="Escuchar"
                            >
                              <SpeakerIcon size={15} />
                            </button>
                          </div>
                        </td>
                        <td>
                          <span
                            className={`soft-pill ${
                              statusLabel === 'Consolidada'
                                ? 'soft-pill--ok'
                                : statusLabel === 'Nueva'
                                  ? 'soft-pill--accent'
                                  : ''
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : !active ? (
        <div className="micro-summary-card">
          <h2 className="micro-prompt-word">Todo al día</h2>
          <span className="soft-pill soft-pill--ok">
            {reviewedCount > 0
              ? `¡${reviewedCount} ${reviewedCount === 1 ? 'tarjeta repasada' : 'tarjetas repasadas'} hoy!`
              : 'Sin tarjetas pendientes'}
          </span>
          {(onGoToHome || onGoToReadings) && (
            <div className="micro-summary-actions">
              {onGoToHome && (
                <button type="button" className="btn btn-primary warm-cta-btn" onClick={onGoToHome}>
                  <PlayIcon size={18} />
                  <span>Practicar en Aprender</span>
                </button>
              )}
              {onGoToReadings && (
                <button type="button" className="btn" onClick={onGoToReadings}>
                  <BookIcon size={17} />
                  <span>Ir a Lecturas guiadas</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {initialDueTotal > 0 && (
            <div className="review-progress-wrap">
              <div className="review-progress-meta tabular-nums">
                <span>Progreso de hoy</span>
                <span>
                  {reviewedCount} / {Math.max(initialDueTotal, reviewedCount + dueCards.length)}
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill progress-fill--gold"
                  style={{
                    width: `${Math.round(
                      (reviewedCount / Math.max(initialDueTotal, reviewedCount + dueCards.length, 1)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="soft-pill soft-pill--accent">{active.card.ruleTag}</span>
            <span className="soft-pill">{humanCardState(active.card.state, active.dueNow)}</span>
          </div>

          <div className="micro-prompt-card" style={{ border: 'none', background: 'var(--bg-low)' }}>
            <span className="micro-prompt-kicker">¿Cómo se dice en francés?</span>
            <h2 className="micro-prompt-word">{active.card.promptEs}</h2>
          </div>

          {!revealed ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {showWriteInput && (
                <div>
                  <input
                    id="fsrs-recall-input"
                    ref={inputRef}
                    type="text"
                    className="text-input"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleReveal();
                    }}
                    placeholder="Escríbelo en francés..."
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <AccentBar onInsert={handleInsertAccent} />
                </div>
              )}

              <button
                type="button"
                className="btn btn-primary warm-cta-btn"
                onClick={() => void handleReveal()}
              >
                {typed.trim() ? 'Comprobar' : 'Ver respuesta'}
              </button>

              {!showWriteInput && (
                <button
                  type="button"
                  className="btn btn-quiet"
                  style={{ alignSelf: 'center' }}
                  onClick={() => setShowWriteInput(true)}
                >
                  Escribir respuesta
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {diag && (
                <div
                  className={`micro-feedback ${diag.passed ? 'micro-feedback--ok' : 'micro-feedback--miss'}`}
                >
                  <strong>{diag.headline}</strong>
                </div>
              )}

              <div className="micro-prompt-card" style={{ padding: '20px 18px' }}>
                <div className="micro-prompt-word">{active.card.targetFr}</div>
                {sensory.showIpa && (
                  <p className="micro-ipa">{active.phonetics.fullIpa}</p>
                )}
                <button
                  type="button"
                  className="btn btn-soft"
                  disabled={sensory.silentMode}
                  onClick={() => onSpeak(active.card.targetFr)}
                >
                  <SpeakerIcon size={17} />
                  <span>{sensory.silentMode ? 'En silencio' : 'Escuchar'}</span>
                </button>
              </div>

              <PhonemeStrip
                analysis={active.phonetics}
                showIpa={sensory.showIpa}
                silentMode={sensory.silentMode}
                compact
              />

              <div className="panel-well" style={{ fontSize: '0.92rem' }}>
                {active.card.explanation}
              </div>

              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: 6, textAlign: 'center' }}>
                  ¿Qué tal salió?
                </div>
                <div className="fsrs-ratings">
                  {active.previews.map((p) => (
                    <button
                      key={p.rating}
                      type="button"
                      className="fsrs-rate-btn"
                      disabled={submitting}
                      onClick={() => void handleRate(p.rating)}
                    >
                      <strong>{p.label}</strong>
                      <span className="fsrs-rate-interval">{p.humanInterval}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
