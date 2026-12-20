import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import type { Achievement, EnrichedCardView, SensoryPrefs, SyntaxDiagnostic } from '../types';
import { AccentBar } from './AccentBar';
import { SpeakerIcon } from './Icons';
import { PhonemeStrip } from './PhonemeStrip';

interface ReviewViewProps {
  sensory: SensoryPrefs;
  onSpeak: (text: string) => void;
  onDueCountChange: (dueCount: number) => void;
  onAchievementsUpdate: (all: Achievement[], newly: Achievement[], loyalty?: import('../types').LoyaltyStatus) => void;
}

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
}: ReviewViewProps) {
  const [dueCards, setDueCards] = useState<EnrichedCardView[]>([]);
  const [allCards, setAllCards] = useState<EnrichedCardView[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'queue' | 'database'>('queue');
  const [revealed, setRevealed] = useState(false);
  const [showWriteInput, setShowWriteInput] = useState(false);
  const [typed, setTyped] = useState('');
  const [diag, setDiag] = useState<SyntaxDiagnostic | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadCards = useCallback(async () => {
    setLoading(true);
    try {
      const [dueRes, allRes] = await Promise.all([api.listCards(true), api.listCards(false)]);
      setDueCards(dueRes.cards);
      setAllCards(allRes.cards);
      onDueCountChange(dueRes.dueCount);
    } finally {
      setLoading(false);
    }
  }, [onDueCountChange]);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const active = dueCards[0];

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
    if (typed.trim()) {
      const d = await api.checkSyntax(typed, [active.card.targetFr]);
      setDiag(d);
    }
    setRevealed(true);
  };

  const handleRate = async (rating: 1 | 2 | 3 | 4) => {
    if (!active) return;
    setSubmitting(true);
    try {
      const res = await api.reviewCard(active.card.id, rating);
      if (res.achievements) {
        onAchievementsUpdate(res.achievements, res.newlyUnlocked ?? [], res.loyalty);
      }
      setRevealed(false);
      setShowWriteInput(false);
      setTyped('');
      setDiag(null);
      await loadCards();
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

      {loading ? (
        <div className="panel">Cargando...</div>
      ) : mode === 'database' ? (
        <div className="panel">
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
                {allCards.map((item) => {
                  const statusLabel = humanCardState(item.card.state, item.dueNow);
                  return (
                    <tr key={item.card.id}>
                      <td>{item.card.promptEs}</td>
                      <td>
                        <strong>{item.card.targetFr}</strong>
                        {sensory.showIpa && (
                          <div className="phoneme-ipa">{item.phonetics.fullIpa}</div>
                        )}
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
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : !active ? (
        <div className="micro-summary-card">
          <h2 className="micro-prompt-word">Todo al día</h2>
          <span className="soft-pill soft-pill--ok">Sin tarjetas pendientes</span>
        </div>
      ) : (
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
