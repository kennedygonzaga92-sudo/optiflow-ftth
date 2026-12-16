import { supabase } from '../lib/supabase';

export const INITIAL_USERS = [
  { id: 'u1', username: 'master', password: '123', name: 'Diretor Master', role: 'MASTER', route: '/master' },
  { id: 'u2', username: 'chefe', password: '123', name: 'Chefe de Operacoes', role: 'CHEFE', route: '/chefe' },
  { id: 'u3', username: 'funcionario', password: '123', name: 'Tecnico de Campo', role: 'FUNCIONARIO', route: '/funcionario' },
];

const KEY = 'optiflow_users_v1';

function hasSupabaseConfig() {
  return Boolean((import.meta.env && import.meta.env.VITE_SUPABASE_URL) && (import.meta.env && import.meta.env.VITE_SUPABASE_ANON_KEY));
}

function parseStoredSession() {
  try {
    const raw = localStorage.getItem('optiflow_session_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      localStorage.removeItem('optiflow_session_v1');
      return null;
    }
    return parsed;
  } catch {
    try {
      localStorage.removeItem('optiflow_session_v1');
    } catch {
      // ignora erro de armazenamento
    }
    return null;
  }
}

export function getUsers() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      localStorage.setItem(KEY, JSON.stringify(INITIAL_USERS));
      return INITIAL_USERS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(KEY, JSON.stringify(INITIAL_USERS));
      return INITIAL_USERS;
    }
    return parsed;
  } catch {
    try {
      localStorage.setItem(KEY, JSON.stringify(INITIAL_USERS));
    } catch {
      // ignora erro de armazenamento
    }
    return INITIAL_USERS;
  }
}

export function loginUser(username, password) {
  const users = getUsers();
  return users.find(
    (u) => u.username.toLowerCase() === username.trim().toLowerCase() && u.password === password
  ) || null;
}

export const authenticateUser = loginUser;

async function buildSupabaseSessionUser(authUser) {
  if (!authUser) return null;

  let profile = null;
  try {
    const { data } = await supabase
      .from('profiles')
      .select('id, email, full_name, city, role')
      .eq('id', authUser.id)
      .maybeSingle();
    profile = data || null;
  } catch {
    profile = null;
  }

  const normalizedRole = String(
    profile?.role || authUser.user_metadata?.role || 'master'
  ).toUpperCase();

  return {
    id: authUser.id,
    email: authUser.email || profile?.email || '',
    username: authUser.email || profile?.full_name || 'master',
    name: profile?.full_name || authUser.user_metadata?.full_name || authUser.email || 'Funcionário Master',
    city: profile?.city || authUser.user_metadata?.city || '',
    role: normalizedRole,
    route: normalizedRole === 'FUNCIONARIO' ? '/funcionario' : normalizedRole === 'CHEFE' ? '/chefe' : '/master',
    provider: 'supabase',
  };
}


export async function registerMasterAccount({ name, username, password, role = 'MASTER' }) {
  const cleanName = String(name || '').trim();
  const cleanUsername = String(username || '').trim();
  const cleanPassword = String(password || '');
  const normalizedRole = ['MASTER', 'CHEFE', 'FUNCIONARIO'].includes(String(role || '').toUpperCase())
    ? String(role).toUpperCase()
    : 'MASTER';

  if (!cleanUsername || !cleanPassword) {
    return { user: null, error: 'Informe usuário/e-mail e senha para criar o acesso.' };
  }
  if (cleanPassword.length < 3) {
    return { user: null, error: 'A senha deve ter pelo menos 3 caracteres.' };
  }

  const users = getUsers();
  const exists = users.some(
    (u) => String(u.username || '').toLowerCase() === cleanUsername.toLowerCase()
  );
  if (exists) {
    return { user: null, error: 'Este usuário já está cadastrado.' };
  }

  const route =
    normalizedRole === 'FUNCIONARIO'
      ? '/funcionario'
      : normalizedRole === 'CHEFE'
      ? '/chefe'
      : '/master';

  const displayName =
    cleanName ||
    cleanUsername
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/(^|\s)\S/g, (ch) => ch.toUpperCase());

  let supabaseUser = null;
  if (hasSupabaseConfig() && cleanUsername.includes('@')) {
    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanUsername,
        password: cleanPassword,
        options: {
          data: {
            full_name: displayName,
            role: normalizedRole.toLowerCase(),
          },
        },
      });
      if (error) {
        return { user: null, error: error.message || 'Falha ao cadastrar conta no Supabase.' };
      }
      supabaseUser = data?.user || null;
    } catch {
      // se falhar a rede/supabase, mantém cadastro local como contingência
    }
  }

  const newUser = {
    id: supabaseUser?.id || `u_${Date.now()}`,
    username: cleanUsername,
    password: cleanPassword,
    name: displayName,
    role: normalizedRole,
    route,
  };

  const updatedUsers = [...users, newUser];
  try {
    localStorage.setItem(KEY, JSON.stringify(updatedUsers));
  } catch {
    return { user: null, error: 'Não foi possível salvar o novo usuário no armazenamento local.' };
  }

  return {
    user: { ...newUser, provider: supabaseUser ? 'supabase' : 'local' },
    error: null,
  };
}


