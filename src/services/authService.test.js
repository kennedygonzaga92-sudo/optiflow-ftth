import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
    clear() {
      store.clear();
    },
  };
}

let mockSignInMasterAccount = async () => ({
  user: null,
  error: 'Usuário ou senha inválidos.',
});

globalThis.__optiflowTestAuthStore = {
  signInMasterAccount: async (identifier, password) =>
    mockSignInMasterAccount(identifier, password),
};

const rawSource = readFileSync(new URL('./authService.js', import.meta.url), 'utf8');
const transformedSource = rawSource.replace(
  /import\s*\{\s*signInMasterAccount\s*\}\s*from\s*['"]\.\.\/data\/authStore['"];?/,
  'const { signInMasterAccount } = globalThis.__optiflowTestAuthStore;'
);
const moduleUrl = `data:text/javascript;base64,${Buffer.from(transformedSource, 'utf8').toString('base64')}`;

const {
  isWebAuthnSupported,
  signInWithMasterPassword,
  signInWithBiometricFactor,
} = await import(moduleUrl);

afterEach(() => {
  delete globalThis.window;
  delete globalThis.navigator;
  delete globalThis.localStorage;
});

test('signInWithMasterPassword retorna usuário válido e rejeita credencial inválida', async () => {
  mockSignInMasterAccount = async (u, p) =>
    u === 'master' && p === '123'
      ? { user: { id: 'u1', username: 'master', role: 'MASTER', provider: 'local' }, error: null }
      : { user: null, error: 'Usuário ou senha inválidos.' };

  const ok = await signInWithMasterPassword('master', '123');
  assert.equal(ok.error, null);
  assert.equal(ok.user?.username, 'master');

  const fail = await signInWithMasterPassword('master', 'errada');
  assert.equal(fail.user, null);
  assert.match(fail.error, /inválidos/i);
});

test('signInWithBiometricFactor valida identificador e ausência de WebAuthn', async () => {
  globalThis.localStorage = createMemoryStorage();
  globalThis.window = {};
  globalThis.navigator = {};

  const emptyId = await signInWithBiometricFactor('fingerprint', '   ');
  assert.equal(emptyId.user, null);
  assert.match(emptyId.error, /Informe o usuário/i);

  assert.equal(isWebAuthnSupported(), false);
  const noWebAuthn = await signInWithBiometricFactor('faceid', 'master');
  assert.equal(noWebAuthn.user, null);
  assert.match(noWebAuthn.error, /WebAuthn/i);
});

test('signInWithBiometricFactor cadastra credencial e autentica por fingerprint e faceid', async () => {
  globalThis.localStorage = createMemoryStorage();
  globalThis.window = {
    location: { hostname: 'localhost' },
    PublicKeyCredential: function PublicKeyCredential() {},
  };

  const rawCred = new Uint8Array([1, 2, 3, 4]).buffer;
  globalThis.navigator = {
    credentials: {
      create: async () => ({ rawId: rawCred }),
      get: async (opts) => {
        assert.ok(Array.isArray(opts?.publicKey?.allowCredentials));
        return { id: 'cred-1' };
      },
    },
  };

  assert.equal(isWebAuthnSupported(), true);

  const fp = await signInWithBiometricFactor('fingerprint', 'operador.master');
  assert.equal(fp.error, null);
  assert.equal(fp.user?.role, 'MASTER');
  assert.equal(fp.user?.provider, 'webauthn-fingerprint');

  const fid = await signInWithBiometricFactor('faceid', 'operador.master');
  assert.equal(fid.error, null);
  assert.equal(fid.user?.provider, 'webauthn-faceid');
});

test('signInWithBiometricFactor trata erro do autenticador com mensagem amigável', async () => {
  globalThis.localStorage = createMemoryStorage();
  globalThis.window = {
    location: { hostname: 'localhost' },
    PublicKeyCredential: function PublicKeyCredential() {},
  };
  globalThis.navigator = {
    credentials: {
      create: async () => {
        throw new Error('NotAllowedError');
      },
      get: async () => null,
    },
  };

  const res = await signInWithBiometricFactor('fingerprint', 'master');
  assert.equal(res.user, null);
  assert.match(res.error, /Falha na biometria/i);
});
