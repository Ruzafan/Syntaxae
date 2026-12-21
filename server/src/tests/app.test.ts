import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { CurriculumCatalog } from '../curriculum.js';
import { FSRSScheduler } from '../fsrs.js';
import { conjugatePresent, resolveArticle } from '../morphology.js';
import { compilePhrase, compileWord } from '../phonetics.js';
import { createApp } from '../router.js';
import { SyntaxeStore } from '../store.js';
import { checkSyntax } from '../syntax.js';
import { VocabCatalog } from '../vocab.js';

test('phonetics compiler handles deterministic French rules & liaison', () => {
  assert.equal(compileWord('bonjour').ipa, 'bɔ̃ʒuʁ');
  assert.equal(compileWord('beaucoup').ipa, 'boku');
  assert.equal(compileWord('petit').ipa, 'pəti');
  assert.equal(compileWord('petite').ipa, 'pətit');
  assert.equal(compileWord('parle').ipa, 'paʁl');
  assert.equal(compileWord('parles').ipa, 'paʁl');
  assert.equal(compileWord('parlent').ipa, 'paʁl');
  assert.equal(compileWord('lentement').ipa, 'lɑ̃təmɑ̃');
  assert.equal(compileWord("l'eau").ipa, 'lo');
  assert.ok(compilePhrase('les amis').fullIpa.includes('‿z'));
});

test('morphology conjugates regular -er with 4-of-6 boot & orthographic preservation', () => {
  const parler = conjugatePresent('parler');
  assert.equal(parler.isRegular, true);
  assert.equal(parler.rows[0].soundsIdentical, true);
  assert.equal(parler.rows[1].soundsIdentical, true);
  assert.equal(parler.rows[2].soundsIdentical, true);
  assert.equal(parler.rows[5].soundsIdentical, true);
  assert.equal(parler.rows[3].soundsIdentical, false);

  assert.equal(conjugatePresent('manger').rows[3].form, 'mangeons');
  assert.equal(conjugatePresent('commencer').rows[3].form, 'commençons');
  assert.equal(resolveArticle('hôtel', 'm', false).definite, "l'hôtel");
});

test('syntax checker classifies elision, negation, accents and word order', () => {
  assert.equal(checkSyntax("J'aime le café", ["J'aime le café"]).code, 'EXACT_MATCH');
  assert.equal(checkSyntax("J'aime le cafe", ["J'aime le café"]).code, 'ACCENT_WARNING');
  assert.equal(checkSyntax('je aime le café', ["J'aime le café"]).code, 'ELISION_MISSING');
  assert.equal(checkSyntax('Je suis pas prêt', ['Je ne suis pas prêt']).code, 'NEGATION_INCOMPLETE');
  assert.equal(checkSyntax('le table', ['la table']).code, 'GENDER_MISMATCH');
});

test('FSRS-4.5 calculates retrievability invariant and monotonic rating previews', () => {
  const sched = new FSRSScheduler();
  const t0 = new Date('2026-12-20T10:00:00Z');
  const base = {
    id: 'c1', moduleId: 'm0', promptEs: 'Hola', targetFr: 'bonjour', ruleTag: 'M0', explanation: '',
    state: 'new' as const, stability: 0, difficulty: 0, reps: 0, lapses: 0, lastReview: '', due: t0.toISOString(), scheduledDays: 0,
  };
  const previews = sched.previewRatings(base, t0);
  assert.equal(previews.length, 4);
  assert.ok(previews[0].nextDays < previews[1].nextDays);
  assert.ok(previews[1].nextDays <= previews[2].nextDays);
  assert.ok(previews[2].nextDays <= previews[3].nextDays);

  const c1 = sched.review(base, 3, t0);
  const atS = new Date(t0.getTime() + c1.stability * 24 * 60 * 60 * 1000);
  const r = sched.retrievability(c1, atS);
  assert.ok(Math.abs(r - 0.9) < 0.01);
});

test('vocab catalog covers A1-B2 with zero duplicates and valid phrase blocks', () => {
  const vcat = new VocabCatalog();
  assert.equal(vcat.topics.length, 24);
  assert.equal(vcat.topics.filter((t) => t.kind === 'vocab').length, 18);
  assert.equal(vcat.topics.filter((t) => t.kind === 'grammar').length, 6);

  const levelsSeen = new Set<string>();
  const globalIds = new Set<string>();
  for (const topic of vcat.topics) {
    levelsSeen.add(topic.level);
    assert.ok(topic.words.length >= 10, `${topic.id} should have at least 10 words`);

    const frSeen = new Set<string>();
    const esSeen = new Set<string>();
    for (const w of topic.words) {
      assert.equal(globalIds.has(w.id), false, `duplicate global word id: ${w.id}`);
      globalIds.add(w.id);

      const normFr = w.fr.trim().toLowerCase();
      const normEs = w.es.trim().toLowerCase();
      assert.equal(frSeen.has(normFr), false, `duplicate fr in ${topic.id}: ${w.fr}`);
      assert.equal(esSeen.has(normEs), false, `duplicate es in ${topic.id}: ${w.es}`);
      frSeen.add(normFr);
      esSeen.add(normEs);

      const joined = w.blocks.join(' ');
      const check = checkSyntax(joined, [w.phraseFr]);
      assert.equal(
        check.passed,
        true,
        `blocks mismatch for ${w.id}: "${joined}" vs "${w.phraseFr}" (${check.code})`
      );
    }

    const sess = vcat.buildSession(topic.id, [], 12345);
    assert.equal(sess.topicKind, topic.kind);
    assert.equal(sess.totalSteps, 10);
    assert.equal(sess.steps.length, 10);
    const uniqueWordIds = new Set(sess.steps.map((s) => s.wordId));
    assert.equal(uniqueWordIds.size, 10, `session for ${topic.id} must have 10 unique words`);
    for (const s of sess.steps) {
      if (s.options) {
        assert.equal(s.options.length, 4);
        assert.equal(new Set(s.options.map((o) => o.trim().toLowerCase())).size, 4);
        assert.ok(s.options.includes(s.expected));
      }
    }
  }

  assert.deepEqual([...levelsSeen].sort(), ['A1', 'A2', 'B1', 'B2']);
});