const RECOVERY_CODES_KEY = 'optiflow_recovery_codes_v1';

function readRecoveryCodes() {
  try {
    const raw = localStorage.getItem(RECOVERY_CODES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeRecoveryCodes(codes) {
  try {
    localStorage.setItem(RECOVERY_CODES_KEY, JSON.stringify(codes));
  } catch {
    // ignora falha de armazenamento local
  }
}

function generateSixDigitCode() {
  const num = Math.floor(100000 + Math.random() * 900000);
  return String(num);
}

export async function requestPasswordRecovery({ identifier, channel = 'email', phone = '' }) {
  const cleanId = String(identifier || '').trim();
  const cleanChannel = channel === 'whatsapp' ? 'whatsapp' : 'email';
  const cleanPhone = String(phone || '').replace(/[^0-9]+/g, '');
  if (!cleanId && cleanChannel === 'email') return { ok: false, error: 'Informe o usuário ou e-mail cadastrado para recuperar a senha.' };
  if (cleanChannel === 'whatsapp' && cleanPhone.length < 10) return { ok: false, error: 'Informe um número de WhatsApp válido com DDD (mínimo 10 dígitos).' };
  const users = getUsers();
  const matchedUser = cleanId ? users.find((u) => String(u.username || '').toLowerCase() === cleanId.toLowerCase()) : null;
  if (cleanChannel === 'whatsapp' && !matchedUser) return { ok: false, error: 'Informe o usuário da conta (ex: master) para vincular a recuperação por WhatsApp.' };
  if (cleanChannel === 'email' && hasSupabaseConfig() && cleanId.includes('@')) {
    try {
      const redirectTo = typeof window !== 'undefined' && window.location && window.location.origin ? window.location.origin : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(cleanId, redirectTo ? { redirectTo } : undefined);
      if (error) return { ok: false, error: error.message || 'Falha ao solicitar recuperação por e-mail.' };
      return { ok: true, channel: 'email', delivery: 'supabase_email', message: 'Solicitação de recuperação enviada para ' + cleanId + '. Verifique sua caixa de entrada e spam.' };
    } catch { return { ok: false, error: 'Não foi possível contatar o serviço de e-mail agora.' }; }
  }
  if (cleanChannel === 'email' && !matchedUser) return { ok: false, error: 'Nenhum usuário local encontrado com esse identificador.' };
  const targetKey = cleanChannel === 'whatsapp' ? 'wa:' + cleanPhone : 'user:' + matchedUser.username.toLowerCase();
  const otp = generateSixDigitCode();
  const expiresAt = Date.now() + 10 * 60 * 1000;
  const codes = readRecoveryCodes();
  codes[targetKey] = { code: otp, expiresAt, username: matchedUser ? matchedUser.username : (cleanId || null), phone: cleanPhone || null };
  writeRecoveryCodes(codes);
  if (cleanChannel === 'whatsapp') {
    const text = encodeURIComponent('OptiFlow FTTH - Código de recuperação de senha: ' + otp + ' (válido por 10 minutos).');
    const whatsappUrl = 'https://wa.me/' + cleanPhone + '?text=' + text;
    const webhookUrl = import.meta.env && import.meta.env.VITE_WHATSAPP_RECOVERY_WEBHOOK_URL;
    if (webhookUrl) {
      try {
        const resp = await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: cleanPhone, username: matchedUser.username, code: otp, expiresAt }) });
        if (resp.ok) return { ok: true, channel: 'whatsapp', delivery: 'webhook', whatsappUrl, message: 'Mensagem de recuperação enviada para o WhatsApp ' + cleanPhone + ' (válida por 10 min).' };
      } catch {}
    }
    return { ok: true, channel: 'whatsapp', delivery: 'local_manual', code: otp, whatsappUrl, message: 'Envio automático de WhatsApp não configurado. Código local ' + otp + ' gerado (válido por 10 min): abra o WhatsApp abaixo ou informe o código.' };
  }
  return { ok: true, channel: 'email', delivery: 'local_code', code: otp, message: 'Sem provedor de e-mail externo ativo: código local ' + otp + ' gerado para "' + matchedUser.username + '" (válido por 10 min).' };
}

