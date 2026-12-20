import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import type { Achievement, PhraseAnalysis, ReaderWord, Reading, SensoryPrefs } from '../types';
import { CheckIcon, SpeakerIcon } from './Icons';
import { PhonemeStrip } from './PhonemeStrip';

interface ReaderViewProps {
  readings: Reading[];
  readingsVisited?: Record<string, boolean>;
  sensory: SensoryPrefs;
  onSpeak: (text: string) => void;
  onCardAdded: (dueCount: number) => void;
  onAchievementsUpdate: (all: Achievement[], newly: Achievement[]) => void;
  onBackHome?: () => void;
}

const ROLE_LABELS_ES: Record<string, string> = {
  subject: 'sujeto',
  verb: 'verbo',
  article: 'artículo',
  negation: 'negación',
  connector: 'conector',
  pragmatic: 'cortesía',
  object: 'complemento',
};

export function ReaderView({
  readings,
  readingsVisited,
  sensory,
  onSpeak,
  onCardAdded,
  onAchievementsUpdate,
  onBackHome,
}: ReaderViewProps) {
  const [selectedReadingId, setSelectedReadingId] = useState(readings[0]?.id ?? '');
  const [showTranslations, setShowTranslations] = useState(true);
  const [inspectedWord, setInspectedWord] = useState<ReaderWord | null>(null);
  const [wordPhonetics, setWordPhonetics] = useState<PhraseAnalysis | null>(null);
  const [addedFeedback, setAddedFeedback] = useState<string>('');
  const [localVisited, setLocalVisited] = useState<Record<string, boolean>>(readingsVisited ?? {});
  const visitedRef = useRef<Set<string>>(new Set());
  const inspectorRef = useRef<HTMLDivElement | null>(null);

  const reading = readings.find((r) => r.id === selectedReadingId) ?? readings[0];

  useEffect(() => {
    if (readingsVisited) {
      setLocalVisited((prev) => ({ ...readingsVisited, ...prev }));
    }
  }, [readingsVisited]);

  useEffect(() => {
    if (!reading || visitedRef.current.has(reading.id)) return;
    visitedRef.current.add(reading.id);
    setLocalVisited((prev) => ({ ...prev, [reading.id]: true }));
    void api
      .visitReading(reading.id)
      .then((res) => {
        if (res.achievements) {
          onAchievementsUpdate(res.achievements, res.newlyUnlocked ?? []);
        }
      })
      .catch(() => {});
  }, [reading, onAchievementsUpdate]);

  const handleInspectWord = async (w: ReaderWord) => {
    setInspectedWord(w);
    setAddedFeedback('');
    try {
      const res = await api.compilePhonetics(w.surface, { skipAchievement: true });
      setWordPhonetics(res.analysis);
      requestAnimationFrame(() => {
        inspectorRef.current?.scrollIntoView({
          behavior: sensory.reducedMotion ? 'auto' : 'smooth',
          block: 'nearest',
        });
      });
    } catch {
      setWordPhonetics(null);
    }
  };

  const handleSaveToReview = async () => {
    if (!inspectedWord || !reading) return;
    const roleLabel = ROLE_LABELS_ES[inspectedWord.role] ?? inspectedWord.role;
    try {
      const res = await api.addCard({
        promptEs: inspectedWord.spanish,
        targetFr: inspectedWord.surface,
        ruleTag: `Lectura ${reading.level}`,
        explanation:
          inspectedWord.note ||
          `Forma base: ${inspectedWord.baseForm} (${roleLabel}). Guardada de «${reading.title}».`,
      });
      onCardAdded(res.dueCount);
      setAddedFeedback(
        res.created
          ? 'Guardada en tu sección de Repaso.'
          : 'Esta palabra ya estaba guardada en tu sección de Repaso.'
      );
    } catch {
      setAddedFeedback('No se pudo guardar ahora mismo. Reintenta en unos segundos.');
    }
  };

  if (!reading) return null;

  return (
    <div>
      {onBackHome && (
        <div style={{ marginBottom: 14 }}>
          <button type="button" className="btn btn-quiet" onClick={onBackHome}>
            Volver a Aprender
          </button>
        </div>
      )}

      <div className="page-header">
        <h1>Lecturas guiadas</h1>
        <p>
          Textos breves donde ya conoces casi todas las estructuras. Pulsa cualquier palabra para ver cómo
          suena, qué significa y guardarla para repasar más adelante.
        </p>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {readings.map((r) => {
          const visited = Boolean(localVisited[r.id]);
          return (
            <button
              key={r.id}
              type="button"
              className={`btn ${r.id === reading.id ? 'btn-primary' : ''}`}
              onClick={() => {
                setSelectedReadingId(r.id);
                setInspectedWord(null);
                setWordPhonetics(null);
              }}
            >
              {visited && <CheckIcon size={14} />}
              <span>
                {r.level}: {r.title}
              </span>
            </button>
          );
        })}
      </div>

      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.3rem' }}>{reading.title}</h2>
            <div style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>{reading.titleEs}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="soft-pill">Nivel {reading.level}</span>
            <span className="soft-pill">Recomendado tras {reading.prerequisite}</span>
            <button
              type="button"
              className="chip-toggle"
              aria-pressed={showTranslations}
              onClick={() => setShowTranslations((v) => !v)}
            >
              Traducción: {showTranslations ? 'Visible' : 'Oculta'}
            </button>
          </div>
        </div>
        <p style={{ margin: '0 0 18px', color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>{reading.summary}</p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {reading.sentences.map((sent) => (
            <div key={sent.id} className="panel-well">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ lineHeight: 1.9 }}>
                  {sent.words.map((w, idx) => (
                    <button
                      key={`${sent.id}-${idx}`}
                      type="button"
                      className={`reader-word-btn ${inspectedWord === w ? 'reader-word-btn--active' : ''}`}
                      onClick={() => void handleInspectWord(w)}
                    >
                      {w.surface}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={sensory.silentMode}
                  onClick={() => onSpeak(sent.french)}
                >
                  <SpeakerIcon size={14} />
                  <span>Escuchar</span>
                </button>
              </div>
              {showTranslations && (
                <div style={{ marginTop: 8, fontSize: '0.92rem' }}>
                  <div style={{ color: 'var(--ink-primary)' }}>{sent.spanish}</div>
                  {sensory.showLiteralEs && (
                    <div style={{ color: 'var(--ink-muted)', fontSize: '0.84rem' }}>
                      Traducción literal: «{sent.literalEs}»
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Live Word Inspector */}
      {inspectedWord && wordPhonetics && (
        <div ref={inspectorRef} className="panel" role="region" aria-live="polite" style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.2rem' }}>
                {inspectedWord.surface} = {inspectedWord.spanish}
              </h3>
              <div style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                Forma base: <strong>{inspectedWord.baseForm}</strong> · Función:{' '}
                <strong>{ROLE_LABELS_ES[inspectedWord.role] ?? inspectedWord.role}</strong>
              </div>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => void handleSaveToReview()}>
              Guardar para repasar
            </button>
          </div>
          {inspectedWord.note && (
            <p style={{ margin: '0 0 12px', color: 'var(--ink-secondary)' }}>{inspectedWord.note}</p>
          )}
          {addedFeedback && (
            <div className="diag-box diag-box--ok" style={{ marginTop: 0, marginBottom: 12 }}>
              {addedFeedback}
            </div>
          )}
          <PhonemeStrip
            analysis={wordPhonetics}
            showIpa={true}
            onSpeak={onSpeak}
            silentMode={sensory.silentMode}
          />
        </div>
      )}
    </div>
  );
}
