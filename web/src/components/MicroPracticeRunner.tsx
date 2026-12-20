import { useMemo, useState } from 'react';
import { api } from '../api/client';
import type {
  Achievement,
  PracticeAnswerResponse,
  PracticeSession,
  SensoryPrefs,
  TopicSummary,
} from '../types';
import {
  CheckCircleIcon,
  CheckIcon,
  CloseIcon,
  PlayIcon,
  SpeakerIcon,
  StarIcon,
  TopicIcon,
  TrophyIcon,
} from './Icons';

interface MicroPracticeRunnerProps {
  session: PracticeSession;
  topicMeta?: TopicSummary;
  sensory: SensoryPrefs;
  onSpeak: (text: string) => void;
  onClose: () => void;
  onRestart: (topicId: string) => void;
  onStepRecorded: (res: PracticeAnswerResponse) => void;
}

export function MicroPracticeRunner({
  session,
  topicMeta,
  sensory,
  onSpeak,
  onClose,
  onRestart,
  onStepRecorded,
}: MicroPracticeRunnerProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState('');
  const [pickedBlocks, setPickedBlocks] = useState<number[]>([]);
  const [result, setResult] = useState<PracticeAnswerResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [sessionUnlocked, setSessionUnlocked] = useState<Achievement[]>([]);
  const [latestTopic, setLatestTopic] = useState<TopicSummary | undefined>(topicMeta);
  const [finished, setFinished] = useState(false);

  const step = session.steps[stepIdx];
  const isLastStep = stepIdx === session.steps.length - 1;

  const builtPhrase = useMemo(() => {
    if (!step?.blocks) return '';
    return pickedBlocks.map((idx) => step.blocks![idx]).join(' ');
  }, [step, pickedBlocks]);

  const userAnswer = step?.type === 'build_phrase' ? builtPhrase : selectedOption;
  const canCheck = Boolean(userAnswer.trim()) && !submitting && !result;

  const handleCheck = async () => {
    if (!step || !canCheck) return;
    setSubmitting(true);
    try {
      const res = await api.submitPracticeAnswer({
        topicId: session.topicId,
        wordId: step.wordId,
        stepType: step.type,
        userAnswer,
        isLastStep,
      });
      setResult(res);
      if (res.correct) {
        setCorrectCount((c) => c + 1);
      }
      if (res.topicProgress?.id) {
        setLatestTopic(res.topicProgress);
      }
      if (res.newlyUnlocked && res.newlyUnlocked.length > 0) {
        setSessionUnlocked((prev) => {
          const seen = new Set(prev.map((a) => a.id));
          return [...prev, ...res.newlyUnlocked.filter((a) => !seen.has(a.id))];
        });
      }
      onStepRecorded(res);
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (isLastStep) {
      setFinished(true);
      return;
    }
    setStepIdx((i) => i + 1);
    setSelectedOption('');
    setPickedBlocks([]);
    setResult(null);
  };

  const topicIcon = latestTopic?.icon ?? 'home';

  if (finished) {
    return (
      <div className="micro-shell">
        <header className="micro-topbar">
          <button type="button" className="micro-close-btn" aria-label="Cerrar" onClick={onClose}>
            <CloseIcon size={20} />
          </button>
          <span className={`topic-pill topic-theme--${session.topicId}`}>
            <TopicIcon icon={topicIcon} size={15} />
            <span>{session.topicTitle}</span>
          </span>
          <span className="micro-counter">
            {session.totalSteps} / {session.totalSteps}
          </span>
        </header>

        <main className="micro-center">
          <section className="micro-summary-card" aria-label="Resumen de práctica">
            <div className="micro-summary-icon">
              <TrophyIcon size={28} />
            </div>

            <h1 className="micro-prompt-word">¡5 pasos hechos!</h1>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              <span className="soft-pill soft-pill--ok">
                <CheckIcon size={14} />
                <span>
                  {correctCount} / {session.totalSteps} aciertos
                </span>
              </span>
              {latestTopic && (
                <span className={`topic-pill topic-theme--${session.topicId}`}>
                  <span>
                    {latestTopic.practicedWords} / {latestTopic.totalWords} palabras
                  </span>
                </span>
              )}
            </div>

            {sessionUnlocked.length > 0 && (
              <div className="lesson-ach-banner" role="status" aria-live="polite">
                <div className="lesson-ach-banner-title">
                  <StarIcon size={16} filled />
                  <span>
                    {sessionUnlocked.length === 1
                      ? 'Nuevo logro'
                      : `${sessionUnlocked.length} nuevos logros`}
                  </span>
                </div>
                {sessionUnlocked.map((ach) => (
                  <div key={ach.id} style={{ fontSize: '0.94rem' }}>
                    <strong>{ach.title}</strong> · {ach.description}
                  </div>
                ))}
              </div>
            )}

            <div className="micro-summary-actions">
              <button
                type="button"
                className="btn btn-primary warm-cta-btn"
                onClick={() => onRestart(session.topicId)}
              >
                <PlayIcon size={19} />
                <span>Otra ronda (5 pasos)</span>
              </button>
              <button type="button" className="btn" onClick={onClose}>
                Volver a Aprender
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (!step) return null;

  const promptDisplay = step.type === 'listen_pick' ? step.french : step.spanish;
  const promptKicker =
    step.type === 'listen_pick'
      ? 'Elige el significado'
      : step.type === 'es_to_fr'
        ? '¿Cómo se dice en francés?'
        : 'Ordena la frase';

  return (
    <div className="micro-shell">
      {/* Top Step Indicator (exact Stitch pattern) */}
      <header className="micro-topbar">
        <button type="button" className="micro-close-btn" aria-label="Cerrar" onClick={onClose}>
          <CloseIcon size={20} />
        </button>

        <div
          className="micro-dots"
          aria-label={`Progreso: paso ${stepIdx + 1} de ${session.totalSteps}`}
        >
          {session.steps.map((s, idx) => (
            <span
              key={s.stepIndex}
              className={`micro-dot ${idx <= stepIdx ? 'micro-dot--active' : ''}`}
            />
          ))}
        </div>

        <span className="micro-counter">
          {stepIdx + 1} / {session.totalSteps}
        </span>
      </header>

      {/* Focused Single-Task Area */}
      <main className="micro-center">
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <span className={`topic-pill topic-theme--${session.topicId}`}>
            <TopicIcon icon={topicIcon} size={15} />
            <span>{session.topicTitle}</span>
          </span>
        </div>

        {/* Large Prompt Card */}
        <section className="micro-prompt-card" aria-label="Ejercicio actual">
          <span className="micro-prompt-kicker">{promptKicker}</span>
          <h1 className="micro-prompt-word">{promptDisplay}</h1>

          {step.type === 'listen_pick' && sensory.showIpa && step.ipa && (
            <p className="micro-ipa">{step.ipa}</p>
          )}

          {step.type === 'listen_pick' && (
            <button
              type="button"
              className="btn btn-soft"
              style={{ marginTop: 4 }}
              disabled={sensory.silentMode}
              onClick={() => onSpeak(step.french)}
            >
              <SpeakerIcon size={18} />
              <span>{sensory.silentMode ? 'En silencio' : 'Escuchar'}</span>
            </button>
          )}
        </section>

        {/* Interactive Options (4 clean choices) */}
        {(step.type === 'listen_pick' || step.type === 'es_to_fr') && step.options && (
          <section className="micro-choices" role="radiogroup" aria-label="Opciones">
            {step.options.map((opt) => {
              const isSelected = selectedOption === opt;
              let stateClass = '';
              if (result) {
                if (opt === result.expected) {
                  stateClass = 'micro-choice-btn--correct';
                } else if (isSelected && !result.correct) {
                  stateClass = 'micro-choice-btn--wrong';
                }
              } else if (isSelected) {
                stateClass = 'micro-choice-btn--selected';
              }

              return (
                <button
                  key={opt}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={Boolean(result)}
                  className={`micro-choice-btn ${stateClass}`}
                  onClick={() => setSelectedOption(opt)}
                >
                  <span>{opt}</span>
                  {isSelected && !result && (
                    <span className="topic-check">
                      <CheckCircleIcon size={21} />
                    </span>
                  )}
                  {result && opt === result.expected && (
                    <span className="topic-check">
                      <CheckCircleIcon size={21} />
                    </span>
                  )}
                </button>
              );
            })}
          </section>
        )}

        {/* Phrase Builder (2-4 blocks) */}
        {step.type === 'build_phrase' && step.blocks && (
          <section aria-label="Ordena las palabras">
            <div className="builder-tray">
              {pickedBlocks.length === 0 ? (
                <span style={{ color: 'var(--ink-muted)', fontSize: '0.92rem' }}>
                  Toca las palabras en orden
                </span>
              ) : (
                pickedBlocks.map((bIdx, pos) => (
                  <button
                    key={`${bIdx}-${pos}`}
                    type="button"
                    className="block-tile"
                    disabled={Boolean(result)}
                    onClick={() =>
                      setPickedBlocks((prev) => prev.filter((_, i) => i !== pos))
                    }
                  >
                    {step.blocks![bIdx]}
                  </button>
                ))
              )}
            </div>

            <div className="builder-bank">
              {step.blocks.map((blk, idx) => {
                const used = pickedBlocks.includes(idx);
                return (
                  <button
                    key={`${blk}-${idx}`}
                    type="button"
                    className="block-tile"
                    disabled={used || Boolean(result)}
                    onClick={() => setPickedBlocks((prev) => [...prev, idx])}
                  >
                    {blk}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 1-Line Calm Feedback */}
        {result && (
          <div
            className={`micro-feedback ${result.correct ? 'micro-feedback--ok' : 'micro-feedback--miss'}`}
            role="status"
            aria-live="polite"
          >
            <div className="micro-feedback-text">
              <strong>{result.feedback}</strong>
              {result.tip && <span className="micro-feedback-tip">{result.tip}</span>}
            </div>
            <button
              type="button"
              className="btn btn-quiet"
              disabled={sensory.silentMode}
              onClick={() => onSpeak(step.french)}
            >
              <SpeakerIcon size={15} />
              <span>Oír</span>
            </button>
          </div>
        )}
      </main>

      {/* Bottom Primary Pill Button */}
      <footer>
        {!result ? (
          <button
            type="button"
            className="btn btn-primary warm-cta-btn"
            disabled={!canCheck}
            onClick={() => void handleCheck()}
          >
            {submitting ? 'Comprobando...' : 'Comprobar'}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary warm-cta-btn"
            onClick={handleNext}
          >
            {isLastStep ? 'Ver resumen' : 'Siguiente'}
          </button>
        )}
      </footer>
    </div>
  );
}
