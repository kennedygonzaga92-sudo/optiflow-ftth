import test from 'node:test';
import assert from 'node:assert/strict';
import { signInWithMasterPassword, signInWithBiometricFactor } from './authService.js';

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

test('signInWithMasterPassword retorna usuário válido e rejeita credencial inválida', async () => {
  memoryStorage.clear();
  const okRes = await signInWithMasterPassword('master', '123');
  assert.equal(okRes.error, null);
  assert.equal(okRes.user?.username, 'master');

  const badRes = await signInWithMasterPassword('master', 'senha_errada');
  assert.equal(badRes.user, null);
  assert.ok(badRes.error);
});

test('signInWithBiometricFactor valida identificador e ausência de WebAuthn', async () => {
  const missingUser = await signInWithBiometricFactor('fingerprint', '');
  assert.equal(missingUser.user, null);
  assert.ok(missingUser.error);

  const noWebAuthn = await signInWithBiometricFactor('fingerprint', 'master');
  assert.equal(noWebAuthn.user, null);
  assert.ok(noWebAuthn.error);
});

test('signInWithBiometricFactor cadastra credencial e autentica por fingerprint e faceid', async () => {
  memoryStorage.clear();
  globalThis.window = { location: { hostname: 'localhost' }, PublicKeyCredential: function PublicKeyCredential() {} };
  let createdCount = 0;
  let gotCount = 0;

  globalThis.navigator = {
    credentials: {
      create: async () => {
        createdCount += 1;
        return { rawId: new Uint8Array([1, 2, 3, 4]).buffer };
      },
      get: async () => {
        gotCount += 1;
        return { id: 'cred-1' };
      },
    },
  };

  const fpRes = await signInWithBiometricFactor('fingerprint', 'master');
  assert.equal(fpRes.error, null);
  assert.equal(fpRes.user?.username, 'master');
  assert.equal(fpRes.user?.provider, 'webauthn-fingerprint');
  assert.equal(createdCount, 1);
  assert.equal(gotCount, 1);

  const faceRes = await signInWithBiometricFactor('faceid', 'master');
  assert.equal(faceRes.error, null);
  assert.equal(faceRes.user?.provider, 'webauthn-faceid');
  assert.equal(createdCount, 2);
  assert.equal(gotCount, 2);

  delete globalThis.navigator;
  delete globalThis.window;
});

test('signInWithBiometricFactor trata erro do autenticador com mensagem amigável', async () => {
  globalThis.window = { location: { hostname: 'localhost' } };
  globalThis.navigator = {
    credentials: {
      create: async () => {
        throw new Error('NotAllowedError');
      },
      get: async () => null,
    },
  };

  const errRes = await signInWithBiometricFactor('fingerprint', 'master');
  assert.equal(errRes.user, null);
  assert.ok(errRes.error);

  delete globalThis.navigator;
  delete globalThis.window;
});
