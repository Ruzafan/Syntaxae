interface AccentBarProps {
  onInsert: (char: string) => void;
}

const FRENCH_CHARS = ['é', 'è', 'ê', 'à', 'ç', 'ù', 'ô', 'î', 'œ', "'"];

export function AccentBar({ onInsert }: AccentBarProps) {
  return (
    <div className="accent-bar" role="group" aria-label="Caracteres franceses">
      {FRENCH_CHARS.map((ch) => (
        <button
          key={ch}
          type="button"
          className="accent-key"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(ch)}
          aria-label={`Insertar ${ch}`}
        >
          {ch}
        </button>
      ))}
    </div>
  );
}
