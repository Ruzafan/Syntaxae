import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from './api/client';
import { AchievementToast, type ToastNotice } from './components/AchievementToast';
import { AchievementsView } from './components/AchievementsView';
import { AprenderHome } from './components/AprenderHome';
import { CompilerView } from './components/CompilerView';
import { GoLabView } from './components/GoLabView';
import {
  BookIcon,
  CpuIcon,
  PathIcon,
  RefreshIcon,
  SoundIcon,
  TranslateIcon,
  TrophyIcon,
} from './components/Icons';
import { LevelTestRunner } from './components/LevelTestRunner';
import { MicroPracticeRunner } from './components/MicroPracticeRunner';
import { ReaderView } from './components/ReaderView';
import { ReviewView } from './components/ReviewView';
import { RouteView } from './components/RouteView';
import { useSpeech } from './hooks/useSpeech';
import type {
  Achievement,
  BootstrapResponse,
  LoyaltyStatus,
  PlacementQuestion,
  PlacementResult,
  PlacementSubmitResponse,
  PracticeAnswerResponse,
  PracticeSession,
  SensoryPrefs,
  TopicSummary,
} from './types';

type Tab = 'home' | 'review' | 'achievements' | 'guides' | 'pronunciation' | 'readings' | 'golab';

const DEFAULT_SENSORY: SensoryPrefs = {
  reducedMotion: false,
  silentMode: false,
  speechRate: 0.85,
  darkMode: false,
  showIpa: true,
  showLiteralEs: true,
};

const RATES = [0.65, 0.85, 1.0];

