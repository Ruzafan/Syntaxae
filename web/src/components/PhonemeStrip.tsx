import { useState } from 'react';
import type { PhonemeToken, PhraseAnalysis } from '../types';
import { SpeakerIcon } from './Icons';

interface PhonemeStripProps {
  analysis: PhraseAnalysis;
  showIpa: boolean;
  onSpeak?: (text: string) => void;
  silentMode?: boolean;
  compact?: boolean;
}

export function PhonemeStrip({
  analysis,
  showIpa,
  onSpeak,
  silentMode = false,
  compact = false,
}: PhonemeStripProps) {
  const [selected, setSelected] = useState<{ word: string; token: PhonemeToken } | null>(null);

  if (!analysis || !analysis.words || analysis.words.length === 0) {
    return null;
  }

  return (
    <div className="phoneme-strip">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        {showIpa && (
          <span className="ipa-pill" aria-label="Transcripción fonética IPA">
            {analysis.fullIpa}
          </span>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {!compact && (
            <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              Pulsa cualquier letra para ver cómo suena
            </span>
          )}
          {onSpeak && (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => onSpeak(analysis.input)}
              disabled={silentMode}
              title={silentMode ? 'Modo silencio activo en la barra superior' : 'Escuchar pronunciación francesa'}
            >
              <SpeakerIcon size={15} />
              <span>{silentMode ? 'En silencio' : 'Escuchar'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="phoneme-words-row">
        {analysis.words.map((word, wIdx) => (
          <div key={`${word.word}-${wIdx}`} className="phoneme-word-group">
            {word.tokens.map((tok, tIdx) => {
              const isSelected = selected?.word === word.word && selected?.token === tok;
              const catClass = tok.silent
                ? 'phoneme-tile--silent'
                : tok.category === 'nasal'
                  ? 'phoneme-tile--nasal'
                  : tok.category === 'digraph'
                    ? 'phoneme-tile--digraph'
                    : tok.category === 'interference'
                      ? 'phoneme-tile--interference'
                      : '';
              return (
                <button
                  key={`${wIdx}-${tIdx}-${tok.grapheme}`}
                  type="button"
                  className={`phoneme-tile ${catClass}`}
                  aria-expanded={isSelected}
                  onClick={() => setSelected(isSelected ? null : { word: word.word, token: tok })}
                  title={`${tok.grapheme}: ${tok.silent ? 'muda' : '/' + tok.ipa + '/'} (${tok.ruleTitle})`}
                >
                  <span className="phoneme-grapheme">{tok.grapheme}</span>
                  {showIpa && (
                    <span className="phoneme-ipa">{tok.silent ? 'muda' : tok.ipa}</span>
                  )}
                </button>
              );
            })}
            {word.liaisonIpa && (
              <span
                className="phoneme-liaison-bridge"
                title={`Enlace sonoro /${word.liaisonIpa}/ con «${word.liaisonWith}»`}
              >
                ‿{word.liaisonIpa}
              </span>
            )}
          </div>
        ))}
      </div>

      {!compact && (
        <div className="phoneme-legend">
          <span className="legend-item">
            <span className="legend-dot legend-dot--digraph" />
            Grupo de letras
          </span>
          <span className="legend-item">
            <span className="legend-dot legend-dot--nasal" />
            Vocal nasal
          </span>
          <span className="legend-item">
            <span className="legend-dot legend-dot--trap" />
            Atención desde el español
          </span>
          <span className="legend-item">
            <span className="legend-dot legend-dot--silent" />
            Letra muda
          </span>
        </div>
      )}

      {selected && (
        <div className="phoneme-inspector" role="region" aria-live="polite">
          <div className="phoneme-inspector-head">
            <strong>{selected.token.ruleTitle}</strong>
            <span className="soft-pill soft-pill--accent">
              «{selected.token.grapheme}» {selected.token.silent ? 'es muda' : `suena /${selected.token.ipa}/`}
            </span>
            {selected.token.approxSpanish && (
              <span style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                Como en español: {selected.token.approxSpanish}
              </span>
            )}
          </div>
          <p style={{ margin: 0 }}>{selected.token.explanation}</p>
          {selected.token.spanishTrap && (
            <div className="trap-callout">
              <strong>Atención desde el español:</strong> {selected.token.spanishTrap}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
