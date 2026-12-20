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

test('store persists loyalty check-in, 28 achievements, topics and micro-sessions across reload', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'syntaxe-node-test-'));
  const filePath = path.join(tmpDir, 'state.json');
  try {
    const cat = new CurriculumCatalog();
    const vcat = new VocabCatalog();
    const st = await SyntaxeStore.create(cat, vcat, { jsonFallbackPath: filePath });

    assert.equal(st.achievements().length, 29);
    assert.equal(st.listTopics().topics.length, 5);

    const check1 = await st.checkInToday();
    assert.equal(check1.checkedInNow, true);
    assert.equal(check1.pointsAwarded, 1);

    // Idempotent same day
    const check2 = await st.checkInToday();
    assert.equal(check2.checkedInNow, false);
    assert.equal(check2.pointsAwarded, 0);

    await st.setSelectedTopics(['francia', 'comida']);
    const sess = st.buildPracticeSession('francia');
    assert.equal(sess.totalSteps, 5);
    assert.equal(sess.steps[0].type, 'listen_pick');
    assert.equal(sess.steps[4].type, 'build_phrase');

    const ans = await st.recordPracticeAnswer(
      sess.topicId,
      sess.steps[4].wordId,
      'build_phrase',
      sess.steps[4].expected,
      true
    );
    assert.equal(ans.correct, true);
    assert.ok(ans.loyalty.totalPoints >= 5);

    await st.close();

    // Reload from disk and verify state survived
    const reloaded = await SyntaxeStore.create(cat, vcat, { jsonFallbackPath: filePath });
    assert.deepEqual(reloaded.listTopics().selectedTopics, ['francia', 'comida']);
    assert.equal(reloaded.loyalty().checkedInToday, true);
    assert.equal(reloaded.loyalty().totalPoints, ans.loyalty.totalPoints);
    assert.ok(reloaded.achievements().find((a) => a.id === 'first_micro_session')?.unlocked);
    assert.ok(reloaded.achievements().find((a) => a.id === 'first_phrase_built')?.unlocked);
    await reloaded.close();
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('Express REST API end-to-end health, bootstrap, topics & practice', async () => {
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
    const boot = (await bootRes.json()) as { modules: unknown[]; topics: unknown[]; achievements: unknown[] };
    assert.equal(boot.modules.length, 7);
    assert.equal(boot.topics.length, 5);
    assert.equal(boot.achievements.length, 29);

    const ciRes = await fetch(`${base}/api/v1/loyalty/checkin`, { method: 'POST' });
    assert.equal(ciRes.status, 200);
    const ci = (await ciRes.json()) as { checkedInNow: boolean; newlyUnlocked: unknown[] };
    assert.equal(ci.checkedInNow, true);
    assert.ok(Array.isArray(ci.newlyUnlocked));

    const qRes = await fetch(`${base}/api/v1/placement/questions`);
    assert.equal(qRes.status, 200);
    const qData = (await qRes.json()) as { questions: { id: string }[] };
    assert.equal(qData.questions.length, 8);

    const subRes = await fetch(`${base}/api/v1/placement/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answers: [
          { questionId: 'pt-1', answer: 'Muchas gracias' },
          { questionId: 'pt-2', answer: "de l'eau" },
          { questionId: 'pt-3', answer: "l'hôtel" },
          { questionId: 'pt-4', answer: "J'ai faim" },
          { questionId: 'pt-5', answer: '' },
        ],
      }),
    });
    assert.equal(subRes.status, 200);
    const subData = (await subRes.json()) as { result: { level: string; score: number }; pointsAwarded: number };
    assert.equal(subData.result.level, 'A0+');
    assert.equal(subData.result.score, 4);
    assert.equal(subData.pointsAwarded, 2);

    const sessRes = await fetch(`${base}/api/v1/practice/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topicId: 'casa' }),
    });
    assert.equal(sessRes.status, 200);
    const sess = (await sessRes.json()) as { totalSteps: number };
    assert.equal(sess.totalSteps, 5);
  } finally {
    server.close();
    await st.close();
  }
});
