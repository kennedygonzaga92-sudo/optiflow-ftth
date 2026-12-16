import React, { useState } from 'react';
import { isWebAuthnSupported, signInWithBiometricFactor, signInWithMasterPassword } from '../services/authService';

export default function MasterLoginPanel({
  username,
  password,
  error,
  submittingAuth,
  onSetSubmittingAuth,
  onUsernameChange,
  onPasswordChange,
  onClearError,
  onAuthError,
  onAuthSuccess,
}) {
  const [authMethod, setAuthMethod] = useState('fingerprint');
  const [biometricBusy, setBiometricBusy] = useState(false);

  const webAuthnAvailable = isWebAuthnSupported();
  const busy = Boolean(submittingAuth || biometricBusy);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    onClearError?.();
    onSetSubmittingAuth?.(true);
    try {
      const result = await signInWithMasterPassword(username, password);
      if (!result?.user || result?.error) {
        onAuthError?.(result?.error || 'Usuario ou senha invalidos.');
        return;
      }
      onAuthSuccess?.(result.user);
    } finally {
      onSetSubmittingAuth?.(false);
    }
  };

  const handleBiometricLogin = async (factor) => {
    if (busy) return;
    setAuthMethod(factor);
    onClearError?.();
    setBiometricBusy(true);
    try {
      const result = await signInWithBiometricFactor(factor, username);
      if (!result?.user || result?.error) {
        onAuthError?.(result?.error || 'Falha na autenticação biométrica.');
        return;
      }
      onAuthSuccess?.(result.user);
    } finally {
      setBiometricBusy(false);
    }
  };

  const selectMethod = (nextMethod) => {
    setAuthMethod(nextMethod);
    onClearError?.();
  };

  return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div
        style={{
          width: '100%',
          maxWidth: 400,
          background: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: 14,
          padding: 24,
        }}
      >
        <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>OptiFlow FTTH</h1>
        <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 14 }}>
          Acesso Operador Master • Impressão digital, FaceID e Senha normal
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 14 }}>
          <button
            type="button"
            disabled={busy}
            onClick={() => selectMethod('fingerprint')}
            style={{
              padding: '8px 6px',
              borderRadius: 8,
              border: authMethod === 'fingerprint' ? '1px solid #38bdf8' : '1px solid #334155',
              background: authMethod === 'fingerprint' ? '#0369a1' : '#020617',
              color: '#fff',
              fontSize: 11,
              fontWeight: 700,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            Impressão digital
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => selectMethod('faceid')}
            style={{
              padding: '8px 6px',
              borderRadius: 8,
              border: authMethod === 'faceid' ? '1px solid #38bdf8' : '1px solid #334155',
              background: authMethod === 'faceid' ? '#0369a1' : '#020617',
              color: '#fff',
              fontSize: 11,
              fontWeight: 700,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            FaceID
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => selectMethod('password')}
            style={{
              padding: '8px 6px',
              borderRadius: 8,
              border: authMethod === 'password' ? '1px solid #38bdf8' : '1px solid #334155',
              background: authMethod === 'password' ? '#0369a1' : '#020617',
              color: '#fff',
              fontSize: 11,
              fontWeight: 700,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            Senha normal
          </button>
        </div>

        <label style={{ display: 'block', fontSize: 11, color: '#cbd5e1', marginBottom: 4 }}>
          Usuário do operador master
        </label>
        <input
          value={username}
          disabled={busy}
          onChange={(e) => onUsernameChange?.(e.target.value)}
          placeholder="Usuario (ex: master@empresa.com)"
          style={{
            width: '100%',
            padding: 8,
            borderRadius: 8,
            border: '1px solid #334155',
            background: '#020617',
            color: '#fff',
            marginBottom: 10,
            boxSizing: 'border-box',
          }}
        />

        {authMethod === 'fingerprint' && (
          <div style={{ marginBottom: 10 }}>
            <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>
              {webAuthnAvailable
                ? 'Autentique com a impressão digital vinculada ao dispositivo.'
                : 'Biometria não detectada neste navegador; você também pode usar Senha normal.'}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleBiometricLogin('fingerprint')}
              style={{
                width: '100%',
                padding: 10,
                borderRadius: 8,
                border: 'none',
                background: '#0284c7',
                color: '#fff',
                fontWeight: 700,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {biometricBusy && authMethod === 'fingerprint' ? 'Lendo impressão digital...' : 'Entrar com Impressão digital'}
            </button>
          </div>
        )}

        {authMethod === 'faceid' && (
          <div style={{ marginBottom: 10 }}>
            <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>
              {webAuthnAvailable
                ? 'Autentique com FaceID / reconhecimento facial do dispositivo.'
                : 'FaceID não detectado neste navegador; você também pode usar Senha normal.'}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleBiometricLogin('faceid')}
              style={{
                width: '100%',
                padding: 10,
                borderRadius: 8,
                border: 'none',
                background: '#0284c7',
                color: '#fff',
                fontWeight: 700,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {biometricBusy && authMethod === 'faceid' ? 'Validando FaceID...' : 'Entrar com FaceID'}
            </button>
          </div>
        )}

        {authMethod === 'password' && (
          <form onSubmit={handlePasswordSubmit}>
            <input
              type="password"
              value={password}
              disabled={busy}
              onChange={(e) => onPasswordChange?.(e.target.value)}
              placeholder="Senha (123)"
              style={{
                width: '100%',
                padding: 8,
                borderRadius: 8,
                border: '1px solid #334155',
                background: '#020617',
                color: '#fff',
                marginBottom: 10,
                boxSizing: 'border-box',
              }}
            />
            <button
              type="submit"
              disabled={busy}
              style={{
                width: '100%',
                padding: 10,
                borderRadius: 8,
                border: 'none',
                background: '#0284c7',
                color: '#fff',
                fontWeight: 700,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {submittingAuth ? 'Entrando...' : 'Entrar com Senha normal'}
            </button>
          </form>
        )}

        {error && <p style={{ fontSize: 12, color: '#f87171', marginTop: 10 }}>{error}</p>}
      </div>
    </div>
  );
}
