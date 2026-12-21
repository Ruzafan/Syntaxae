import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { useFeedbackSound } from '../hooks/useFeedbackSound';
import type {
  Achievement,
  PracticeAnswerResponse,
  PracticeSession,
  SensoryPrefs,
  TopicSummary,
} from '../types';
import {
  BookIcon,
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
  const newWords = session.newWords ?? [];
  const [showIntro, setShowIntro] = useState(newWords.length > 0);
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState('');
  const [pickedBlocks, setPickedBlocks] = useState<number[]>([]);
  const [result, setResult] = useState<PracticeAnswerResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [correctCount, setCorrectCount] = useState(0);
  const [sessionUnlocked, setSessionUnlocked] = useState<Achievement[]>([]);
  const [latestTopic, setLatestTopic] = useState<TopicSummary | undefined>(topicMeta);
  const [finished, setFinished] = useState(false);
  const { unlockAudio, playSuccess } = useFeedbackSound(sensory.silentMode);

  const step = session.steps[stepIdx];
  const isLastStep = stepIdx === session.steps.length - 1;
  const topicLevel = (session.topicLevel ?? latestTopic?.level ?? 'A1').toLowerCase();
  const topicPillClass = `topic-pill topic-theme--${session.topicId} topic-level--${topicLevel}`;

  const builtPhrase = useMemo(() => {
    if (!step?.blocks) return '';
    return pickedBlocks.map((idx) => step.blocks![idx]).join(' ');
  }, [step, pickedBlocks]);

  const userAnswer = step?.type === 'build_phrase' ? builtPhrase : selectedOption;
  const canCheck = Boolean(userAnswer.trim()) && !submitting && !result;

  const handleCheck = useCallback(async () => {
    if (!step || !canCheck) return;
    unlockAudio();
    setSubmitting(true);
    setError('');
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
        playSuccess();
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
    } catch (err) {
      setError(
        err instanceof Error
          ? `No se pudo comprobar: ${err.message}`
          : 'Sin conexión. Comprueba tu red e inténtalo de nuevo.'
      );
    } finally {
      setSubmitting(false);
    }
  }, [step, canCheck, session.topicId, userAnswer, isLastStep, onStepRecorded, unlockAudio, playSuccess]);

  const handleNext = useCallback(() => {
    setError('');
    if (isLastStep) {
      setFinished(true);
      return;
    }
    setStepIdx((i) => i + 1);
    setSelectedOption('');
    setPickedBlocks([]);
    setResult(null);
  }, [isLastStep]);

  // Keyboard shortcuts: 1-4 selects options, Enter checks or advances
  useEffect(() => {
    if (finished || showIntro || !step) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Enter') {
        if (result) {
          e.preventDefault();
          handleNext();
        } else if (canCheck) {
          e.preventDefault();
          void handleCheck();
        }
        return;
      }

      if (!result && step.options && ['1', '2', '3', '4'].includes(e.key)) {
        const option = step.options[Number(e.key) - 1];
        if (option) {
          e.preventDefault();
          setSelectedOption(option);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, showIntro, step, result, canCheck, handleCheck, handleNext]);

  const topicIcon = latestTopic?.icon ?? 'home';

  if (finished) {
    return (
      <div className="micro-shell">
        <header className="micro-topbar">
          <button type="button" className="micro-close-btn" aria-label="Cerrar" onClick={onClose}>
            <CloseIcon size={20} />
          </button>
          <span className={topicPillClass}>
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

            <h1 className="micro-prompt-word">¡{session.totalSteps} pasos hechos!</h1>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              <span className="soft-pill soft-pill--ok">
                <CheckIcon size={14} />
                <span>
                  {correctCount} / {session.totalSteps} aciertos
                </span>
              </span>
              {latestTopic && (
                <span className={topicPillClass}>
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
                <span>Otra ronda ({session.totalSteps} pasos)</span>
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

  if (showIntro && newWords.length > 0) {
    const isMidSession = stepIdx > 0 || Boolean(result);
    const isGrammar = session.topicKind === 'grammar';
    return (
      <div className="micro-shell">
        <header className="micro-topbar">
          <button
            type="button"
            className="micro-close-btn"
            aria-label={isMidSession ? 'Volver a la pregunta' : 'Cerrar'}
            onClick={() => (isMidSession ? setShowIntro(false) : onClose())}
          >
            <CloseIcon size={20} />
          </button>
          <span className={topicPillClass}>
            <TopicIcon icon={topicIcon} size={15} />
            <span>
              {session.topicTitle} · {session.topicLevel ?? latestTopic?.level ?? 'A1'}
            </span>
          </span>
          <span className="micro-counter tabular-nums">
            {newWords.length} {isGrammar ? (newWords.length === 1 ? 'forma' : 'formas') : 'nuevas'}
          </span>
        </header>

        <main className="micro-center" style={{ justifyContent: 'flex-start' }}>
          <section className="intro-word-card" aria-label={isGrammar ? 'Formas y reglas nuevas' : 'Palabras nuevas'}>
            <div className="intro-word-head">
              <h1 className="intro-word-title">
                {isGrammar
                  ? newWords.length === 1
                    ? '1 forma nueva'
                    : `${newWords.length} formas nuevas`
                  : newWords.length === 1
                    ? '1 palabra nueva'
                    : `${newWords.length} palabras nuevas`}
              </h1>
              <p className="intro-word-sub">
                {isGrammar
                  ? 'Repasa la conjugación o regla antes de practicar.'
                  : 'Échales un vistazo y escúchalas antes de empezar.'}
              </p>
            </div>

            <div className="intro-word-list">
              {newWords.map((w) => (
                <div key={w.id} className="intro-word-row">
                  <div className="intro-word-main">
                    <span className="intro-word-fr">{w.fr}</span>
                    {sensory.showIpa && w.ipa && (
                      <span className="intro-word-ipa">{w.ipa}</span>
                    )}
                    {isGrammar && w.tip && (
                      <span className="intro-word-tip">{w.tip}</span>
                    )}
                  </div>
                  <div className="intro-word-right">
                    <span className="intro-word-es">{w.es}</span>
                    <button
                      type="button"
                      className="icon-audio-btn"
                      disabled={sensory.silentMode}
                      onClick={() => onSpeak(w.fr)}
                      aria-label={`Escuchar ${w.fr}`}
                      title="Escuchar"
                    >
                      <SpeakerIcon size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>

        <footer className="micro-footer">
          <button
            type="button"
            className="btn btn-primary warm-cta-btn"
            onClick={() => setShowIntro(false)}
          >
            <PlayIcon size={19} />
            <span>
              {isMidSession
                ? 'Volver a la práctica'
                : `Empezar (${session.totalSteps} preguntas)`}
            </span>
          </button>
        </footer>
      </div>
    );
  }

  if (!step) return null;

  const isGrammar = session.topicKind === 'grammar';
  const promptDisplay = step.type === 'listen_pick' ? step.french : step.spanish;
  const promptKicker =
    step.type === 'listen_pick'
      ? 'Elige el significado'
      : step.type === 'es_to_fr'
        ? '¿Cómo se dice en francés?'
        : 'Ordena la frase';

  return (
    <div className="micro-shell">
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

      <main className="micro-center">
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className={topicPillClass}>
            <TopicIcon icon={topicIcon} size={15} />
            <span>
              {session.topicTitle} · {session.topicLevel ?? latestTopic?.level ?? 'A1'}
            </span>
          </span>
          {newWords.length > 0 && (
            <button
              type="button"
              className="micro-glossary-btn"
              onClick={() => setShowIntro(true)}
            >
              <BookIcon size={13} />
              <span>{isGrammar ? 'Ver reglas' : 'Ver palabras'}</span>
            </button>
          )}
        </div>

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

        {(step.type === 'listen_pick' || step.type === 'es_to_fr') && step.options && (
          <section className="micro-choices" role="radiogroup" aria-label="Opciones">
            {step.options.map((opt, idx) => {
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
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                    <span className="choice-key-hint" aria-hidden="true">
                      {idx + 1}
                    </span>
                    <span>{opt}</span>
                  </span>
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

        {error && (
          <div className="diag-box diag-box--err" role="alert" style={{ marginTop: 0 }}>
            {error}
          </div>
        )}

        {result && (
          <div
            className={`micro-feedback ${result.correct ? 'micro-feedback--ok' : 'micro-feedback--miss'}`}
            role="status"
            aria-live="polite"
          >
            <div className="micro-feedback-text">
              <strong>{result.feedback}</strong>
              {!result.correct && result.tip && (
                <span className="micro-feedback-tip">{result.tip}</span>
              )}
              {!result.correct && step.type !== 'build_phrase' && result.phraseFr && (
                <span className="micro-feedback-context">
                  Ejemplo: <strong>«{result.phraseFr}»</strong>
                  {result.phraseEs ? ` — ${result.phraseEs}` : ''}
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-quiet"
              disabled={sensory.silentMode}
              onClick={() =>
                onSpeak(
                  !result.correct && step.type !== 'build_phrase' && result.phraseFr
                    ? result.phraseFr
                    : step.french
                )
              }
            >
              <SpeakerIcon size={15} />
              <span>Oír</span>
            </button>
          </div>
        )}
      </main>

      <footer className="micro-footer">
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
