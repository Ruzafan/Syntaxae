import type { Achievement, Module, ModuleProgress, SensoryPrefs } from '../types';
import { CheckIcon } from './Icons';
import { LessonRunner } from './LessonRunner';

interface RouteViewProps {
  modules: Module[];
  progress: Record<string, ModuleProgress>;
  activeModuleId: string | null;
  sensory: SensoryPrefs;
  onSelectModule: (id: string | null) => void;
  onSpeak: (text: string) => void;
  onCompleteModule: (
    moduleId: string,
    score: number,
    total: number
  ) => Promise<{ addedCards: number; newlyUnlocked: Achievement[] }>;
  onGoToReview: () => void;
  onBackHome?: () => void;
}

export function RouteView({
  modules,
  progress,
  activeModuleId,
  sensory,
  onSelectModule,
  onSpeak,
  onCompleteModule,
  onGoToReview,
  onBackHome,
}: RouteViewProps) {
  const activeMod = modules.find((m) => m.id === activeModuleId);
  const completedCount = modules.filter((m) => progress[m.id]?.completed).length;
  const nextModule = modules.find((m) => !progress[m.id]?.completed) ?? null;

  if (activeMod) {
    return (
      <LessonRunner
        module={activeMod}
        sensory={sensory}
        onSpeak={onSpeak}
        onExit={() => onSelectModule(null)}
        onCompleted={onCompleteModule}
        onGoToReview={onGoToReview}
      />
    );
  }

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
        <h1>Guías paso a paso</h1>
        <span className="soft-pill soft-pill--accent">
          {completedCount} / {modules.length} módulos
        </span>
      </div>

      <div className="path-list">
        {modules.map((mod) => {
          const prog = progress[mod.id];
          const done = Boolean(prog?.completed);
          const isNext = nextModule?.id === mod.id;
          const stateClass = done
            ? 'path-item--done'
            : isNext
              ? 'path-item--next'
              : 'path-item--open';

          return (
            <div key={mod.id} className={`path-item ${stateClass}`}>
              <div className="path-rail" aria-hidden="true">
                <div className="path-node">{done ? <CheckIcon size={17} /> : mod.code}</div>
                <div className="path-line" />
              </div>

              <div className="path-card-wrap">
                <button
                  type="button"
                  className="path-card"
                  onClick={() => onSelectModule(mod.id)}
                >
                  <div>
                    <div className="path-card-title-row">
                      <span className="path-card-title">
                        {mod.code} · {mod.title}
                      </span>
                      {done && <span className="soft-pill soft-pill--ok">Completado</span>}
                    </div>
                    <div className="module-meta">
                      <span>Nivel {mod.level}</span>
                      <span>~{mod.estMinutes} min</span>
                    </div>
                  </div>

                  <span className={`btn ${isNext ? 'btn-primary' : 'btn-quiet'}`}>
                    {done ? 'Repasar' : 'Abrir'}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