test('store persists loyalty check-in, 32 achievements, 24 topics and 10-step unique sessions', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'syntaxe-node-test-'));
  const filePath = path.join(tmpDir, 'state.json');
  try {
    const cat = new CurriculumCatalog();
    const vcat = new VocabCatalog();
    const st = await SyntaxeStore.create(cat, vcat, { jsonFallbackPath: filePath });

    assert.equal(st.achievements().length, 32);
    const listed = st.listTopics().topics;
    assert.equal(listed.length, 24);
    assert.equal(listed.filter((t) => t.kind === 'grammar').length, 6);

    const gramSess = st.buildPracticeSession('verbos_esenciales');
    assert.equal(gramSess.topicKind, 'grammar');
    assert.equal(gramSess.totalSteps, 10);
    assert.equal(gramSess.newWords?.length, 10);
    assert.ok(gramSess.newWords?.every((w) => w.tip.trim().length > 0));

    const check1 = await st.checkInToday();
    assert.equal(check1.checkedInNow, true);
    assert.equal(check1.pointsAwarded, 1);

    // Idempotent same day
    const check2 = await st.checkInToday();
    assert.equal(check2.checkedInNow, false);
    assert.equal(check2.pointsAwarded, 0);

    await st.setSelectedTopics(['francia', 'comida']);
    const sess1 = st.buildPracticeSession('francia');
    const sess2 = st.buildPracticeSession('francia');
    assert.equal(sess1.totalSteps, 10);
    assert.equal(sess1.newWords?.length, 10);
    assert.equal(new Set(sess1.steps.map((s) => s.wordId)).size, 10);
    assert.equal(new Set(sess2.steps.map((s) => s.wordId)).size, 10);
    assert.notDeepEqual(
      sess1.steps.map((s) => s.wordId),
      sess2.steps.map((s) => s.wordId),
      'consecutive sessions should vary ordering'
    );

    const buildStep = sess1.steps.find((s) => s.type === 'build_phrase')!;
    assert.ok(buildStep);

    const ans = await st.recordPracticeAnswer(
      sess1.topicId,
      buildStep.wordId,
      'build_phrase',
      buildStep.expected,
      true
    );
    assert.equal(ans.correct, true);
    assert.ok(ans.phraseFr.length > 0);
    assert.ok(ans.phraseEs.length > 0);
    assert.ok(ans.loyalty.totalPoints >= 5);

    const sessAfter = st.buildPracticeSession('francia');
    assert.equal(sessAfter.newWords?.length, 9);
    assert.equal(
      sessAfter.newWords?.some((w) => w.id === buildStep.wordId),
      false,
      'practiced word should no longer be marked as new'
    );

    // Repeating an already-completed module must not re-award +3 pts
    await st.completeModule('m0-phonetics', 4, 4);
    const ptsAfterFirst = st.loyalty().totalPoints;
    await st.completeModule('m0-phonetics', 4, 4);
    assert.equal(st.loyalty().totalPoints, ptsAfterFirst);

    await st.close();

    // Reload from disk and verify state survived
    const reloaded = await SyntaxeStore.create(cat, vcat, { jsonFallbackPath: filePath });
    assert.deepEqual(reloaded.listTopics().selectedTopics, ['francia', 'comida']);
    assert.equal(reloaded.loyalty().checkedInToday, true);
    assert.equal(reloaded.loyalty().totalPoints, ptsAfterFirst);
    assert.ok(reloaded.achievements().find((a) => a.id === 'first_micro_session')?.unlocked);
    assert.ok(reloaded.achievements().find((a) => a.id === 'first_phrase_built')?.unlocked);
    await reloaded.close();
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('Express REST API end-to-end health, bootstrap, A0-B2 placement & 10-step practice', async () => {
  const cat = new CurriculumCatalog();
  const vcat = new VocabCatalog();
  const st = await SyntaxeStore.create(cat, vcat, { jsonFallbackPath: ':memory:' });
  const app = createApp(cat, st);

  const server = app.listen(0);
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    const bootRes = await fetch(`${base}/api/v1/bootstrap`);
    assert.equal(bootRes.status, 200);
    const boot = (await bootRes.json()) as {
      modules: unknown[];
      readings: unknown[];
      topics: unknown[];
      achievements: unknown[];
    };
    assert.equal(boot.modules.length, 12);
    assert.equal(boot.readings.length, 7);
    assert.equal(boot.topics.length, 24);
    assert.equal((boot.topics as Array<{ kind?: string }>).filter((t) => t.kind === 'grammar').length, 6);
    assert.equal(boot.achievements.length, 32);

    const ciRes = await fetch(`${base}/api/v1/loyalty/checkin`, { method: 'POST' });
    assert.equal(ciRes.status, 200);
    const ci = (await ciRes.json()) as { checkedInNow: boolean; newlyUnlocked: unknown[] };
    assert.equal(ci.checkedInNow, true);
    assert.ok(Array.isArray(ci.newlyUnlocked));

    const qRes = await fetch(`${base}/api/v1/placement/questions`);
    assert.equal(qRes.status, 200);
    const qData = (await qRes.json()) as { questions: { id: string; tier: string; options: string[] }[] };
    assert.equal(qData.questions.length, 12);
    assert.deepEqual([...new Set(qData.questions.map((q) => q.tier))], ['A1', 'A2', 'B1', 'B2']);
    assert.ok(qData.questions.every((q) => q.id.startsWith('v2-pt-')));

    // Regression: legacy v1 8-question payload (from cached client tab) must still score 8/8 instead of 2/12
    const legacySubRes = await fetch(`${base}/api/v1/placement/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answers: [
          { questionId: 'pt-1', answer: 'Muchas gracias' },
          { questionId: 'pt-2', answer: "de l'eau" },
          { questionId: 'pt-3', answer: "l'hôtel" },
          { questionId: 'pt-4', answer: "J'ai faim" },
          { questionId: 'pt-5', answer: 'Je ne suis pas prêt' },
          { questionId: 'pt-6', answer: "Bonjour, je voudrais un croissant, s'il vous plaît" },
          { questionId: 'pt-7', answer: 'Je vais apprendre le français' },
          { questionId: 'pt-8', answer: 'Trabajo en casa porque es tranquilo' },
        ],
      }),
    });
    assert.equal(legacySubRes.status, 200);
    const legacyData = (await legacySubRes.json()) as { result: { score: number; total: number } };
    assert.equal(legacyData.result.score, 8);
    assert.equal(legacyData.result.total, 8);

    // Regression: v2 scoring accepts curly apostrophes and non-breaking spaces
    const subRes = await fetch(`${base}/api/v1/placement/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answers: [
          { questionId: 'v2-pt-1', answer: 'Muchas\u00a0gracias' },
          { questionId: 'v2-pt-2', answer: 'l’hôtel' },
          { questionId: 'v2-pt-3', answer: 'J’ai faim' },
          { questionId: 'v2-pt-4', answer: 'Je ne suis pas prêt' },
          { questionId: 'v2-pt-5', answer: 'Pasado (ayer fui a la estación)' },
          { questionId: 'v2-pt-6', answer: 'Bonjour, je voudrais un croissant, s’il vous plaît' },
          { questionId: 'v2-pt-7', answer: '' },
        ],
      }),
    });
    assert.equal(subRes.status, 200);
    const subData = (await subRes.json()) as {
      result: { level: string; score: number; levelBreakdown: unknown[]; review: unknown[] };
      pointsAwarded: number;
    };
    assert.equal(subData.result.level, 'A2');
    assert.equal(subData.result.score, 6);
    assert.equal(subData.result.levelBreakdown.length, 4);
    assert.equal(subData.result.review.length, 12);
    assert.equal(subData.pointsAwarded, 0); // already awarded on first completion above

    const sessRes = await fetch(`${base}/api/v1/practice/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topicId: 'casa' }),
    });
    assert.equal(sessRes.status, 200);
    const sess = (await sessRes.json()) as { totalSteps: number; steps: { wordId: string }[] };
    assert.equal(sess.totalSteps, 10);
    assert.equal(new Set(sess.steps.map((s) => s.wordId)).size, 10);

    const cardsRes = await fetch(`${base}/api/v1/fsrs/cards?due=true`);
    assert.equal(cardsRes.status, 200);
    const cardsData = (await cardsRes.json()) as { cards: { card: { id: string } }[] };
    assert.ok(cardsData.cards.length > 0);
    const revRes = await fetch(`${base}/api/v1/fsrs/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cardId: cardsData.cards[0].card.id, rating: 3 }),
    });
    assert.equal(revRes.status, 200);
    const revData = (await revRes.json()) as { card: { phonetics: { fullIpa: string } }; dueCount: number };
    assert.ok(revData.card.phonetics.fullIpa.length > 0);
    assert.equal(typeof revData.dueCount, 'number');

    const ttsBad = await fetch(`${base}/api/v1/tts`);
    assert.equal(ttsBad.status, 400);
  } finally {
    server.close();
    await st.close();
  }
});