export function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [data, setData] = useState<BootstrapResponse | null>(null);
  const [sensory, setSensory] = useState<SensoryPrefs>(DEFAULT_SENSORY);
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyStatus | null>(null);
  const [placement, setPlacement] = useState<PlacementResult | null>(null);
  const [levelTestQuestions, setLevelTestQuestions] = useState<PlacementQuestion[] | null>(null);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<PracticeSession | null>(null);
  const [loadingSession, setLoadingSession] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const checkedInRef = useRef(false);

  const { speak, stop, voiceNotice, clearNotice } = useSpeech(sensory.silentMode, sensory.speechRate);

  const pushHistory = useCallback(() => {
    try {
      window.history.pushState({ syntaxe: true }, '');
    } catch {
      // Ignore restricted history environments
    }
  }, []);

  // Support Android/mobile Back button cleanly inside the PWA
  useEffect(() => {
    const onPopState = () => {
      if (levelTestQuestions) {
        setLevelTestQuestions(null);
        return;
      }
      if (activeSession) {
        setActiveSession(null);
        return;
      }
      if (activeModuleId) {
        setActiveModuleId(null);
        return;
      }
      if (tab !== 'home') {
        setTab('home');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [levelTestQuestions, activeSession, activeModuleId, tab]);

  const navigateTab = useCallback(
    (next: Tab) => {
      setActionError('');
      if (next !== tab || activeModuleId || activeSession || levelTestQuestions) {
        pushHistory();
      }
      setActiveSession(null);
      setLevelTestQuestions(null);
      setActiveModuleId(null);
      setTab(next);
    },
    [tab, activeModuleId, activeSession, levelTestQuestions, pushHistory]
  );

  const enqueueNotices = useCallback((notices: ToastNotice[]) => {
    if (!notices || notices.length === 0) return;
    setToasts((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const fresh = notices.filter((n) => !existingIds.has(n.id));
      return fresh.length > 0 ? [...prev, ...fresh] : prev;
    });
  }, []);

  const handleAchievementsUpdate = useCallback(
    (all: Achievement[], newly: Achievement[], nextLoyalty?: LoyaltyStatus) => {
      setAchievements(all);
      if (nextLoyalty) {
        setLoyalty(nextLoyalty);
      }
      if (newly && newly.length > 0) {
        enqueueNotices(
          newly.map((a) => ({
            id: `ach-${a.id}`,
            label: 'Logro conseguido · +1 pt',
            title: a.title,
            description: a.description,
          }))
        );
      }
    },
    [enqueueNotices]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const boot = await api.bootstrap();
      setData(boot);
      setSensory(boot.sensory);
      setTopics(boot.topics ?? []);
      setSelectedTopics(boot.selectedTopics ?? []);
      setLoyalty(boot.loyalty ?? null);
      setPlacement(boot.placement ?? null);
      setAchievements(boot.achievements ?? []);
      setDueCount(boot.dueCount);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo conectar con el servidor local');
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // Automatic idempotent daily check-in once when the app opens
  useEffect(() => {
    if (!data || checkedInRef.current) return;
    checkedInRef.current = true;
    void api
      .loyaltyCheckIn()
      .then((res) => {
        setLoyalty(res.loyalty);
        if (res.achievements) {
          setAchievements(res.achievements);
        }
        const notices: ToastNotice[] = [];
        if (res.checkedInNow) {
          notices.push({
            id: `checkin-${res.loyalty.totalDays}`,
            label: 'Fidelización diaria',
            title: '+1 punto · ¡Qué bien verte hoy!',
            description: `${res.loyalty.levelName} · ${res.loyalty.totalPoints} pts`,
          });
        }
        if (res.newlyUnlocked && res.newlyUnlocked.length > 0) {
          for (const a of res.newlyUnlocked) {
            notices.push({
              id: `ach-${a.id}`,
              label: 'Logro conseguido · +1 pt',
              title: a.title,
              description: a.description,
            });
          }
        }
        enqueueNotices(notices);
      })
      .catch(() => {});
  }, [data, enqueueNotices]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', sensory.darkMode ? 'dark' : 'light');
    document.documentElement.setAttribute(
      'data-reduced-motion',
      sensory.reducedMotion ? 'true' : 'false'
    );
  }, [sensory.darkMode, sensory.reducedMotion]);

  const updateSensoryPref = (patch: Partial<SensoryPrefs>) => {
    const next = { ...sensory, ...patch };
    if (next.silentMode) stop();
    setSensory(next);
    void api.updateSensory(next).catch(() => {});
  };

  const cycleSpeechRate = () => {
    const idx = RATES.findIndex((r) => Math.abs(r - sensory.speechRate) < 0.05);
    const nextRate = RATES[(idx + 1) % RATES.length];
    updateSensoryPref({ speechRate: nextRate });
  };

  const handleSelectTopic = async (topicId: string) => {
    if (loadingSession) return;
    const nextSelection = [topicId, ...selectedTopics.filter((id) => id !== topicId)];
    setSelectedTopics(nextSelection);
    void api
      .setTopicFocus(nextSelection)
      .then((res) => {
        setSelectedTopics(res.selectedTopics);
        setTopics(res.topics);
        if (res.achievements) {
          handleAchievementsUpdate(res.achievements, res.newlyUnlocked ?? [], res.loyalty);
        }
      })
      .catch(() => {
        // Keep optimistic selection on transient error
      });
    await handleStartPractice(topicId);
  };

  const handleStartPractice = async (topicId: string) => {
    setLoadingSession(true);
    setActionError('');
    try {
      const sess = await api.startPracticeSession(topicId);
      pushHistory();
      setActiveSession(sess);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? `No se pudo iniciar la práctica: ${err.message}`
          : 'Sin conexión. Intenta iniciar la práctica de nuevo.'
      );
    } finally {
      setLoadingSession(false);
    }
  };

  const handleStartLevelTest = async () => {
    setActionError('');
    try {
      const res = await api.getPlacementQuestions();
      pushHistory();
      setLevelTestQuestions(res.questions);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? `No se pudo abrir el examen de nivel: ${err.message}`
          : 'Sin conexión. Intenta abrir el examen de nuevo.'
      );
    }
  };

  const handleLevelTestCompleted = (res: PlacementSubmitResponse) => {
    setPlacement(res.result);
    setTopics(res.topics);
    setSelectedTopics(res.selectedTopics);
    handleAchievementsUpdate(res.achievements, res.newlyUnlocked ?? [], res.loyalty);
  };

  const handlePracticeStepRecorded = useCallback(
    (res: PracticeAnswerResponse) => {
      setDueCount(res.dueCount);
      if (res.topicProgress?.id) {
        setTopics((prev) =>
          prev.map((t) => (t.id === res.topicProgress.id ? res.topicProgress : t))
        );
      }
      if (res.achievements) {
        handleAchievementsUpdate(res.achievements, res.newlyUnlocked ?? [], res.loyalty);
      } else if (res.loyalty) {
        setLoyalty(res.loyalty);
      }
    },
    [handleAchievementsUpdate]
  );

  const handleCompleteModule = async (moduleId: string, score: number, total: number) => {
    const res = await api.completeModule(moduleId, score, total);
    setDueCount(res.dueCount);
    if (res.achievements) {
      handleAchievementsUpdate(res.achievements, res.newlyUnlocked ?? [], res.loyalty);
    }
    await loadBootstrap();
    return {
      addedCards: res.addedCards,
      newlyUnlocked: res.newlyUnlocked ?? [],
    };
  };

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const mainNavItems: {
    id: 'home' | 'review' | 'achievements';
    label: string;
    icon: ReactNode;
    badge?: string;
  }[] = [
    {
      id: 'home',
      label: 'Aprender',
      icon: <BookIcon size={19} />,
    },
    {
      id: 'review',
      label: 'Repasar',
      icon: <RefreshIcon size={19} />,
      badge: dueCount > 0 ? String(dueCount) : undefined,
    },
    {
      id: 'achievements',
      label: 'Logros',
      icon: <TrophyIcon size={19} />,
      badge: `${unlockedCount}/${achievements.length || 32}`,
    },
  ];

  const extraTools: { id: 'guides' | 'pronunciation' | 'readings' | 'golab'; label: string; icon: ReactNode }[] = [
    { id: 'guides', label: 'Guías A0–B2', icon: <PathIcon size={15} /> },
    { id: 'pronunciation', label: 'Pronunciación', icon: <SoundIcon size={15} /> },
    { id: 'readings', label: 'Lecturas', icon: <BookIcon size={15} /> },
    { id: 'golab', label: 'Motor Node.js', icon: <CpuIcon size={15} /> },
  ];

  const isPracticing = Boolean(activeSession) || Boolean(levelTestQuestions);

  return (
    <div className="app-shell">
      {/* Calm Desktop Navigation Rail */}
      <aside className="nav-rail" aria-label="Navegación principal">
        <div>
          <div className="brand-row">
            <div className="brand-left">
              <div className="brand-icon">
                <TranslateIcon size={20} />
              </div>
              <h2 className="brand-name">Syntaxe</h2>
            </div>
            <span className="brand-pill">Francés</span>
          </div>

          <nav className="nav-list">
            {mainNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="nav-btn"
                aria-current={!isPracticing && tab === item.id ? 'page' : undefined}
                onClick={() => navigateTab(item.id)}
              >
                <span className="nav-btn-lead">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
              </button>
            ))}
          </nav>
        </div>

        {/* Discreet Extra Tools Footer */}
        <div className="rail-tools" aria-label="Más herramientas">
          <span className="rail-tools-label">Más herramientas</span>
          {extraTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              className="nav-secondary-link"
              aria-current={!isPracticing && tab === tool.id ? 'page' : undefined}
              onClick={() => navigateTab(tool.id)}
            >
              {tool.icon}
              <span>{tool.label}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Column */}
      <div className="main-column">
        {/* Compact Header */}
        {!isPracticing && (
          <header className="comfort-bar">
            <div className="mobile-brand-inline">
              <div className="brand-icon" style={{ width: 32, height: 32 }}>
                <TranslateIcon size={18} />
              </div>
              <span className="brand-name" style={{ fontSize: '1.32rem' }}>
                Syntaxe
              </span>
            </div>

            <div className="comfort-controls" role="group" aria-label="Comodidad">
              <button
                type="button"
                className="chip-toggle"
                aria-pressed={sensory.silentMode}
                onClick={() => updateSensoryPref({ silentMode: !sensory.silentMode })}
              >
                {sensory.silentMode ? 'Silencio' : 'Audio'}
              </button>
              <button
                type="button"
                className="chip-toggle"
                aria-pressed={sensory.speechRate < 0.9}
                disabled={sensory.silentMode}
                onClick={cycleSpeechRate}
                title="Velocidad de voz"
              >
                {sensory.speechRate.toFixed(2)}x
              </button>
              <button
                type="button"
                className="chip-toggle"
                aria-pressed={sensory.showIpa}
                onClick={() => updateSensoryPref({ showIpa: !sensory.showIpa })}
              >
                IPA
              </button>
              <button
                type="button"
                className="chip-toggle"
                aria-pressed={sensory.reducedMotion}
                onClick={() => updateSensoryPref({ reducedMotion: !sensory.reducedMotion })}
              >
                {sensory.reducedMotion ? 'Quieto' : 'Suave'}
              </button>
              <button
                type="button"
                className="chip-toggle"
                aria-pressed={sensory.darkMode}
                onClick={() => updateSensoryPref({ darkMode: !sensory.darkMode })}
              >
                {sensory.darkMode ? 'Oscuro' : 'Claro'}
              </button>
            </div>
          </header>
        )}

        <main className={`stage ${isPracticing ? 'stage--focus' : ''}`}>
          {voiceNotice && !sensory.silentMode && (
            <div className="voice-notice-bar" role="status" aria-live="polite">
              <span>{voiceNotice}</span>
              <button type="button" className="voice-notice-close" onClick={clearNotice} aria-label="Cerrar aviso de audio">
                Entendido
              </button>
            </div>
          )}
          {actionError && (
            <div className="diag-box diag-box--err" role="alert" style={{ marginTop: 0, marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <span>{actionError}</span>
              <button type="button" className="voice-notice-close" onClick={() => setActionError('')}>
                Cerrar
              </button>
            </div>
          )}
          {error ? (
            <div className="panel">
              <h1 className="section-heading">Sin conexión local</h1>
              <p>{error}</p>
              <button type="button" className="btn btn-primary" onClick={() => void loadBootstrap()}>
                Reintentar
              </button>
            </div>
          ) : !data ? (
            <div className="panel">Cargando...</div>
          ) : levelTestQuestions ? (
            <LevelTestRunner
              questions={levelTestQuestions}
              sensory={sensory}
              onSpeak={speak}
              onClose={() => setLevelTestQuestions(null)}
              onCompleted={handleLevelTestCompleted}
              onStartRecommended={(tid) => {
                setLevelTestQuestions(null);
                void handleStartPractice(tid);
              }}
              onOpenModule={(moduleId) => {
                setLevelTestQuestions(null);
                setActiveSession(null);
                setActiveModuleId(moduleId);
                pushHistory();
                setTab('guides');
              }}
            />
          ) : activeSession ? (
            <MicroPracticeRunner
              key={activeSession.sessionId}
              session={activeSession}
              topicMeta={topics.find((t) => t.id === activeSession.topicId)}
              sensory={sensory}
              onSpeak={speak}
              onClose={() => {
                setActiveSession(null);
                void loadBootstrap();
              }}
              onRestart={(tid) => void handleStartPractice(tid)}
              onStepRecorded={handlePracticeStepRecorded}
            />
          ) : (
            <>
              {tab === 'home' && (
                <AprenderHome
                  topics={topics}
                  selectedTopics={selectedTopics}
                  loyalty={loyalty}
                  placement={placement}
                  achievements={achievements}
                  dueCount={dueCount}
                  loadingSession={loadingSession}
                  onSelectTopic={(id) => void handleSelectTopic(id)}
                  onStartPractice={(id) => void handleStartPractice(id)}
                  onStartLevelTest={() => void handleStartLevelTest()}
                  onOpenModule={(moduleId) => {
                    pushHistory();
                    setActiveModuleId(moduleId);
                    setTab('guides');
                  }}
                  onGoToReview={() => navigateTab('review')}
                  onGoToAchievements={() => navigateTab('achievements')}
                  onOpenExtra={(view) => navigateTab(view)}
                />
              )}

              {tab === 'review' && (
                <ReviewView
                  sensory={sensory}
                  onSpeak={speak}
                  onDueCountChange={setDueCount}
                  onAchievementsUpdate={handleAchievementsUpdate}
                  onGoToHome={() => navigateTab('home')}
                  onGoToReadings={() => navigateTab('readings')}
                />
              )}

              {tab === 'achievements' && (
                <AchievementsView achievements={achievements} loyalty={loyalty} />
              )}

              {tab === 'guides' && (
                <RouteView
                  modules={data.modules}
                  progress={data.progress}
                  activeModuleId={activeModuleId}
                  sensory={sensory}
                  onSelectModule={(id) => {
                    if (id) pushHistory();
                    setActiveModuleId(id);
                  }}
                  onSpeak={speak}
                  onCompleteModule={handleCompleteModule}
                  onGoToReview={() => navigateTab('review')}
                  onBackHome={() => navigateTab('home')}
                />
              )}

              {tab === 'pronunciation' && (
                <CompilerView
                  knownVerbs={data.knownVerbs}
                  sensory={sensory}
                  onSpeak={speak}
                  onAchievementsUpdate={handleAchievementsUpdate}
                  onBackHome={() => navigateTab('home')}
                />
              )}

              {tab === 'readings' && (
                <ReaderView
                  readings={data.readings}
                  readingsVisited={data.readingsVisited}
                  sensory={sensory}
                  onSpeak={speak}
                  onCardAdded={setDueCount}
                  onAchievementsUpdate={handleAchievementsUpdate}
                  onBackHome={() => navigateTab('home')}
                />
              )}

              {tab === 'golab' && <GoLabView onBack={() => navigateTab('home')} />}
            </>
          )}
        </main>
      </div>

      {/* 3-Tab Mobile Bottom Bar */}
      {!isPracticing && (
        <nav className="mobile-tabbar" aria-label="Navegación móvil">
          {mainNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="mobile-tab-btn"
              aria-current={tab === item.id ? 'page' : undefined}
              onClick={() => navigateTab(item.id)}
            >
              <span className="mobile-tab-icon-pill">{item.icon}</span>
              <span>{item.label}</span>
              {item.id === 'review' && dueCount > 0 && (
                <span className="mobile-tab-badge">{dueCount}</span>
              )}
            </button>
          ))}
        </nav>
      )}

      {/* Calm Achievement & Daily Loyalty Toast */}
      <AchievementToast items={toasts} onDismiss={dismissToast} />
    </div>
  );
}
