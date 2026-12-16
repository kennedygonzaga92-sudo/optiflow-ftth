import React, { useState } from 'react';
import { isWebAuthnSupported, signInWithBiometricFactor, signInWithMasterPassword } from '../services/authService';
import { registerMasterAccount, requestPasswordRecovery, resetMasterPassword } from '../data/authStore';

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
  const [panelMode, setPanelMode] = useState('login'); // 'login' | 'register' | 'recovery'
  const [authMethod, setAuthMethod] = useState('fingerprint');
  const [biometricBusy, setBiometricBusy] = useState(false);

  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regRole, setRegRole] = useState('MASTER');

  const [recoveryChannel, setRecoveryChannel] = useState('email'); // 'email' | 'whatsapp'
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryNewPassword, setRecoveryNewPassword] = useState('');
  const [recoveryCodeSent, setRecoveryCodeSent] = useState(false);
  const [generatedCodePreview, setGeneratedCodePreview] = useState('');
  const [whatsappUrl, setWhatsappUrl] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);

  const [infoMessage, setInfoMessage] = useState('');

  const webAuthnAvailable = isWebAuthnSupported();
  const busy = Boolean(submittingAuth || biometricBusy || recoveryBusy);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setInfoMessage('');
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
    setInfoMessage('');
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

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setInfoMessage('');
    onClearError?.();

    if (regPassword !== regConfirmPassword) {
      onAuthError?.('A confirmação de senha não confere.');
      return;
    }

    onSetSubmittingAuth?.(true);
    try {
      const result = await registerMasterAccount({
        name: regName,
        username: regUsername,
        password: regPassword,
        role: regRole,
      });
      if (!result?.user || result?.error) {
        onAuthError?.(result?.error || 'Não foi possível criar o login.');
        return;
      }

      onUsernameChange?.(result.user.username);
      onPasswordChange?.(regPassword);
      setRegName('');
      setRegUsername('');
      setRegPassword('');
      setRegConfirmPassword('');
      setInfoMessage(`Login "${result.user.username}" criado com sucesso!`);
      onAuthSuccess?.(result.user);
    } finally {
      onSetSubmittingAuth?.(false);
    }
  };

  const handleRequestCode = async (e) => {
    e.preventDefault();
    if (busy) return;
    setInfoMessage('');
    setWhatsappUrl('');
    setGeneratedCodePreview('');
    onClearError?.();
    setRecoveryBusy(true);
    try {
      const res = await requestPasswordRecovery({
        identifier: recoveryIdentifier || username,
        channel: recoveryChannel,
        phone: recoveryPhone,
      });
      if (!res?.ok) {
        onAuthError?.(res?.error || 'Não foi possível gerar o código.');
        return;
      }
      setRecoveryCodeSent(true);
      if (res.code) {
        setGeneratedCodePreview(res.code);
        setRecoveryCode(res.code);
      }
      if (res.whatsappUrl) {
        setWhatsappUrl(res.whatsappUrl);
      }
      setInfoMessage(res.message || 'Código de recuperação gerado.');
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setInfoMessage('');
    onClearError?.();
    setRecoveryBusy(true);
    try {
      const res = await resetMasterPassword({
        identifier: recoveryIdentifier || username,
        channel: recoveryChannel,
        phone: recoveryPhone,
        code: recoveryCode,
        newPassword: recoveryNewPassword,
      });
      if (!res?.ok) {
        onAuthError?.(res?.error || 'Não foi possível redefinir a senha.');
        return;
      }
      if (res.username) {
        onUsernameChange?.(res.username);
      }
      onPasswordChange?.(recoveryNewPassword);
      setRecoveryCode('');
      setRecoveryNewPassword('');
      setRecoveryCodeSent(false);
      setGeneratedCodePreview('');
      setWhatsappUrl('');
      setAuthMethod('password');
      setPanelMode('login');
      setInfoMessage(res.message || 'Senha atualizada! Entre agora com sua nova senha.');
    } finally {
      setRecoveryBusy(false);
    }
  };

  const switchPanelMode = (nextMode) => {
    setPanelMode(nextMode);
    setInfoMessage('');
    onClearError?.();
  };

  const selectMethod = (nextMethod) => {
    setAuthMethod(nextMethod);
    setInfoMessage('');
    onClearError?.();
  };

  const inputStyle = {
    width: '100%',
    padding: 8,
    borderRadius: 8,
    border: '1px solid #334155',
    background: '#020617',
    color: '#fff',
    marginBottom: 10,
    boxSizing: 'border-box',
    fontSize: 13,
  };

  const primaryBtnStyle = {
    width: '100%',
    padding: 10,
    borderRadius: 8,
    border: 'none',
    background: '#0284c7',
    color: '#fff',
    fontWeight: 700,
    cursor: busy ? 'not-allowed' : 'pointer',
    fontSize: 13,
  };

  return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div
        style={{
          width: '100%',
          maxWidth: 430,
          background: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: 14,
          padding: 24,
        }}
      >
        <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>OptiFlow FTTH</h1>
        <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 14 }}>
          Acesso Operador Master • Biometria, Senha, Cadastro e Recuperação
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 14 }}>
          <button
            type="button"
            disabled={busy}
            onClick={() => switchPanelMode('login')}
            style={{
              padding: '8px 6px',
              borderRadius: 8,
              border: panelMode === 'login' ? '1px solid #38bdf8' : '1px solid #334155',
              background: panelMode === 'login' ? '#075985' : '#020617',
              color: '#fff',
              fontSize: 11,
              fontWeight: 700,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            Entrar
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => switchPanelMode('register')}
            style={{
              padding: '8px 6px',
              borderRadius: 8,
              border: panelMode === 'register' ? '1px solid #38bdf8' : '1px solid #334155',
              background: panelMode === 'register' ? '#075985' : '#020617',
              color: '#fff',
              fontSize: 11,
              fontWeight: 700,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            Criar conta
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => switchPanelMode('recovery')}
            style={{
              padding: '8px 6px',
              borderRadius: 8,
              border: panelMode === 'recovery' ? '1px solid #38bdf8' : '1px solid #334155',
              background: panelMode === 'recovery' ? '#075985' : '#020617',
              color: '#fff',
              fontSize: 11,
              fontWeight: 700,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            Perdi a senha
          </button>
        </div>

        {panelMode === 'login' && (
          <>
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
              Usuário ou e-mail
            </label>
            <input
              value={username}
              disabled={busy}
              onChange={(e) => onUsernameChange?.(e.target.value)}
              placeholder="Usuario (ex: master ou master@empresa.com)"
              style={inputStyle}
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
                  style={primaryBtnStyle}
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
                  style={primaryBtnStyle}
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
                  placeholder="Senha (ex: 123)"
                  style={inputStyle}
                />
                <button type="submit" disabled={busy} style={primaryBtnStyle}>
                  {submittingAuth ? 'Entrando...' : 'Entrar com Senha normal'}
                </button>
              </form>
            )}
          </>
        )}

        {panelMode === 'register' && (
          <form onSubmit={handleRegisterSubmit}>
            <label style={{ display: 'block', fontSize: 11, color: '#cbd5e1', marginBottom: 4 }}>
              Nome completo (opcional)
            </label>
            <input
              value={regName}
              disabled={busy}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Ex: Kennedy Gonzaga"
              style={inputStyle}
            />

            <label style={{ display: 'block', fontSize: 11, color: '#cbd5e1', marginBottom: 4 }}>
              Novo usuário ou e-mail *
            </label>
            <input
              value={regUsername}
              disabled={busy}
              onChange={(e) => setRegUsername(e.target.value)}
              placeholder="Ex: kennedy ou kennedy@empresa.com"
              style={inputStyle}
            />

            <label style={{ display: 'block', fontSize: 11, color: '#cbd5e1', marginBottom: 4 }}>
              Perfil de acesso
            </label>
            <select
              value={regRole}
              disabled={busy}
              onChange={(e) => setRegRole(e.target.value)}
              style={inputStyle}
            >
              <option value="MASTER">Operador Master (/master)</option>
              <option value="CHEFE">Chefe de Operações (/chefe)</option>
              <option value="FUNCIONARIO">Técnico de Campo (/funcionario)</option>
            </select>

            <label style={{ display: 'block', fontSize: 11, color: '#cbd5e1', marginBottom: 4 }}>
              Criar senha *
            </label>
            <input
              type="password"
              value={regPassword}
              disabled={busy}
              onChange={(e) => setRegPassword(e.target.value)}
              placeholder="Mínimo 3 caracteres"
              style={inputStyle}
            />

            <label style={{ display: 'block', fontSize: 11, color: '#cbd5e1', marginBottom: 4 }}>
              Confirmar senha *
            </label>
            <input
              type="password"
              value={regConfirmPassword}
              disabled={busy}
              onChange={(e) => setRegConfirmPassword(e.target.value)}
              placeholder="Repita a senha"
              style={inputStyle}
            />

            <button type="submit" disabled={busy} style={primaryBtnStyle}>
              {submittingAuth ? 'Criando acesso...' : 'Cadastrar e entrar'}
            </button>
          </form>
        )}

        {panelMode === 'recovery' && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12 }}>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setRecoveryChannel('email');
                  setWhatsappUrl('');
                  onClearError?.();
                }}
                style={{
                  padding: '7px 8px',
                  borderRadius: 8,
                  border: recoveryChannel === 'email' ? '1px solid #38bdf8' : '1px solid #334155',
                  background: recoveryChannel === 'email' ? '#0369a1' : '#020617',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: busy ? 'not-allowed' : 'pointer',
                }}
              >
                Por E-mail / Usuário
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setRecoveryChannel('whatsapp');
                  onClearError?.();
                }}
                style={{
                  padding: '7px 8px',
                  borderRadius: 8,
                  border: recoveryChannel === 'whatsapp' ? '1px solid #38bdf8' : '1px solid #334155',
                  background: recoveryChannel === 'whatsapp' ? '#0369a1' : '#020617',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: busy ? 'not-allowed' : 'pointer',
                }}
              >
                Código WhatsApp
              </button>
            </div>

            <form onSubmit={handleRequestCode}>
              <label style={{ display: 'block', fontSize: 11, color: '#cbd5e1', marginBottom: 4 }}>
                {recoveryChannel === 'whatsapp' ? 'Usuário da conta (opcional)' : 'E-mail ou usuário cadastrado *'}
              </label>
              <input
                value={recoveryIdentifier}
                disabled={busy}
                onChange={(e) => setRecoveryIdentifier(e.target.value)}
                placeholder={recoveryChannel === 'whatsapp' ? 'Ex: master ou kennedy' : 'Ex: master ou master@empresa.com'}
                style={inputStyle}
              />

              {recoveryChannel === 'whatsapp' && (
                <>
                  <label style={{ display: 'block', fontSize: 11, color: '#cbd5e1', marginBottom: 4 }}>
                    WhatsApp com DDD *
                  </label>
                  <input
                    value={recoveryPhone}
                    disabled={busy}
                    onChange={(e) => setRecoveryPhone(e.target.value)}
                    placeholder="Ex: 35999999999"
                    style={inputStyle}
                  />
                </>
              )}

              <button type="submit" disabled={busy} style={primaryBtnStyle}>
                {recoveryBusy
                  ? 'Gerando código...'
                  : recoveryChannel === 'whatsapp'
                  ? 'Gerar código para WhatsApp'
                  : 'Recuperar por E-mail / Código'}
              </button>
            </form>

            {whatsappUrl && (
              <div style={{ marginTop: 10 }}>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: 'block',
                    textAlign: 'center',
                    padding: 8,
                    borderRadius: 8,
                    background: '#15803d',
                    color: '#fff',
                    fontSize: 12,
                    fontWeight: 700,
                    textDecoration: 'none',
                  }}
                >
                  Abrir WhatsApp com código pronto
                </a>
              </div>
            )}

            {generatedCodePreview && (
              <p style={{ fontSize: 11, color: '#cbd5e1', marginTop: 8 }}>
                Código local gerado: <strong style={{ color: '#38bdf8' }}>{generatedCodePreview}</strong>
              </p>
            )}

            {recoveryCodeSent && (
              <form onSubmit={handleResetPasswordSubmit} style={{ marginTop: 12, borderTop: '1px solid #1e293b', paddingTop: 12 }}>
                <label style={{ display: 'block', fontSize: 11, color: '#cbd5e1', marginBottom: 4 }}>
                  Código de 6 dígitos *
                </label>
                <input
                  value={recoveryCode}
                  disabled={busy}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  placeholder="000000"
                  style={inputStyle}
                />

                <label style={{ display: 'block', fontSize: 11, color: '#cbd5e1', marginBottom: 4 }}>
                  Nova senha *
                </label>
                <input
                  type="password"
                  value={recoveryNewPassword}
                  disabled={busy}
                  onChange={(e) => setRecoveryNewPassword(e.target.value)}
                  placeholder="Digite a nova senha"
                  style={inputStyle}
                />

                <button type="submit" disabled={busy} style={primaryBtnStyle}>
                  {recoveryBusy ? 'Salvando senha...' : 'Redefinir senha'}
                </button>
              </form>
            )}
          </div>
        )}

        {infoMessage && <p style={{ fontSize: 12, color: '#38bdf8', marginTop: 10 }}>{infoMessage}</p>}
        {error && <p style={{ fontSize: 12, color: '#f87171', marginTop: 10 }}>{error}</p>}
      </div>
    </div>
  );
}
