import test from 'node:test';
import { signInWithMasterPassword } from '../services/authService.js';
import assert from 'node:assert/strict';
import {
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

test('registerMasterAccount exige canal de recuperação, cria usuario e bloqueia duplicado', async () => {
  memoryStorage.clear();

  const missingChannel = await registerMasterAccount({
    name: 'Operador Sem Canal',
    username: 'semcanal',
    password: '123',
    role: 'MASTER',
  });
  assert.equal(missingChannel.user, null);
  assert.ok(missingChannel.error);

  const first = await registerMasterAccount({
    name: 'Operador Teste',
    username: 'opteste',
    email: 'opteste@empresa.com',
    whatsapp: '35999998888',
    password: '123',
    role: 'MASTER',
  });
  assert.equal(first.error, null);
  assert.equal(first.user.username, 'opteste');
  assert.equal(first.user.email, 'opteste@empresa.com');
  assert.equal(first.user.whatsapp, '35999998888');

  const duplicate = await registerMasterAccount({
    name: 'Operador Teste 2',
    username: 'opteste',
    email: 'opteste@empresa.com',
    password: '456',
    role: 'MASTER',
  });
  assert.equal(duplicate.user, null);
  assert.ok(duplicate.error);
});

test('requestPasswordRecovery e resetMasterPassword exigem canal valido por email e whatsapp', async () => {
  memoryStorage.clear();
  await registerMasterAccount({
    name: 'Operador Rec',
    username: 'oprec',
    email: 'oprec@empresa.com',
    whatsapp: '35988887777',
    password: '123',
    role: 'CHEFE',
  });

  const invalidEmailReq = await requestPasswordRecovery({
    identifier: 'oprec',
    channel: 'email',
    email: '',
  });
  assert.equal(invalidEmailReq.ok, false);

  const emailReq = await requestPasswordRecovery({
    identifier: 'oprec',
    channel: 'email',
    email: 'oprec@empresa.com',
  });
  assert.equal(emailReq.ok, true);
  assert.ok(emailReq.code);

  const emailReset = await resetMasterPassword({
    identifier: 'oprec',
    channel: 'email',
    email: 'oprec@empresa.com',
    code: emailReq.code,
    newPassword: 'nova_senha_email',
  });
  assert.equal(emailReset.ok, true);

  const loginAfterEmail = await signInWithMasterPassword('oprec', 'nova_senha_email');
  assert.equal(loginAfterEmail.error, null);
  assert.equal(loginAfterEmail.user.username, 'oprec');

  const waReq = await requestPasswordRecovery({
    identifier: 'oprec',
    channel: 'whatsapp',
    phone: '35988887777',
  });
  assert.equal(waReq.ok, true);
  assert.ok(waReq.code);
  assert.ok(waReq.whatsappUrl.includes('35988887777'));

  const waReset = await resetMasterPassword({
    identifier: 'oprec',
    channel: 'whatsapp',
    phone: '35988887777',
    code: waReq.code,
    newPassword: 'nova_senha_wa',
  });
  assert.equal(waReset.ok, true);

  const loginAfterWa = await signInWithMasterPassword('oprec', 'nova_senha_wa');
  assert.equal(loginAfterWa.error, null);
  assert.equal(loginAfterWa.user.username, 'oprec');
});
