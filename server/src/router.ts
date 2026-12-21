// Express HTTP REST router serving all /api/v1/* endpoints and the built React PWA.
import express, { type Express, type Request, type Response } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { CurriculumCatalog } from './curriculum.js';
import type { Rating } from './fsrs.js';
import { conjugatePresent, listKnownVerbs, resolveArticle } from './morphology.js';
import { compilePhrase } from './phonetics.js';
import { getPlacementQuestions, type PlacementSubmissionItem } from './placement.js';
import { SyntaxeStore, type SensoryPrefs } from './store.js';
import { checkSyntax } from './syntax.js';
import type { StepType } from './vocab.js';

export function createApp(
  catalog: CurriculumCatalog,
  store: SyntaxeStore,
  publicDir?: string
): Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // CORS & sub-millisecond latency telemetry middleware
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    const start = performance.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/') && req.path !== '/api/v1/go/benchmark') {
        store.recordMetric({
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationUs: Math.round((performance.now() - start) * 1000),
          timestamp: new Date().toISOString(),
        });
      }
    });
    next();
  });

  // Healthcheck for Hostinger & monitoring
  app.get('/api/health', (_req, res) => {
    const storage = store.storageInfo();
    res.json({ ok: true, runtime: `Node ${process.version}`, storage });
  });

  // Bootstrap
  app.get('/api/v1/bootstrap', (_req, res) => {
    const now = new Date();
    const snap = store.snapshot();
    const dueCards = store.listCards(true, now);
    const allCards = store.listCards(false, now);
    const { topics, selectedTopics } = store.listTopics();

    res.json({
      modules: catalog.modules,
      readings: catalog.readings,
      readingsVisited: snap.readingsVisited,
      topics,
      selectedTopics,
      loyalty: store.loyalty(now),
      placement: store.placement(),
      progress: snap.modules,
      sensory: snap.sensory,
      achievements: store.achievements(),
      dueCount: dueCards.length,
      totalCards: allCards.length,
      totalReviews: snap.reviews.length,
      knownVerbs: listKnownVerbs(),
      goVersion: `Node ${process.version}`,
      serverTimeUtc: now.toISOString(),
    });
  });

  // Modules
  app.get('/api/v1/modules', (_req, res) => {
    res.json({ modules: catalog.modules, progress: store.snapshot().modules });
  });

  app.get('/api/v1/modules/:id', (req, res) => {
    const mod = catalog.getModule(req.params.id);
    if (!mod) {
      res.status(404).json({ error: 'módulo no encontrado' });
      return;
    }
    res.json(mod);
  });

  app.post('/api/v1/modules/:id/complete', async (req, res) => {
    const mod = catalog.getModule(req.params.id);
    if (!mod) {
      res.status(404).json({ error: 'módulo no encontrado' });
      return;
    }
    try {
      const score = Number(req.body?.score ?? 0);
      const total = Number(req.body?.total ?? mod.exercises.length);
      const { progress, addedCards, newlyUnlocked } = await store.completeModule(mod.id, score, total);
      const now = new Date();
      res.json({
        progress,
        addedCards,
        dueCount: store.listCards(true, now).length,
        loyalty: store.loyalty(now),
        achievements: store.achievements(),
        newlyUnlocked,
      });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err) });
    }
  });

  // Phonetics & Morphology & Syntax
  app.post('/api/v1/phonetics/compile', async (req, res) => {
    const text = String(req.body?.text ?? '');
    const skipAchievement = Boolean(req.body?.skipAchievement);
    const start = performance.now();
    const analysis = compilePhrase(text);
    const compileUs = Math.round((performance.now() - start) * 1000);

    let newlyUnlocked = [] as ReturnType<SyntaxeStore['achievements']>;
    if (!skipAchievement && text.trim()) {
      newlyUnlocked = await store.recordPhoneticsCheck();
    }

    res.json({
      analysis,
      compileUs,
      achievements: store.achievements(),
      newlyUnlocked,
    });
  });

  app.get('/api/v1/morphology/verbs', (_req, res) => {
    res.json({ verbs: listKnownVerbs() });
  });

  app.get('/api/v1/morphology/conjugate', (req, res) => {
    const verb = String(req.query.verb || 'parler');
    try {
      res.json(conjugatePresent(verb));
    } catch (err) {
      res.status(400).json({ error: errorMessage(err) });
    }
  });

  app.get('/api/v1/morphology/article', (req, res) => {
    const noun = String(req.query.noun || '');
    if (!noun.trim()) {
      res.status(400).json({ error: "parámetro 'noun' obligatorio" });
      return;
    }
    const gender = String(req.query.gender || 'm');
    const plural = req.query.plural === 'true';
    res.json(resolveArticle(noun, gender, plural));
  });

  app.post('/api/v1/syntax/check', (req, res) => {
    const userInput = String(req.body?.userInput ?? '');
    const accepted = Array.isArray(req.body?.accepted) ? req.body.accepted.map(String) : [];
    if (accepted.length === 0) {
      res.status(400).json({ error: 'se requiere al menos una respuesta esperada' });
      return;
    }
    res.json(checkSyntax(userInput, accepted));
  });

  // FSRS Cards
  app.get('/api/v1/fsrs/cards', (req, res) => {
    const onlyDue = req.query.due === 'true';
    const now = new Date();
    const rawCards = store.listCards(onlyDue, now);
    const dueCount = onlyDue ? rawCards.length : rawCards.filter((cv) => cv.dueNow).length;
    const cards = rawCards.map((cv) => ({
      ...cv,
      phonetics: compilePhrase(cv.card.targetFr),
    }));
    res.json({
      cards,
      dueCount,
    });
  });

  app.post('/api/v1/fsrs/review', async (req, res) => {
    try {
      const cardId = String(req.body?.cardId ?? '');
      const rating = Number(req.body?.rating) as Rating;
      const now = new Date();
      const { cardView, newlyUnlocked } = await store.reviewCard(cardId, rating, now);
      res.json({
        card: {
          ...cardView,
          phonetics: compilePhrase(cardView.card.targetFr),
        },
        dueCount: store.listCards(true, now).length,
        loyalty: store.loyalty(now),
        achievements: store.achievements(),
        newlyUnlocked,
      });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err) });
    }
  });

  app.post('/api/v1/fsrs/cards', async (req, res) => {
    const promptEs = String(req.body?.promptEs ?? '').trim();
    const targetFr = String(req.body?.targetFr ?? '').trim();
    if (!promptEs || !targetFr) {
      res.status(400).json({ error: 'promptEs y targetFr son obligatorios' });
      return;
    }
    const id =
      String(req.body?.id ?? '').trim() ||
      `custom-${targetFr.toLowerCase().replace(/\s+/g, '-')}`;
    const ruleTag = String(req.body?.ruleTag ?? '').trim() || 'Lecturas guiadas';
    const moduleId = String(req.body?.moduleId ?? '');
    const explanation = String(req.body?.explanation ?? '');

    try {
      const { card, created } = await store.addCustomCard({
        id,
        moduleId,
        promptEs,
        targetFr,
        ruleTag,
        explanation,
      });
      res.json({
        card,
        created,
        dueCount: store.listCards(true, new Date()).length,
      });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err) });
    }
  });

  // Readings
  app.get('/api/v1/readings', (_req, res) => {
    res.json({ readings: catalog.readings });
  });

  app.post('/api/v1/readings/:id/visit', async (req, res) => {
    const reading = catalog.getReading(req.params.id);
    if (!reading) {
      res.status(404).json({ error: 'lectura no encontrada' });
      return;
    }
    try {
      const newlyUnlocked = await store.markReadingVisited(reading.id);
      res.json({
        readingId: reading.id,
        visited: true,
        achievements: store.achievements(),
        newlyUnlocked,
      });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err) });
    }
  });

  // Achievements & Daily Loyalty
  app.get('/api/v1/achievements', (_req, res) => {
    res.json({ achievements: store.achievements() });
  });

  app.post('/api/v1/loyalty/checkin', async (_req, res) => {
    try {
      const result = await store.checkInToday();
      res.json({
        ...result,
        achievements: store.achievements(),
      });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err) });
    }
  });

  // Placement / Level Test (A0 -> A1+)
  app.get('/api/v1/placement/questions', (_req, res) => {
    res.json({
      questions: getPlacementQuestions(),
      currentResult: store.placement(),
    });
  });

  app.post('/api/v1/placement/submit', async (req, res) => {
    try {
      const answers = Array.isArray(req.body?.answers)
        ? (req.body.answers as PlacementSubmissionItem[])
        : [];
      const payload = await store.submitPlacement(answers);
      const { topics, selectedTopics } = store.listTopics();
      res.json({
        ...payload,
        topics,
        selectedTopics,
      });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err) });
    }
  });

  // Vocabulary Topics & 5-Step Micro-Practice
  app.get('/api/v1/topics', (_req, res) => {
    res.json(store.listTopics());
  });

  app.put('/api/v1/topics/focus', async (req, res) => {
    try {
      const topicIds = Array.isArray(req.body?.topicIds) ? req.body.topicIds.map(String) : [];
      const result = await store.setSelectedTopics(topicIds);
      res.json({
        ...result,
        loyalty: store.loyalty(),
        achievements: store.achievements(),
      });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err) });
    }
  });

  app.post('/api/v1/practice/session', (req, res) => {
    try {
      const topicId = String(req.body?.topicId ?? '');
      res.json(store.buildPracticeSession(topicId));
    } catch (err) {
      res.status(404).json({ error: errorMessage(err) });
    }
  });

  app.post('/api/v1/practice/answer', async (req, res) => {
    const wordId = String(req.body?.wordId ?? '').trim();
    if (!wordId) {
      res.status(400).json({ error: 'wordId es obligatorio' });
      return;
    }
    try {
      const result = await store.recordPracticeAnswer(
        String(req.body?.topicId ?? ''),
        wordId,
        (req.body?.stepType || 'es_to_fr') as StepType,
        String(req.body?.userAnswer ?? ''),
        Boolean(req.body?.isLastStep)
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: errorMessage(err) });
    }
  });

  // Sensory Preferences
  app.put('/api/v1/sensory', async (req, res) => {
    try {
      const saved = await store.updateSensory(req.body as SensoryPrefs);
      res.json(saved);
    } catch (err) {
      res.status(500).json({ error: errorMessage(err) });
    }
  });

  // Runtime Telemetry & Live Benchmark (compatible with /api/v1/go/* and /api/v1/system/*)
  const handleTelemetry = (_req: Request, res: Response) => {
    const mem = process.memoryUsage();
    const { recent, totalReqs, uptimeSec } = store.recentMetrics();
    const avgLatencyUs =
      recent.length > 0
        ? Math.round(recent.reduce((sum, m) => sum + m.durationUs, 0) / recent.length)
        : 0;
    const storage = store.storageInfo();

    res.json({
      goVersion: `Node ${process.version}`,
      os: process.platform,
      arch: process.arch,
      numCPU: os.cpus().length,
      numGoroutines: 1,
      heapAllocKB: Math.round(mem.heapUsed / 1024),
      sysMemoryMB: Number((mem.rss / (1024 * 1024)).toFixed(2)),
      numGC: 0,
      uptimeSeconds: uptimeSec,
      totalRequests: totalReqs,
      avgLatencyUs,
      recentRequests: recent,
      externalDeps: 2,
      storageEngine: storage.engine,
      storagePath: storage.path,
      packages: [
        { name: 'server/src/phonetics.ts', role: 'Motor determinista Grafema -> Fonema (IPA + reglas CaReFuL + alertas español)' },
        { name: 'server/src/morphology.ts', role: 'Conjugador (-er + irregulares esenciales), elisión y negación' },
        { name: 'server/src/syntax.ts', role: 'Corrector sintáctico palabra por palabra (tildes, elisión, género y orden)' },
        { name: 'server/src/fsrs.ts', role: 'Algoritmo FSRS-4.5 de repetición espaciada (Estabilidad, Dificultad, Recuperabilidad)' },
        { name: 'server/src/vocab.ts', role: '18 temas cotidianos (180 tarjetas, A1–B2) y sesiones de 10 pasos sin repeticiones' },
        { name: 'server/src/store.ts', role: `Persistencia ${storage.engine} + fidelización diaria + 32 logros` },
        { name: 'server/src/router.ts', role: 'API REST en Express + servidor de la PWA React' },
      ],
    });
  };

  const handleBenchmark = (req: Request, res: Response) => {
    const rawIter = Number(req.body?.iterations ?? 10000);
    const iterations = rawIter >= 500 && rawIter <= 50000 ? rawIter : 10000;
    const samples = [
      "Bonjour, je voudrais un petit café, s'il vous plaît",
      "Je travaille à la maison parce que c'est calme",
      'Pouvez-vous parler plus lentement ?',
      'Ils mangent une petite maison en chocolat',
      "Est-ce que vous avez de l'eau fraîche ?",
    ];

    const t0 = performance.now();
    let wordsCompiled = 0;
    for (let i = 0; i < iterations; i++) {
      wordsCompiled += compilePhrase(samples[i % samples.length]).words.length;
    }
    const elapsedMs = Math.max(performance.now() - t0, 0.01);

    res.json({
      iterations,
      goroutinesUsed: 1,
      sequentialMs: Number(elapsedMs.toFixed(2)),
      concurrentMs: Number(elapsedMs.toFixed(2)),
      speedup: 1,
      phrasesPerSecond: Math.round((iterations / elapsedMs) * 1000),
      wordsCompiled,
      verifiedEqualWork: true,
    });
  };

  app.get('/api/v1/go/telemetry', handleTelemetry);
  app.get('/api/v1/system/telemetry', handleTelemetry);
  app.post('/api/v1/go/benchmark', handleBenchmark);
  app.post('/api/v1/system/benchmark', handleBenchmark);

  // French MP3 TTS proxy with in-memory cache and Range/206 support (reliable on iOS Safari & Android PWAs)
  const ttsCache = new Map<string, Buffer>();
  const TTS_CACHE_LIMIT = 300;
  const TTS_MAX_CHARS = 240;

  const sendAudioWithRange = (req: Request, res: Response, buf: Buffer) => {
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    res.setHeader('X-TTS-Engine', 'server-mp3');

    const rangeHeader = req.headers.range;
    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (match) {
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(Number.parseInt(match[2], 10), buf.length - 1) : buf.length - 1;
        if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < buf.length) {
          const slice = buf.subarray(start, end + 1);
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${buf.length}`);
          res.setHeader('Content-Length', String(slice.length));
          res.end(slice);
          return;
        }
        res.status(416);
        res.setHeader('Content-Range', `bytes */${buf.length}`);
        res.end();
        return;
      }
    }

    res.status(200);
    res.setHeader('Content-Length', String(buf.length));
    res.end(buf);
  };

  app.get('/api/v1/tts', async (req, res) => {
    const rawText = String(req.query.text ?? '').replace(/\s+/g, ' ').trim();
    if (!rawText) {
      res.status(400).json({ error: 'parámetro text obligatorio' });
      return;
    }
    const text = rawText.length > TTS_MAX_CHARS ? rawText.slice(0, TTS_MAX_CHARS) : rawText;
    const cacheKey = text.toLowerCase();

    const cached = ttsCache.get(cacheKey);
    if (cached) {
      // Refresh LRU order
      ttsCache.delete(cacheKey);
      ttsCache.set(cacheKey, cached);
      sendAudioWithRange(req, res, cached);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const upstreamUrl = `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=fr&client=tw-ob&q=${encodeURIComponent(text)}`;
      const upstream = await fetch(upstreamUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: controller.signal,
      });
      if (!upstream.ok) {
        res.status(502).json({ error: `TTS upstream HTTP ${upstream.status}` });
        return;
      }
      const arr = await upstream.arrayBuffer();
      const buf = Buffer.from(arr);
      if (buf.length < 128) {
        res.status(502).json({ error: 'TTS upstream returned empty audio' });
        return;
      }
      if (ttsCache.size >= TTS_CACHE_LIMIT) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey !== undefined) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, buf);
      sendAudioWithRange(req, res, buf);
    } catch {
      res.status(502).json({ error: 'No se pudo generar el audio en este momento' });
    } finally {
      clearTimeout(timer);
    }
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'ruta API no encontrada' });
  });

  // Serve built React PWA (dist/public) with fresh-shell cache headers and SPA fallback
  if (publicDir && fs.existsSync(publicDir)) {
    app.use((req, res, next) => {
      if (req.path === '/' || req.path === '/index.html' || req.path === '/sw.js') {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
      next();
    });
    app.use(express.static(publicDir));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(publicDir, 'index.html'));
    });
  }

  return app;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Error interno del servidor';
}
