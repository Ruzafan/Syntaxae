import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import type {
  Achievement,
  ArticleResolution,
  PhraseAnalysis,
  SensoryPrefs,
  VerbAnalysis,
} from '../types';
import { AccentBar } from './AccentBar';
import { SpeakerIcon } from './Icons';
import { PhonemeStrip } from './PhonemeStrip';

interface CompilerViewProps {
  knownVerbs: string[];
  sensory: SensoryPrefs;
  onSpeak: (text: string) => void;
  onAchievementsUpdate: (all: Achievement[], newly: Achievement[]) => void;
  onBackHome?: () => void;
}

const PRESET_PHRASES = [
  'Bonjour, je voudrais un petit café',
  'Une petite maison silencieuse',
  'Les amis travaillent beaucoup',
  "Aujourd'hui, j'écoute de la musique",
  'Pouvez-vous parler plus lentement ?',
];

export function CompilerView({
  knownVerbs,
  sensory,
  onSpeak,
  onAchievementsUpdate,
  onBackHome,
}: CompilerViewProps) {
  const [tool, setTool] = useState<'phonetics' | 'conjugator' | 'articles'>('phonetics');

  // Pronunciation guide state
  const [phrase, setPhrase] = useState('Bonjour, je voudrais un petit café');
  const [analysis, setAnalysis] = useState<PhraseAnalysis | null>(null);
  const phraseRef = useRef<HTMLInputElement | null>(null);

  // Conjugator state
  const [verbInput, setVerbInput] = useState('parler');
  const [verbData, setVerbData] = useState<VerbAnalysis | null>(null);
  const [verbError, setVerbError] = useState('');

  // Article helper state
  const [noun, setNoun] = useState('hôtel');
  const [gender, setGender] = useState<'m' | 'f'>('m');
  const [plural, setPlural] = useState(false);
  const [articleData, setArticleData] = useState<ArticleResolution | null>(null);

  const runAnalyze = async (text: string, isInitialLoad = false) => {
    if (!text.trim()) return;
    const res = await api.compilePhonetics(text, { skipAchievement: isInitialLoad });
    setAnalysis(res.analysis);
    if (!isInitialLoad && res.achievements) {
      onAchievementsUpdate(res.achievements, res.newlyUnlocked ?? []);
    }
  };

  const runConjugate = async (v: string) => {
    setVerbError('');
    try {
      const res = await api.conjugate(v);
      setVerbData(res);
    } catch (err) {
      setVerbData(null);
      setVerbError(err instanceof Error ? err.message : 'No se pudo conjugar este verbo');
    }
  };

  const runArticle = async (n: string, g: 'm' | 'f', p: boolean) => {
    if (!n.trim()) return;
    const res = await api.resolveArticle(n, g, p);
    setArticleData(res);
  };

  useEffect(() => {
    void runAnalyze(phrase, true);
    void runConjugate(verbInput);
    void runArticle(noun, gender, plural);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const insertAccent = (ch: string) => {
    const el = phraseRef.current;
    if (!el) {
      setPhrase((p) => p + ch);
      return;
    }
    const start = el.selectionStart ?? phrase.length;
    const end = el.selectionEnd ?? phrase.length;
    const next = phrase.slice(0, start) + ch + phrase.slice(end);
    setPhrase(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + ch.length, start + ch.length);
    });
  };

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
        <h1>Pronunciación y reglas</h1>
        <p>
          Descubre cómo suena cualquier palabra o frase en francés, consulta verbos en presente y comprueba
          cuándo se usa «le», «la» o «l'».
        </p>
      </div>

      <div className="segment-tabs" role="tablist" aria-label="Herramientas de francés">
        <button
          type="button"
          role="tab"
          aria-selected={tool === 'phonetics'}
          className="segment-tab"
          onClick={() => setTool('phonetics')}
        >
          Guía de sonidos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tool === 'conjugator'}
          className="segment-tab"
          onClick={() => setTool('conjugator')}
        >
          Conjugador
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tool === 'articles'}
          className="segment-tab"
          onClick={() => setTool('articles')}
        >
          Artículos
        </button>
      </div>

      {/* TOOL 1: PRONUNCIATION GUIDE */}
      {tool === 'phonetics' && (
        <div className="panel">
          <h2 className="section-heading">Guía de sonidos</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              ref={phraseRef}
              type="text"
              className="text-input"
              style={{ flex: '1 1 260px' }}
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void runAnalyze(phrase);
              }}
              placeholder="Escribe cualquier palabra o frase en francés..."
              spellCheck={false}
            />
            <button type="button" className="btn btn-primary" onClick={() => void runAnalyze(phrase)}>
              Ver pronunciación
            </button>
          </div>
          <AccentBar onInsert={insertAccent} />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12, marginBottom: 18 }}>
            {PRESET_PHRASES.map((sample) => (
              <button
                key={sample}
                type="button"
                className="btn btn-quiet"
                onClick={() => {
                  setPhrase(sample);
                  void runAnalyze(sample);
                }}
              >
                {sample}
              </button>
            ))}
          </div>

          {analysis && (
            <div>
              <PhonemeStrip
                analysis={analysis}
                showIpa={true}
                onSpeak={onSpeak}
                silentMode={sensory.silentMode}
              />

              {analysis.traps.length > 0 && (
                <div className="trap-callout" style={{ marginTop: 16 }}>
                  <strong>Atención para hispanohablantes:</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>
                    {analysis.traps.map((t, idx) => (
                      <li key={idx}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TOOL 2: VERB CONJUGATOR */}
      {tool === 'conjugator' && (
        <div className="panel">
          <h2 className="section-heading">Conjugador de verbos en presente</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <input
              type="text"
              className="text-input"
              style={{ flex: '1 1 220px' }}
              value={verbInput}
              onChange={(e) => setVerbInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void runConjugate(verbInput);
              }}
              placeholder="Cualquier verbo en -er (ej. parler, manger, travailler) o esencial (être, avoir...)"
              spellCheck={false}
            />
            <button type="button" className="btn btn-primary" onClick={() => void runConjugate(verbInput)}>
              Conjugar
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
            {knownVerbs.map((v) => (
              <button
                key={v}
                type="button"
                className="btn btn-quiet"
                onClick={() => {
                  setVerbInput(v);
                  void runConjugate(v);
                }}
              >
                {v}
              </button>
            ))}
          </div>

          {verbError && <div className="diag-box diag-box--err">{verbError}</div>}

          {verbData && (
            <div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <h3 style={{ margin: 0, fontSize: '1.25rem' }}>
                  {verbData.infinitive} = {verbData.spanishMeaning}
                </h3>
                <span className="soft-pill soft-pill--accent">{verbData.group}</span>
              </div>
              <div className="rule-callout">{verbData.formula}</div>
              <div className="panel-well" style={{ marginBottom: 16 }}>
                <strong>Clave de pronunciación:</strong> {verbData.oralInsight}
              </div>

              <div className="spec-table-wrap">
                <table className="spec-table">
                  <thead>
                    <tr>
                      <th>Afirmativo</th>
                      <th>Pronunciación (IPA)</th>
                      <th>Negación (ne ... pas)</th>
                      <th>Pregunta (Est-ce que)</th>
                      <th>Audio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {verbData.rows.map((row) => (
                      <tr key={row.pronoun} className={row.soundsIdentical ? 'row-boot' : ''}>
                        <td>
                          <strong>{row.fullPhrase}</strong>
                          {row.soundsIdentical && (
                            <span className="soft-pill soft-pill--accent" style={{ marginLeft: 8 }}>
                              Mismo sonido
                            </span>
                          )}
                          {row.ruleNote && (
                            <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                              {row.ruleNote}
                            </div>
                          )}
                        </td>
                        <td className="phoneme-ipa">{row.ipa}</td>
                        <td>{row.negativePhrase}</td>
                        <td>{row.questionPhrase}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-quiet"
                            disabled={sensory.silentMode}
                            onClick={() => onSpeak(row.fullPhrase)}
                          >
                            <SpeakerIcon size={14} />
                            <span>Oír</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TOOL 3: ARTICLES & ELISION */}
      {tool === 'articles' && (
        <div className="panel">
          <h2 className="section-heading">Artículos y contracción (le / la / l' / les)</h2>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
            <input
              type="text"
              className="text-input"
              style={{ flex: '1 1 200px' }}
              value={noun}
              onChange={(e) => setNoun(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void runArticle(noun, gender, plural);
              }}
              placeholder="Sustantivo en francés (ej. ami, hôtel, table, livre)"
              spellCheck={false}
            />
            <button
              type="button"
              className="chip-toggle"
              aria-pressed={gender === 'm'}
              onClick={() => {
                setGender('m');
                void runArticle(noun, 'm', plural);
              }}
            >
              Masculino
            </button>
            <button
              type="button"
              className="chip-toggle"
              aria-pressed={gender === 'f'}
              onClick={() => {
                setGender('f');
                void runArticle(noun, 'f', plural);
              }}
            >
              Femenino
            </button>
            <button
              type="button"
              className="chip-toggle"
              aria-pressed={plural}
              onClick={() => {
                const next = !plural;
                setPlural(next);
                void runArticle(noun, gender, next);
              }}
            >
              Plural: {plural ? 'Sí' : 'No'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void runArticle(noun, gender, plural)}
            >
              Ver artículo
            </button>
          </div>

          {articleData && (
            <div className="panel-well">
              <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'baseline', marginBottom: 10 }}>
                <div>
                  <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>Definido:</span>
                  <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{articleData.definite}</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>Indefinido:</span>
                  <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{articleData.indefinite}</div>
                </div>
                <span className="ipa-pill">{articleData.ipa}</span>
                {articleData.elided && (
                  <span className="soft-pill soft-pill--accent">Contracción con apóstrofo</span>
                )}
              </div>
              <p style={{ margin: 0 }}>{articleData.explanation}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
