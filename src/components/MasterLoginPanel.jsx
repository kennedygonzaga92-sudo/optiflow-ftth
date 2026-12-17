import React, { useMemo, useState } from "react";
import { signInWithMasterPassword } from "../services/authService";
import { getRecoveryQuestions, getUserRecoveryQuestion, registerMasterAccount, requestPasswordRecovery, resetMasterPassword } from "../data/authStore";

export default function MasterLoginPanel({ username, password, error, submittingAuth, onSetSubmittingAuth, onUsernameChange, onPasswordChange, onClearError, onAuthError, onAuthSuccess }) {
  const recoveryQuestions = useMemo(() => {
    const list = getRecoveryQuestions?.();
    return Array.isArray(list) && list.length > 0 ? list : ["Qual foi o nome do seu primeiro cachorro ou animal de estimação?"];
  }, []);

  const [accessRole, setAccessRole] = useState("MASTER");
  const [panelMode, setPanelMode] = useState("login");
  const [regName, setRegName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regQuestion, setRegQuestion] = useState(recoveryQuestions[0]);
  const [regAnswer, setRegAnswer] = useState("");
  const [recoveryIdentifier, setRecoveryIdentifier] = useState("");
  const [recoveryQuestion, setRecoveryQuestion] = useState(recoveryQuestions[0]);
  const [recoveryAnswer, setRecoveryAnswer] = useState("");
  const [recoveryNewPassword, setRecoveryNewPassword] = useState("");
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [infoMessage, setInfoMessage] = useState("");
  const busy = Boolean(submittingAuth || recoveryBusy);

  const handleSelectRole = (nextRole) => { setAccessRole(nextRole); setInfoMessage(""); onClearError?.(); };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault(); if (busy) return; setInfoMessage(""); onClearError?.(); onSetSubmittingAuth?.(true);
    try { const r = await signInWithMasterPassword(username, password); if (!r?.user || r?.error) { onAuthError?.(r?.error || "Usuario ou senha invalidos."); return; } onAuthSuccess?.(r.user); }
    finally { onSetSubmittingAuth?.(false); }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault(); if (busy) return; setInfoMessage(""); onClearError?.();
    if (regPassword !== regConfirmPassword) { onAuthError?.("A confirmação de senha não confere."); return; }
    onSetSubmittingAuth?.(true);
    try {
      const r = await registerMasterAccount({ name: regName, username: regUsername, password: regPassword, role: accessRole, recoveryQuestion: regQuestion, recoveryAnswer: regAnswer });
      if (!r?.user || r?.error) { onAuthError?.(r?.error || "Não foi possível criar o login."); return; }
      onUsernameChange?.(r.user.username); onPasswordChange?.(regPassword);
      setRegName(""); setRegUsername(""); setRegPassword(""); setRegConfirmPassword(""); setRegAnswer("");
      setInfoMessage(`Conta "${r.user.username}" criada com sucesso!`); onAuthSuccess?.(r.user);
    } finally { onSetSubmittingAuth?.(false); }
  };

  const handleCheckRecoveryUser = async (e) => {
    e.preventDefault(); if (busy) return; setInfoMessage(""); onClearError?.(); setRecoveryBusy(true);
    try {
      const target = (recoveryIdentifier || username || "").trim();
      const res = await requestPasswordRecovery({ identifier: target });
      if (!res?.ok) { onAuthError?.(res?.error || "Usuário não encontrado para recuperação."); return; }
      setRecoveryQuestion(res?.question || getUserRecoveryQuestion?.(target) || recoveryQuestions[0]);
      setRecoveryReady(true); setInfoMessage("Pergunta de segurança carregada. Responda e defina a nova senha.");
    } finally { setRecoveryBusy(false); }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault(); if (busy) return; setInfoMessage(""); onClearError?.(); setRecoveryBusy(true);
    try {
      const target = (recoveryIdentifier || username || "").trim();
      const res = await resetMasterPassword({ identifier: target, answer: recoveryAnswer, newPassword: recoveryNewPassword });
      if (!res?.ok) { onAuthError?.(res?.error || "Não foi possível redefinir a senha."); return; }
      onUsernameChange?.(res.username || target); onPasswordChange?.(recoveryNewPassword);
      setRecoveryAnswer(""); setRecoveryNewPassword(""); setRecoveryReady(false); setPanelMode("login");
      setInfoMessage("Senha redefinida com sucesso. Faça login com a nova senha.");
    } finally { setRecoveryBusy(false); }
  };

  const boxStyle = { minHeight: "100vh", background: "#060c18", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", fontFamily: "system-ui, -apple-system, sans-serif", color: "#e2e8f0" };
  const cardStyle = { width: "100%", maxWidth: "480px", background: "#0b1324", border: "1px solid #1e293b", borderRadius: "10px", padding: "22px", boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55)" };
  const lblStyle = { display: "block", fontSize: "10px", letterSpacing: "0.08em", textTransform: "uppercase", color: "#94a3b8", marginBottom: "5px" };
  const inpStyle = { width: "100%", boxSizing: "border-box", background: "#070d19", border: "1px solid #1e293b", borderRadius: "6px", padding: "8px 10px", color: "#f1f5f9", fontSize: "13px" };
  const btnGreen = { width: "100%", padding: "10px 12px", borderRadius: "6px", border: "none", background: "#16a34a", color: "#ffffff", fontSize: "13px", fontWeight: 600, cursor: "pointer" };
  const roleBtn = (active) => ({ padding: "9px 12px", borderRadius: "6px", border: active ? "1px solid #eab308" : "1px solid #1e293b", background: "#070d19", color: active ? "#facc15" : "#94a3b8", fontSize: "12px", fontWeight: 600, textAlign: "left", cursor: "pointer" });
  const tabBtn = (active) => ({ padding: "7px 8px", borderRadius: "4px", border: "none", background: active ? "#0284c7" : "transparent", color: active ? "#ffffff" : "#94a3b8", fontSize: "12px", fontWeight: 600, cursor: "pointer" });

  return (
    <div style={boxStyle}>
      <div style={cardStyle}>
        <div style={{ fontSize: "11px", letterSpacing: "0.12em", textTransform: "uppercase", color: "#94a3b8", marginBottom: "12px" }}>OPTIFLOW FTTH - CENTRAL DE ACESSO</div>
        <div style={{ fontSize: "10px", letterSpacing: "0.1em", textTransform: "uppercase", color: "#64748b", marginBottom: "6px" }}>SELECIONE O PERFIL DE ACESSO</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "14px" }}>
          <button type="button" disabled={busy} onClick={() => handleSelectRole("MASTER")} style={roleBtn(accessRole === "MASTER")}>Master</button>
          <button type="button" disabled={busy} onClick={() => handleSelectRole("USER")} style={roleBtn(accessRole === "USER")}>Usuário secundário</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px", background: "#070d19", padding: "4px", borderRadius: "6px", border: "1px solid #1e293b", marginBottom: "16px" }}>
          <button type="button" disabled={busy} onClick={() => { setPanelMode("login"); setInfoMessage(""); onClearError?.(); }} style={tabBtn(panelMode === "login")}>Entrar</button>
          <button type="button" disabled={busy} onClick={() => { setPanelMode("register"); setInfoMessage(""); onClearError?.(); }} style={tabBtn(panelMode === "register")}>Cadastrar</button>
          <button type="button" disabled={busy} onClick={() => { setPanelMode("recovery"); setInfoMessage(""); onClearError?.(); }} style={tabBtn(panelMode === "recovery")}>Recuperar</button>
        </div>
        {error ? <div style={{ background: "rgba(220,38,38,0.15)", border: "1px solid rgba(248,113,113,0.45)", color: "#fca5a5", borderRadius: "6px", padding: "8px 10px", fontSize: "12px", marginBottom: "12px" }}>{error}</div> : null}
        {infoMessage ? <div style={{ background: "rgba(16,185,129,0.14)", border: "1px solid rgba(52,211,153,0.45)", color: "#6ee7b7", borderRadius: "6px", padding: "8px 10px", fontSize: "12px", marginBottom: "12px" }}>{infoMessage}</div> : null}
        {panelMode === "login" ? (
          <form onSubmit={handlePasswordSubmit}>
            <div style={{ marginBottom: "12px" }}><label style={lblStyle}>USUÁRIO DE ACESSO</label><input type="text" value={username} onChange={(e) => onUsernameChange?.(e.target.value)} disabled={busy} style={inpStyle} /></div>
            <div style={{ marginBottom: "16px" }}><label style={lblStyle}>SENHA</label><input type="password" value={password} onChange={(e) => onPasswordChange?.(e.target.value)} disabled={busy} style={inpStyle} /></div>
            <button type="submit" disabled={busy} style={btnGreen}>{busy ? "Entrando..." : "Entrar"}</button>
          </form>
        ) : null}
        {panelMode === "register" ? (
          <form onSubmit={handleRegisterSubmit}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "10px" }}>
              <div><label style={lblStyle}>NOME COMPLETO</label><input type="text" value={regName} onChange={(e) => setRegName(e.target.value)} disabled={busy} style={inpStyle} /></div>
              <div><label style={lblStyle}>USUÁRIO DE ACESSO</label><input type="text" value={regUsername} onChange={(e) => setRegUsername(e.target.value)} disabled={busy} style={inpStyle} /></div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "10px" }}>
              <div><label style={lblStyle}>SENHA</label><input type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} disabled={busy} style={inpStyle} /></div>
              <div><label style={lblStyle}>CONFIRMAR SENHA</label><input type="password" value={regConfirmPassword} onChange={(e) => setRegConfirmPassword(e.target.value)} disabled={busy} style={inpStyle} /></div>
            </div>
            <div style={{ marginBottom: "10px" }}><label style={lblStyle}>PERGUNTA DE RECUPERAÇÃO DA SENHA</label><select value={regQuestion} onChange={(e) => setRegQuestion(e.target.value)} disabled={busy} style={inpStyle}>{recoveryQuestions.map((q) => <option key={q} value={q}>{q}</option>)}</select></div>
            <div style={{ marginBottom: "16px" }}><label style={lblStyle}>RESPOSTA DE RECUPERAÇÃO DA SENHA</label><input type="text" value={regAnswer} onChange={(e) => setRegAnswer(e.target.value)} disabled={busy} style={inpStyle} /></div>
            <button type="submit" disabled={busy} style={btnGreen}>{busy ? "Criando..." : "Criar conta"}</button>
          </form>
        ) : null}
        {panelMode === "recovery" ? (
          <form onSubmit={recoveryReady ? handleResetPasswordSubmit : handleCheckRecoveryUser}>
            <div style={{ marginBottom: "12px" }}><label style={lblStyle}>USUÁRIO DE ACESSO</label><input type="text" value={recoveryIdentifier} onChange={(e) => setRecoveryIdentifier(e.target.value)} disabled={busy || recoveryReady} style={inpStyle} /></div>
            {recoveryReady ? (<><div style={{ marginBottom: "12px" }}><label style={lblStyle}>PERGUNTA DE RECUPERAÇÃO DA SENHA</label><div style={{ ...inpStyle, color: "#e2e8f0" }}>{recoveryQuestion}</div></div><div style={{ marginBottom: "12px" }}><label style={lblStyle}>RESPOSTA DE RECUPERAÇÃO DA SENHA</label><input type="text" value={recoveryAnswer} onChange={(e) => setRecoveryAnswer(e.target.value)} disabled={busy} style={inpStyle} /></div><div style={{ marginBottom: "16px" }}><label style={lblStyle}>NOVA SENHA</label><input type="password" value={recoveryNewPassword} onChange={(e) => setRecoveryNewPassword(e.target.value)} disabled={busy} style={inpStyle} /></div></>) : null}
            <button type="submit" disabled={busy} style={btnGreen}>{busy ? "Processando..." : recoveryReady ? "Redefinir senha" : "Buscar pergunta"}</button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