export async function resetMasterPassword({ identifier, channel = 'email', phone = '', code = '', newPassword = '' }) {
  const cleanId = String(identifier || '').trim();
  const cleanChannel = channel === 'whatsapp' ? 'whatsapp' : 'email';
  const cleanPhone = String(phone || '').replace(/[^0-9]+/g, '');
  const cleanCode = String(code || '').trim();
  const cleanNewPwd = String(newPassword || '');
  if (cleanNewPwd.length < 3) return { ok: false, error: 'A nova senha deve ter pelo menos 3 caracteres.' };
  if (!cleanCode) return { ok: false, error: 'Informe o código de 6 dígitos para redefinir a senha.' };
  const users = getUsers();
  const matchedUser = cleanId ? users.find((u) => String(u.username || '').toLowerCase() === cleanId.toLowerCase()) : null;
  const targetKey = cleanChannel === 'whatsapp' ? 'wa:' + cleanPhone : matchedUser ? 'user:' + matchedUser.username.toLowerCase() : 'user:' + cleanId.toLowerCase();
  const codes = readRecoveryCodes();
  const entry = codes[targetKey];
  if (!entry || entry.code !== cleanCode) return { ok: false, error: 'Código de recuperação inválido.' };
  if (Date.now() > Number(entry.expiresAt || 0)) { delete codes[targetKey]; writeRecoveryCodes(codes); return { ok: false, error: 'Este código expirou. Solicite um novo código.' }; }
  const effectiveUsername = matchedUser ? matchedUser.username : entry.username;
  if (!effectiveUsername) return { ok: false, error: 'Informe o usuário da conta que terá a senha atualizada.' };
  const idx = users.findIndex((u) => String(u.username || '').toLowerCase() === String(effectiveUsername).toLowerCase());
  if (idx === -1) return { ok: false, error: 'Usuário não encontrado na base local.' };
  users[idx] = Object.assign({}, users[idx], { password: cleanNewPwd });
  try { localStorage.setItem(KEY, JSON.stringify(users)); } catch { return { ok: false, error: 'Não foi possível salvar a nova senha localmente.' }; }
  delete codes[targetKey];
  writeRecoveryCodes(codes);
  return { ok: true, username: users[idx].username, message: 'Senha redefinida para "' + users[idx].username + '". Agora você já pode entrar.' };
}

export async function signInMasterAccount(identifier, password) {
  const cleanId = String(identifier || '').trim();
  const cleanPwd = String(password || '');
  if (!cleanId || !cleanPwd) {
    return { user: null, error: 'Informe e-mail/usuário e senha.' };
  }

  if (hasSupabaseConfig() && cleanId.includes('@')) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanId,
      password: cleanPwd,
    });
    if (error || !data?.user) {
      return { user: null, error: error?.message || 'E-mail ou senha inválidos.' };
    }
    const masterUser = await buildSupabaseSessionUser(data.user);
    return { user: masterUser, error: null };
  }

  const localUser = authenticateUser(cleanId, cleanPwd);
  if (!localUser) {
    return { user: null, error: 'Usuário ou senha inválidos.' };
  }
  return { user: { ...localUser, provider: 'local' }, error: null };
}

export async function getActiveMasterSession() {
  if (hasSupabaseConfig()) {
    try {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.user) {
        return await buildSupabaseSessionUser(data.session.user);
      }
    } catch {
      // ignora erro de rede temporário e tenta sessão local se houver
    }
  }

  return parseStoredSession();
}

export async function signOutMasterAccount(currentUser) {
  localStorage.removeItem('optiflow_session_v1');
  if (hasSupabaseConfig() && currentUser?.provider === 'supabase') {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // garante saída limpa mesmo sem conexão
    }
  }
}

export function subscribeMasterAuthChanges(onSessionChange) {
  if (!hasSupabaseConfig() || typeof onSessionChange !== 'function') {
    return () => {};
  }

  const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === 'SIGNED_OUT' || !session?.user) {
      onSessionChange(null, event);
      return;
    }
    const masterUser = await buildSupabaseSessionUser(session.user);
    onSessionChange(masterUser, event);
  });

  return () => {
    data?.subscription?.unsubscribe();
  };
}
