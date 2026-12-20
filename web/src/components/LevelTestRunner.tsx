import { useState } from 'react';
import { api } from '../api/client';
import type {
  PlacementQuestion,
  PlacementResult,
  PlacementSubmitResponse,
  SensoryPrefs,
} from '../types';
import { CloseIcon, PathIcon, PlayIcon, SpeakerIcon, StarIcon } from './Icons';

interface LevelTestRunnerProps {
  questions: PlacementQuestion[];
  sensory: SensoryPrefs;
  onSpeak: (text: string) => void;
  onClose: () => void;
  onCompleted: (res: PlacementSubmitResponse) => void;
  onStartRecommended: (topicId: string) => void;
  onOpenModule?: (moduleId: string) => void;
}

export function LevelTestRunner({
  questions,
  sensory,
  onSpeak,
  onClose,
  onCompleted,
  onStartRecommended,
  onOpenModule,
}: LevelTestRunnerProps) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<PlacementResult | null>(null);
  const [pointsAwarded, setPointsAwarded] = useState(0);
  const [showReview, setShowReview] = useState(false);
  const [error, setError] = useState('');

  const q = questions[idx];

  const advance = async (chosenAnswer: string) => {
    if (!q || submitting) return;
    const nextAnswers = { ...answers, [q.id]: chosenAnswer };
    setAnswers(nextAnswers);

    if (idx + 1 < questions.length) {
      setIdx((n) => n + 1);
      setSelected('');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const payload = questions.map((item) => ({
        questionId: item.id,
        answer: nextAnswers[item.id] ?? '',
      }));
      const res = await api.submitPlacement(payload);
      setResult(res.result);
      setPointsAwarded(res.pointsAwarded);
      setShowReview(false);
      onCompleted(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el resultado');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="micro-shell">
        <header className="micro-topbar">
          <button type="button" className="micro-close-btn" onClick={onClose} aria-label="Cerrar">
            <CloseIcon size={20} />
          </button>
          <span className="micro-step-count">Resultado del examen</span>
          <span className="micro-step-count tabular-nums">
            {result.score} / {result.total}
          </span>
        </header>

        <div className="level-result-card">
          <div className="level-result-badge">
            <span className="level-code">{result.level}</span>
            <span className="level-label">{result.label}</span>
          </div>

          <p className="level-summary">{result.summary}</p>

          {pointsAwarded > 0 && (
            <div className="loyalty-points-pill" style={{ alignSelf: 'center' }}>
              <StarIcon size={14} filled />
              <span>+{pointsAwarded} pts por descubrir tu nivel</span>
            </div>
          )}

          {result.levelBreakdown && result.levelBreakdown.length > 0 && (
            <div className="level-cefr-grid" aria-label="Desglose por nivel MCER">
              {result.levelBreakdown.map((lb) => {
                const ratio = lb.total > 0 ? lb.correct / lb.total : 0;
                return (
                  <div key={lb.level} className="level-cefr-cell">
                    <span className="level-cefr-tag">{lb.level}</span>
                    <strong className="tabular-nums">
                      {lb.correct} / {lb.total}
                    </strong>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${ratio >= 0.66 ? 'progress-fill--gold' : ''}`}
                        style={{ width: `${Math.round(ratio * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="level-breakdown">
            {result.breakdown.map((b) => (
              <div key={b.skill} className="level-skill-row">
                <span>{b.skill}</span>
                <strong className="tabular-nums">
                  {b.correct} / {b.total}
                </strong>
              </div>
            ))}
          </div>

          <div className="level-actions">
            <button
              type="button"
              className="btn btn-primary warm-cta-btn"
              onClick={() => onStartRecommended(result.recommendedTopic)}
            >
              <PlayIcon size={19} />
              <span>Practicar: {result.recommendedTopicTitle}</span>
            </button>

            {onOpenModule && result.recommendedModule && (
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => onOpenModule(result.recommendedModule)}
              >
                <PathIcon size={17} />
                <span>{result.recommendedModuleTitle || 'Abrir guía recomendada'}</span>
              </button>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              {result.review && result.review.length > 0 && (
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => setShowReview((v) => !v)}
                >
                  {showReview ? 'Ocultar revisión' : 'Revisar respuestas'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => {
                  setResult(null);
                  setShowReview(false);
                  setError('');
                  setIdx(0);
                  setAnswers({});
                  setSelected('');
                }}
              >
                Repetir examen
              </button>
              <button type="button" className="btn btn-quiet" onClick={onClose}>
                Volver al inicio
              </button>
            </div>
          </div>

          {showReview && result.review && (
            <div className="level-review-list" aria-label="Revisión de respuestas">
              {result.review.map((item, i) => (
                <div
                  key={item.questionId}
                  className={`level-review-item ${item.correct ? 'level-review-item--ok' : 'level-review-item--miss'}`}
                >
                  <div className="level-review-head">
                    <span className="level-mini-pill">
                      #{i + 1} · {item.tier}
                    </span>
                    <span className="level-review-status">
                      {item.correct ? 'Correcta' : item.givenAnswer ? 'A repasar' : 'Sin responder'}
                    </span>
                  </div>
                  <div className="level-review-prompt">{item.prompt}</div>
                  {item.frenchText && (
                    <div style={{ margin: '4px 0' }}>
                      <button
                        type="button"
                        className="btn btn-quiet"
                        disabled={sensory.silentMode}
                        onClick={() => onSpeak(item.frenchText!)}
                      >
                        <SpeakerIcon size={14} />
                        <span>Oír: «{item.frenchText}»</span>
                      </button>
                    </div>
                  )}
                  {!item.correct && (
                    <>
                      {item.givenAnswer && (
                        <div className="level-review-given">
                          Tu respuesta: <span>{item.givenAnswer}</span>
                        </div>
                      )}
                      <div className="level-review-answer">
                        Respuesta correcta: <strong>{item.correctAnswer}</strong>
                      </div>
                    </>
                  )}
                  <div className="level-review-exp">{item.explanation}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!q) return null;

  return (
    <div className="micro-shell">
      <header className="micro-topbar">
        <button type="button" className="micro-close-btn" onClick={onClose} aria-label="Salir del examen">
          <CloseIcon size={20} />
        </button>

        <div className="micro-dots micro-dots--compact" aria-label={`Pregunta ${idx + 1} de ${questions.length}`}>
          {questions.map((item, i) => (
            <span
              key={item.id}
              className={`micro-dot ${i < idx ? 'micro-dot--done' : i === idx ? 'micro-dot--active' : ''}`}
            />
          ))}
        </div>

        <span className="micro-counter tabular-nums">
          {idx + 1} / {questions.length}
        </span>
      </header>

      <div className="micro-center">
        <div className="micro-topic-row" style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="level-mini-pill">Nivel {q.tier}</span>
          <span className="soft-pill">Examen de nivel · {q.skill}</span>
        </div>

        <div className="micro-prompt-card">
          <div className="level-q-prompt">{q.prompt}</div>

          {q.frenchText && (
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              {sensory.showIpa && q.ipa && <span className="micro-ipa">{q.ipa}</span>}
              <button
                type="button"
                className="btn btn-soft"
                disabled={sensory.silentMode}
                onClick={() => onSpeak(q.frenchText!)}
              >
                <SpeakerIcon size={17} />
                <span>{sensory.silentMode ? 'En silencio' : 'Escuchar'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="micro-choices" role="radiogroup" aria-label="Opciones de respuesta">
          {q.options.map((opt) => {
            const isPicked = selected === opt;
            return (
              <button
                key={opt}
                type="button"
                role="radio"
                aria-checked={isPicked}
                className={`micro-choice-btn ${isPicked ? 'micro-choice-btn--selected' : ''}`}
                onClick={() => setSelected(opt)}
              >
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="diag-box diag-box--err" role="alert">
            {error}
          </div>
        )}
      </div>

      <footer className="level-footer-actions">
        <button
          type="button"
          className="btn btn-quiet"
          disabled={submitting}
          onClick={() => void advance('')}
        >
          No lo sé aún
        </button>

        <button
          type="button"
          className="btn btn-primary"
          style={{ borderRadius: '9999px', paddingInline: 26 }}
          disabled={!selected || submitting}
          onClick={() => void advance(selected)}
        >
          {submitting
            ? 'Calculando...'
            : idx + 1 < questions.length
              ? 'Siguiente'
              : 'Ver mi nivel'}
        </button>
      </footer>
    </div>
  );
}
