import { useMemo, useState } from 'react';
import type { Achievement, LoyaltyStatus } from '../types';
import { CircleIcon, StarIcon } from './Icons';

interface AchievementsViewProps {
  achievements: Achievement[];
  loyalty: LoyaltyStatus | null;
}

const ORDERED_CATEGORIES = [
  'Todos',
  'Constancia',
  'Vocabulario',
  'Práctica',
  'Memoria',
  'Exploración',
  'Ruta',
];

export function AchievementsView({ achievements, loyalty }: AchievementsViewProps) {
  const [category, setCategory] = useState<string>('Todos');

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const globalPct = Math.round((unlockedCount / Math.max(achievements.length, 1)) * 100);

  const categories = useMemo(() => {
    const present = new Set(achievements.map((a) => a.category));
    return ORDERED_CATEGORIES.filter((c) => c === 'Todos' || present.has(c));
  }, [achievements]);

  const filtered = useMemo(() => {
    const list =
      category === 'Todos'
        ? achievements
        : achievements.filter((a) => a.category === category);
    return [...list].sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  }, [achievements, category]);

  return (
    <div>
      <div className="page-header">
        <h1>Logros</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="soft-pill soft-pill--gold">
            <StarIcon size={14} filled />
            <span>
              {unlockedCount} / {achievements.length}
            </span>
          </span>
          {loyalty && (
            <span className="loyalty-points-pill">
              <span aria-hidden="true">✦</span>
              <span>
                {loyalty.totalPoints} pts · {loyalty.levelName}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="ach-global-bar" aria-hidden="true">
        <div className="progress-fill progress-fill--gold" style={{ width: `${globalPct}%` }} />
      </div>

      <div className="filter-pills" role="group" aria-label="Filtrar logros por categoría">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            className="chip-toggle"
            aria-pressed={category === cat}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="ach-grid">
        {filtered.map((ach) => {
          const pct = Math.round((ach.progressCurrent / Math.max(ach.progressTarget, 1)) * 100);
          return (
            <div
              key={ach.id}
              className={`ach-card ${ach.unlocked ? 'ach-card--unlocked' : ''}`}
            >
              <div className="ach-icon-badge">
                {ach.unlocked ? <StarIcon size={16} filled /> : <CircleIcon size={16} />}
              </div>
              <div className="ach-card-body">
                <div className="ach-card-top">
                  <span className="ach-card-title">{ach.title}</span>
                  <span className="ach-card-cat">{ach.category}</span>
                </div>
                <p className="ach-card-desc">{ach.description}</p>
                {ach.progressTarget > 1 && (
                  <div className="ach-mini-progress">
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${ach.unlocked ? 'progress-fill--gold' : ''}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span>
                      {ach.progressCurrent}/{ach.progressTarget}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
