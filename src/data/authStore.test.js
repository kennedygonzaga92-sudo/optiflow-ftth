import test from 'node:test';
import assert from 'node:assert/strict';
import { signInWithMasterPassword } from '../services/authService.js';
import {
  getRecoveryQuestions,
  registerMasterAccount,
  requestPasswordRecovery,
  resetMasterPassword,
} from './authStore.js';

const memoryStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoryStorage.has(k) ? memoryStorage.get(k) : null),
  setItem: (k, v) => {
    memoryStorage.set(k, String(v));
  },
  removeItem: (k) => {
    memoryStorage.delete(k);
  },
};

test("registerMasterAccount exige resposta da pergunta escolhida, cria usuario e atualiza conta existente", async () => {
  memoryStorage.clear();
  const questions = getRecoveryQuestions();
  assert.equal(questions.length, 5);

  const missingAnswer = await registerMasterAccount({
    name: "Técnico Sem Resposta",
    username: "tecsemresp",
    password: "123",
    role: "SECUNDARIO",
    recoveryQuestionIndex: 0,
    recoveryAnswer: "",
  });
  assert.equal(missingAnswer.user, null);
  assert.ok(missingAnswer.error);

  const first = await registerMasterAccount({
    name: "Técnico Teste",
    username: "tecteste",
    password: "123",
    role: "SECUNDARIO",
    recoveryQuestionIndex: 1,
    recoveryAnswer: "Professora Márcia",
  });
  assert.equal(first.error, null);
  assert.equal(first.user.username, "tecteste");
  assert.equal(first.user.role, "SECUNDARIO");
  assert.equal(first.user.recoveryQuestion, questions[1]);

  const updated = await registerMasterAccount({
    name: "Técnico Atualizado",
    username: "tecteste",
    password: "456",
    role: "MASTER",
    recoveryQuestionIndex: 3,
    recoveryAnswer: "Negão",
  });
  assert.equal(updated.error, null);
  assert.equal(updated.user.id, first.user.id);
  assert.equal(updated.user.role, "MASTER");
  assert.equal(updated.user.route, "/master");
  assert.equal(updated.user.recoveryQuestion, questions[3]);

  const loginUpdated = await signInWithMasterPassword("tecteste", "456");
  assert.equal(loginUpdated.error, null);
  assert.equal(loginUpdated.user.role, "MASTER");
});

test('requestPasswordRecovery e resetMasterPassword recuperam usando apenas a pergunta escolhida e a resposta', async () => {
  memoryStorage.clear();
  const questions = getRecoveryQuestions();

  await registerMasterAccount({
    name: 'Operador Campo',
    username: 'opcampo',
    password: '123',
    role: 'SECUNDARIO',
    recoveryQuestionIndex: 0,
    recoveryAnswer: 'Thor',
  });

  const req = await requestPasswordRecovery({ identifier: 'opcampo' });
  assert.equal(req.ok, true);
  assert.equal(req.question, questions[0]);

  const wrongReset = await resetMasterPassword({
    identifier: 'opcampo',
    answer: 'Rex',
    newPassword: 'nova_senha_errada',
  });
  assert.equal(wrongReset.ok, false);

  const okReset = await resetMasterPassword({
    identifier: 'opcampo',
    answer: '  thor  ',
    newPassword: 'nova_senha_123',
  });
  assert.equal(okReset.ok, true);

  const loginAfterReset = await signInWithMasterPassword('opcampo', 'nova_senha_123');
  assert.equal(loginAfterReset.error, null);
  assert.equal(loginAfterReset.user.username, 'opcampo');
});
