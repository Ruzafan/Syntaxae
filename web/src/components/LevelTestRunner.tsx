import { useState } from 'react';
import { api } from '../api/client';
import type {
  PlacementQuestion,
  PlacementResult,
  PlacementSubmitResponse,
  SensoryPrefs,
} from '../types';
import { CloseIcon, PlayIcon, SpeakerIcon, StarIcon } from './Icons';

interface LevelTestRunnerProps {
  questions: PlacementQuestion[];
  sensory: SensoryPrefs;
  onSpeak: (text: string) => void;
  onClose: () => void;
  onCompleted: (res: PlacementSubmitResponse) => void;
  onStartRecommended: (topicId: string) => void;
}

export function LevelTestRunner({
  questions,
  sensory,
  onSpeak,
  onClose,
  onCompleted,
  onStartRecommended,
}: LevelTestRunnerProps) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<PlacementResult | null>(null);
  const [pointsAwarded, setPointsAwarded] = useState(0);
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
          <span className="micro-step-count">Resultado</span>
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
              <span>Empezar con {result.recommendedTopicTitle}</span>
            </button>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-quiet" onClick={onClose}>
                Volver al inicio
              </button>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => {
                  setResult(null);
                  setIdx(0);
                  setAnswers({});
                  setSelected('');
                }}
              >
                Repetir test
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!q) return null;

  return (
    <div className="micro-shell">
      <header className="micro-topbar">
        <button type="button" className="micro-close-btn" onClick={onClose} aria-label="Salir del test">
          <CloseIcon size={20} />
        </button>

        <div className="micro-dots" aria-label={`Pregunta ${idx + 1} de ${questions.length}`}>
          {questions.map((item, i) => (
            <span
              key={item.id}
              className={`micro-dot ${i < idx ? 'micro-dot--done' : i === idx ? 'micro-dot--current' : ''}`}
            />
          ))}
        </div>

        <span className="micro-step-count tabular-nums">
          {idx + 1} / {questions.length}
        </span>
      </header>

      <div className="micro-topic-row">
        <span className="micro-topic-pill">Test de nivel · {q.skill}</span>
      </div>

      <div className="micro-prompt-card">
        <div className="level-q-prompt">{q.prompt}</div>

        {q.frenchText && (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            {sensory.showIpa && q.ipa && <span className="micro-ipa">{q.ipa}</span>}
            <button
              type="button"
              className="micro-audio-pill"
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

      <div className="level-footer-actions">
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
      </div>
    </div>
  );
}
