import { signInMasterAccount } from '../data/authStore.js';

const BIOMETRIC_CREDS_STORAGE_KEY = 'optiflow_biometric_creds_v1';

function readStoredBiometricCreds() {
  try {
    const raw = localStorage.getItem(BIOMETRIC_CREDS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredBiometricCreds(nextMap) {
  try {
    localStorage.setItem(BIOMETRIC_CREDS_STORAGE_KEY, JSON.stringify(nextMap));
  } catch {
    // ignore storage errors
  }
}

export function isWebAuthnSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    Boolean(navigator?.credentials?.get)
  );
}

export async function signInWithMasterPassword(username, password) {
  return signInMasterAccount(username, password);
}

function toChallengeBytes(seedText) {
  const encoder = new TextEncoder();
  const base = encoder.encode(`${seedText}:${Date.now()}`);
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    bytes[i] = base[i % base.length] ^ ((i * 29 + 7) % 255);
  }
  return bytes;
}

function decodeBase64Url(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function encodeBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function signInWithBiometricFactor(factor, rawIdentifier) {
  const mode = factor === 'faceid' ? 'faceid' : 'fingerprint';
  const label = mode === 'faceid' ? 'FaceID' : 'Impressão digital';
  const cleanUser = String(rawIdentifier || '').trim();

  if (!cleanUser) {
    return {
      user: null,
      error: `Informe o usuário do operador master para autenticar com ${label}.`,
    };
  }

  if (!isWebAuthnSupported()) {
    return {
      user: null,
      error: `${label} (WebAuthn) não disponível neste navegador. Use a opção Senha normal.`,
    };
  }

  const credsMap = readStoredBiometricCreds();
  const accountKey = `${cleanUser.toLowerCase()}::${mode}`;
  const existingCred = credsMap[accountKey];
  const challenge = toChallengeBytes(`${accountKey}`);
  const rawHost = window.location.hostname || 'localhost';
  const rpId = rawHost === '127.0.0.1' ? 'localhost' : rawHost;

  try {
    if (!existingCred?.credentialId && typeof navigator.credentials.create === 'function') {
      const created = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'OptiFlow FTTH', id: rpId },
          user: {
            id: toChallengeBytes(`user:${cleanUser.toLowerCase()}`),
            name: cleanUser,
            displayName: cleanUser,
          },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 45000,
        },
      });

      if (created?.rawId) {
        const encodedId = encodeBase64Url(created.rawId);
        credsMap[accountKey] = {
          credentialId: encodedId,
          enrolledAt: new Date().toISOString(),
        };
        writeStoredBiometricCreds(credsMap);
      }
    }

    const stored = readStoredBiometricCreds()[accountKey];
    const getOptions = {
      publicKey: {
        challenge,
        rpId,
        userVerification: 'required',
        timeout: 45000,
      },
    };

    if (stored?.credentialId) {
      getOptions.publicKey.allowCredentials = [
        {
          type: 'public-key',
          id: decodeBase64Url(stored.credentialId),
          transports: ['internal'],
        },
      ];
    }

    const assertion = await navigator.credentials.get(getOptions);
    if (!assertion) {
      return {
        user: null,
        error: `Autenticação por ${label} cancelada ou não concluída.`,
      };
    }

    return {
      user: {
        id: `bio-${mode}-${cleanUser.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}`,
        username: cleanUser,
        name: cleanUser,
        role: 'MASTER',
        provider: `webauthn-${mode}`,
        authenticatedAt: new Date().toISOString(),
      },
      error: null,
    };
  } catch (err) {
    const detail = err?.message ? ` (${err.message})` : '';
    return {
      user: null,
      error: `Falha na biometria (${label})${detail}. Use a Senha normal se o sensor não estiver ativo.`,
    };
  }
}
