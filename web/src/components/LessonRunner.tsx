import { useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import { useFeedbackSound } from '../hooks/useFeedbackSound';
import type { Achievement, Module, SensoryPrefs, SyntaxDiagnostic, TokenDiff } from '../types';
import { AccentBar } from './AccentBar';
import { StarIcon } from './Icons';
import { PhonemeStrip } from './PhonemeStrip';

interface LessonRunnerProps {
  module: Module;
  sensory: SensoryPrefs;
  onSpeak: (text: string) => void;
  onExit: () => void;
  onCompleted: (
    moduleId: string,
    score: number,
    total: number
  ) => Promise<{ addedCards: number; newlyUnlocked: Achievement[] }>;
  onGoToReview: () => void;
}

type Stage = 1 | 2 | 3 | 4;

const ROLE_LABELS: Record<string, string> = {
  subject: 'Sujeto',
  verb: 'Verbo',
  article: 'Artículo',
  negation: 'Negación',
  connector: 'Conector',
  pragmatic: 'Cortesía',
  object: 'Complemento',
};

function renderDiffChip(d: TokenDiff) {
  if (d.status === 'ok') {
    return (
      <span key={d.position} className="diff-chip diff-chip--ok">
        {d.expected}
      </span>
    );
  }
  if (d.status === 'accent') {
    return (
      <span key={d.position} className="diff-chip diff-chip--accent">
        <span>{d.actual}</span>
        <span>→</span>
        <span>{d.expected}</span>
      </span>
    );
  }
  if (d.status === 'missing') {
    return (
      <span key={d.position} className="diff-chip diff-chip--missing">
        Falta: {d.expected}
      </span>
    );
  }
  if (d.status === 'extra') {
    return (
      <span key={d.position} className="diff-chip diff-chip--extra">
        Sobra: {d.actual}
      </span>
    );
  }
  return (
    <span key={d.position} className="diff-chip diff-chip--wrong">
      <span className="diff-strike">{d.actual}</span>
      <span>{d.expected}</span>
    </span>
  );
}

export function LessonRunner({
  module,
  sensory,
  onSpeak,
  onExit,
  onCompleted,
  onGoToReview,
}: LessonRunnerProps) {
  const [stage, setStage] = useState<Stage>(1);
  const [exIdx, setExIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState('');
  const [builderPicked, setBuilderPicked] = useState<number[]>([]);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [diagnostic, setDiagnostic] = useState<SyntaxDiagnostic | null>(null);
  const [checking, setChecking] = useState(false);
  const [passedMap, setPassedMap] = useState<Record<string, boolean>>({});
  const [addedCards, setAddedCards] = useState<number>(0);
  const [lessonAchievements, setLessonAchievements] = useState<Achievement[]>([]);
  const [saving, setSaving] = useState(false);
  const { unlockAudio, playSuccess } = useFeedbackSound(sensory.silentMode);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const currentEx = module.exercises[exIdx];

  const builtSentence = useMemo(() => {
    if (!currentEx?.blocks) return '';
    return builderPicked.map((i) => currentEx.blocks![i]).join(' ');
  }, [currentEx, builderPicked]);

  const resetExerciseState = () => {
    setSelectedChoice('');
    setBuilderPicked([]);
    setTypedAnswer('');
    setDiagnostic(null);
  };

  const handleInsertAccent = (ch: string) => {
    const el = inputRef.current;
    if (!el) {
      setTypedAnswer((prev) => prev + ch);
      return;
    }
    const start = el.selectionStart ?? typedAnswer.length;
    const end = el.selectionEnd ?? typedAnswer.length;
    const next = typedAnswer.slice(0, start) + ch + typedAnswer.slice(end);
    setTypedAnswer(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + ch.length, start + ch.length);
    });
  };

  const handleCheck = async () => {
    if (!currentEx) return;
    const answer =
      currentEx.type === 'choice'
        ? selectedChoice
        : currentEx.type === 'builder'
          ? builtSentence
          : typedAnswer;

    if (!answer.trim()) return;
    unlockAudio();

    if (currentEx.type === 'choice') {
      const norm = (s: string) =>
        s.normalize('NFC').replace(/[\u2018\u2019\u2032`]/g, "'").replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
      const normAns = norm(answer);
      const ok = currentEx.accepted.some((acc) => norm(acc) === normAns);
      const localDiag: SyntaxDiagnostic = {
        passed: ok,
        exact: ok,
        code: ok ? 'EXACT_MATCH' : 'RULE_MISMATCH',
        headline: ok ? '¡Regla aplicada correctamente!' : 'Revisa la regla de este paso',
        explanation: ok
          ? currentEx.explanationOk
          : `La opción correcta es «${currentEx.accepted[0]}». ${currentEx.explanationOk}`,
        ruleFix: ok ? undefined : currentEx.ruleRef,
        userInput: answer,
        matchedTarget: currentEx.accepted[0],
        diffs: [],
        targetPhonetics: { input: '', fullIpa: '', words: [], rulesUsed: [], traps: [] },
      };
      setDiagnostic(localDiag);
      if (ok) {
        playSuccess();
        setPassedMap((prev) => ({ ...prev, [currentEx.id]: true }));
      }
      return;
    }

    setChecking(true);
    try {
      const diag = await api.checkSyntax(answer, currentEx.accepted);
      setDiagnostic(diag);
      if (diag.passed) {
        playSuccess();
        setPassedMap((prev) => ({ ...prev, [currentEx.id]: true }));
      }
    } finally {
      setChecking(false);
    }
  };

  const handleNextExercise = async () => {
    if (exIdx + 1 < module.exercises.length) {
      setExIdx((i) => i + 1);
      resetExerciseState();
      return;
    }
    setSaving(true);
    try {
      const score = Object.values(passedMap).filter(Boolean).length;
      const result = await onCompleted(module.id, score, module.exercises.length);
      setAddedCards(result.addedCards);
      setLessonAchievements(result.newlyUnlocked);
      setStage(4);
    } finally {
      setSaving(false);
    }
  };

  const agendaSteps: { num: Stage; label: string }[] = [
    { num: 1, label: '1. La regla' },
    { num: 2, label: '2. Ejemplos' },
    { num: 3, label: `3. Práctica (${module.exercises.length})` },
    { num: 4, label: '4. Resumen' },
  ];

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-quiet" onClick={onExit}>
          Volver a Aprender
        </button>
        <span className="soft-pill">
          {module.code} · Nivel {module.level} · ~{module.estMinutes} min
        </span>
      </div>

      <div className="page-header">
        <h1>{module.title}</h1>
        <p>{module.subtitle}</p>
      </div>

      {/* Fixed Predictable Visual Agenda */}
      <nav className="agenda-bar" aria-label="Pasos de esta lección">
        {agendaSteps.map((s) => {
          const isActive = stage === s.num;
          const isDone = stage > s.num;
          return (
            <button
              key={s.num}
              type="button"
              className={`agenda-step ${isActive ? 'agenda-step--active' : ''} ${isDone ? 'agenda-step--done' : ''}`}
              onClick={() => {
                if (s.num <= 3) setStage(s.num);
              }}
            >
              {s.label}
            </button>
          );
        })}
      </nav>

      {/* STEP 1: EXPLICIT RULE */}
      {stage === 1 && (
        <div className="panel">
          <h2 className="section-heading">{module.ruleTitle}</h2>
          <div className="rule-callout">{module.ruleFormula}</div>
          <p style={{ maxWidth: '66ch', marginTop: 0 }}>{module.ruleSummary}</p>

          <div className="panel-well" style={{ marginBottom: 18 }}>
            <strong>Diferencia clave con el español:</strong>
            <p style={{ margin: '6px 0 0', color: 'var(--ink-secondary)' }}>{module.spanishContrast}</p>
          </div>

          <h3 className="section-heading" style={{ fontSize: '1rem' }}>Resumen rápido de la regla</h3>
          <div className="spec-table-wrap">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>Caso</th>
                  <th>En francés</th>
                  <th>Ejemplo</th>
                  <th>Clave</th>
                </tr>
              </thead>
              <tbody>
                {module.ruleTable.map((row, idx) => (
                  <tr key={idx}>
                    <td><strong>{row.input}</strong></td>
                    <td><span className="soft-pill soft-pill--accent">{row.output}</span></td>
                    <td>{row.example}</td>
                    <td style={{ color: 'var(--ink-secondary)' }}>{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={() => setStage(2)}>
              Ver ejemplos
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: ANNOTATED EXAMPLES */}
      {stage === 2 && (
        <div>
          {module.examples.map((ex) => (
            <div key={ex.id} className="panel">
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{ex.french}</h2>
                <span className="soft-pill">{ex.ruleCalled}</span>
              </div>
              <p style={{ margin: '0 0 4px', color: 'var(--ink-primary)' }}>
                <strong>Español:</strong> {ex.spanish}
              </p>
              {sensory.showLiteralEs && (
                <p style={{ margin: '0 0 10px', fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                  Traducción literal: «{ex.literalEs}»
                </p>
              )}

              <div className="role-strip" aria-label="Partes de la frase">
                {ex.segments.map((seg, idx) => (
                  <div key={idx} className={`role-chip role-chip--${seg.role}`}>
                    <span className="role-chip-text">{seg.text}</span>
                    <span className="role-chip-gloss">
                      {ROLE_LABELS[seg.role] || seg.role}: {seg.gloss}
                    </span>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 12 }}>
                <PhonemeStrip
                  analysis={ex.phonetics}
                  showIpa={sensory.showIpa}
                  onSpeak={onSpeak}
                  silentMode={sensory.silentMode}
                />
              </div>
            </div>
          ))}

          <div style={{ marginTop: 20, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => setStage(1)}>
              Revisar la regla
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setExIdx(0);
                resetExerciseState();
                setStage(3);
              }}
            >
              Empezar práctica
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: GUIDED PRACTICE */}
      {stage === 3 && currentEx && (
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="soft-pill">
                Ejercicio {exIdx + 1} de {module.exercises.length}
              </span>
              <div className="lesson-dots" aria-hidden="true">
                {module.exercises.map((ex, i) => (
                  <span
                    key={ex.id}
                    className={`lesson-dot ${
                      i === exIdx
                        ? 'lesson-dot--current'
                        : passedMap[ex.id]
                          ? 'lesson-dot--done'
                          : ''
                    }`}
                  />
                ))}
              </div>
            </div>
            <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              Sin prisas ni penalizaciones
            </span>
          </div>

          <h2 className="section-heading" style={{ fontSize: '1.15rem' }}>{currentEx.prompt}</h2>
          {currentEx.contextHint && (
            <p style={{ margin: '0 0 12px', color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
              Pista: {currentEx.contextHint}
            </p>
          )}
          <div className="panel-well" style={{ marginBottom: 16, fontSize: '0.88rem' }}>
            <strong>Regla clave:</strong> {currentEx.ruleRef}
          </div>

          {/* Choice drill */}
          {currentEx.type === 'choice' && currentEx.options && (
            <div className="choice-list">
              {currentEx.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`choice-btn ${selectedChoice === opt ? 'choice-btn--selected' : ''}`}
                  onClick={() => {
                    setSelectedChoice(opt);
                    setDiagnostic(null);
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          {/* Sentence builder drill */}
          {currentEx.type === 'builder' && currentEx.blocks && (
            <div>
              <div className="builder-tray" aria-label="Frase construida">
                {builderPicked.length === 0 ? (
                  <span style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
                    Pulsa las palabras de abajo en el orden correcto
                  </span>
                ) : (
                  builderPicked.map((blockIdx, pos) => (
                    <button
                      key={`${blockIdx}-${pos}`}
                      type="button"
                      className="block-tile"
                      onClick={() => {
                        setBuilderPicked((prev) => prev.filter((_, i) => i !== pos));
                        setDiagnostic(null);
                      }}
                      title="Quitar palabra"
                    >
                      {currentEx.blocks![blockIdx]}
                    </button>
                  ))
                )}
              </div>
              <div className="builder-bank">
                {currentEx.blocks.map((blk, idx) => {
                  const used = builderPicked.includes(idx);
                  return (
                    <button
                      key={`${blk}-${idx}`}
                      type="button"
                      className="block-tile"
                      disabled={used}
                      onClick={() => {
                        setBuilderPicked((prev) => [...prev, idx]);
                        setDiagnostic(null);
                      }}
                    >
                      {blk}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Typed answer drill */}
          {currentEx.type === 'write' && (
            <div>
              <input
                ref={inputRef}
                type="text"
                className="text-input"
                value={typedAnswer}
                onChange={(e) => {
                  setTypedAnswer(e.target.value);
                  setDiagnostic(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !diagnostic?.passed) {
                    void handleCheck();
                  }
                }}
                placeholder="Escribe tu respuesta en francés..."
                autoComplete="off"
                spellCheck={false}
              />
              <AccentBar onInsert={handleInsertAccent} />
            </div>
          )}

          {/* Action buttons */}
          <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-quiet" onClick={() => setStage(1)}>
              Consultar la regla
            </button>
            <div style={{ display: 'flex', gap: 10 }}>
              {(!diagnostic || !diagnostic.passed) && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={checking}
                  onClick={() => void handleCheck()}
                >
                  {checking ? 'Comprobando...' : 'Comprobar respuesta'}
                </button>
              )}
              {diagnostic && (
                <button
                  type="button"
                  className={diagnostic.passed ? 'btn btn-primary' : 'btn'}
                  disabled={saving}
                  onClick={() => void handleNextExercise()}
                >
                  {exIdx + 1 < module.exercises.length
                    ? 'Siguiente ejercicio'
                    : saving
                      ? 'Guardando...'
                      : 'Finalizar módulo'}
                </button>
              )}
            </div>
          </div>

          {/* Human-friendly Feedback */}
          {diagnostic && (
            <div
              className={`diag-box ${
                diagnostic.passed
                  ? diagnostic.exact
                    ? 'diag-box--ok'
                    : 'diag-box--warn'
                  : 'diag-box--err'
              }`}
              role="status"
              aria-live="polite"
            >
              <div style={{ marginBottom: 6 }}>
                <strong>{diagnostic.headline}</strong>
              </div>
              <p style={{ margin: '0 0 6px' }}>{diagnostic.explanation}</p>
              {diagnostic.ruleFix && (
                <p style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>
                  <strong>Consejo:</strong> {diagnostic.ruleFix}
                </p>
              )}
              {diagnostic.diffs && diagnostic.diffs.length > 0 && !diagnostic.exact && (
                <div className="diff-strip" aria-label="Comparación palabra por palabra">
                  {diagnostic.diffs.map((d) => renderDiffChip(d))}
                </div>
              )}
              {diagnostic.targetPhonetics?.words?.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <PhonemeStrip
                    analysis={diagnostic.targetPhonetics}
                    showIpa={sensory.showIpa}
                    onSpeak={onSpeak}
                    silentMode={sensory.silentMode}
                    compact
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* STEP 4: SUMMARY */}
      {stage === 4 && (
        <div className="panel">
          <h2 className="section-heading">Módulo {module.code} completado</h2>
          <p>
            Has acertado <strong className="tabular-nums">{Object.values(passedMap).filter(Boolean).length}</strong> de{' '}
            <strong className="tabular-nums">{module.exercises.length}</strong> ejercicios en «{module.title}».
          </p>

          {lessonAchievements.length > 0 && (
            <div className="lesson-ach-banner" role="status" aria-live="polite">
              <div className="lesson-ach-banner-title">
                <StarIcon size={17} filled />
                <span>
                  {lessonAchievements.length === 1
                    ? 'Nuevo logro conseguido'
                    : `${lessonAchievements.length} nuevos logros conseguidos`}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {lessonAchievements.map((ach) => (
                  <div key={ach.id} style={{ fontSize: '0.92rem' }}>
                    <strong>{ach.title}:</strong> {ach.description}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="panel-well" style={{ marginBottom: 18 }}>
            {addedCards > 0 ? (
              <span>
                Se han añadido <strong className="tabular-nums">{addedCards} frases nuevas</strong> de este módulo a tu
                sección de Repaso para recordarlas a largo plazo.
              </span>
            ) : (
              <span>
                Las frases de este módulo ya estaban en tu sección de Repaso y tu progreso ha quedado guardado.
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={onGoToReview}>
              Ir a Repaso
            </button>
            <button type="button" className="btn" onClick={onExit}>
              Volver a Aprender
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
