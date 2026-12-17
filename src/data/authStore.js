import { supabase } from '../lib/supabase.js';

export const INITIAL_USERS = [
  { id: 'u1', username: 'master', password: '123', name: 'Diretor Master', role: 'MASTER', route: '/master' },
  { id: 'u3', username: 'secundario', password: '123', name: 'Usuário secundário', role: 'SECUNDARIO', route: '/secundario' },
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
    const merged = [...parsed];
    for (const def of INITIAL_USERS) {
      const idx = merged.findIndex((u) => String(u.username || "").toLowerCase() === def.username.toLowerCase());
      if (idx === -1) merged.push(def);
    }
    try { localStorage.setItem(KEY, JSON.stringify(merged)); } catch {}
    return merged;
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
    (u) => String(u.username || '').toLowerCase() === String(username || '').trim().toLowerCase() && u.password === password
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
    route: normalizedRole === 'SECUNDARIO' ? '/secundario' : '/master',
    provider: 'supabase',
  };
}

const RECOVERY_QUESTIONS = [
  "Qual foi o nome do seu primeiro cachorro ou animal de estimação?",
  "Qual foi o nome do seu professor ou professora da primeira série?",
  "Qual foi o nome da sua primeira escola ou da rua onde você cresceu?",
  "Qual foi o apelido que você ganhou na infância ou na escola?",
  "Qual foi o seu primeiro emprego ou o nome do seu primeiro chefe/colega de trabalho?",
];

function normalizeAnswer(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function getRecoveryQuestions() {
  return [...RECOVERY_QUESTIONS];
}

export function getUserRecoveryQuestion(identifier) {
  const cleanId = String(identifier || "").trim().toLowerCase();
  if (!cleanId) {
    return { ok: false, error: "Informe o usuário ou login para carregar a pergunta." };
  }
  const users = getUsers();
  const matched = users.find((u) => {
    const uName = String(u.username || "").toLowerCase();
    const uEmail = String(u.email || "").toLowerCase();
    return uName === cleanId || (uEmail && uEmail === cleanId);
  });
  if (!matched) {
    return { ok: false, error: "Usuário não encontrado." };
  }
  const hasSavedQuestion =
    Boolean(String(matched.recoveryQuestion || "").trim()) ||
    (Number.isInteger(matched.recoveryQuestionIndex) &&
      matched.recoveryQuestionIndex >= 0 &&
      matched.recoveryQuestionIndex < RECOVERY_QUESTIONS.length &&
      Boolean(String(matched.recoveryAnswerNormalized || "").trim()));

  if (!hasSavedQuestion) {
    return {
      ok: false,
      error: "Esta conta ainda não tem uma pergunta de recuperação registrada. Vá em Criar conta para registrar sua pergunta e resposta.",
    };
  }

  const questionIndex = Number.isInteger(matched.recoveryQuestionIndex)
    ? matched.recoveryQuestionIndex
    : RECOVERY_QUESTIONS.indexOf(matched.recoveryQuestion);
  const question =
    String(matched.recoveryQuestion || "").trim() ||
    RECOVERY_QUESTIONS[questionIndex];

  return {
    ok: true,
    username: matched.username,
    questionIndex,
    question,
  };
}

export async function registerMasterAccount({
  name = "",
  username,
  email = "",
  whatsapp = "",
  password,
  role = "MASTER",
  recoveryQuestionIndex = 0,
  recoveryAnswer = "",
}) {
  const cleanName = String(name || "").trim();
  const cleanUsername = String(username || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanWhatsapp = String(whatsapp || "").trim();
  const cleanPassword = String(password || "");
  const normalizedRole = String(role || "MASTER").toUpperCase();
  const validQuestionIndex =
    Number.isInteger(Number(recoveryQuestionIndex)) &&
    Number(recoveryQuestionIndex) >= 0 &&
    Number(recoveryQuestionIndex) < RECOVERY_QUESTIONS.length
      ? Number(recoveryQuestionIndex)
      : 0;
  const normalizedAnswer = normalizeAnswer(recoveryAnswer);

  if (!cleanUsername) {
    return { user: null, error: "Informe um usuário para a conta." };
  }
  if (cleanPassword.length < 3) {
    return { user: null, error: "A senha deve ter pelo menos 3 caracteres." };
  }
  if (!normalizedAnswer) {
    return { user: null, error: "Escolha uma pergunta e digite a sua resposta de recuperação." };
  }

  const users = getUsers();
  const existingIdx = users.findIndex(
    (u) => String(u.username || "").toLowerCase() === cleanUsername.toLowerCase()
  );
  const existingUser = existingIdx >= 0 ? users[existingIdx] : null;

  const route =
    normalizedRole === "SECUNDARIO"
      ? "/secundario"
      : "/master";

  const displayName =
    cleanName ||
    existingUser?.name ||
    cleanUsername
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .replace(/(^|\s)\S/g, (ch) => ch.toUpperCase());

  const recoveryQuestion = RECOVERY_QUESTIONS[validQuestionIndex];

  let supabaseUser = null;
  if (hasSupabaseConfig() && cleanEmail) {
    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: cleanPassword,
        options: {
          data: {
            full_name: displayName,
            role: normalizedRole.toLowerCase(),
            whatsapp: cleanWhatsapp || null,
            recovery_question: recoveryQuestion,
          },
        },
      });
      if (error) {
        return { user: null, error: error.message || "Falha ao cadastrar conta no Supabase." };
      }
      supabaseUser = data?.user || null;
    } catch {
      // contingência local se rede/supabase falhar
    }
  }

  const savedUser = {
    id: existingUser?.id || supabaseUser?.id || `u_${Date.now()}`,
    username: existingUser?.username || cleanUsername,
    email: existingUser?.email || cleanEmail || "",
    whatsapp: existingUser?.whatsapp || cleanWhatsapp || "",
    password: cleanPassword,
    name: displayName,
    role: normalizedRole,
    route,
    recoveryQuestionIndex: validQuestionIndex,
    recoveryQuestion,
    recoveryAnswerNormalized: normalizedAnswer,
  };

  const updatedUsers =
    existingIdx >= 0
      ? users.map((u, i) => (i === existingIdx ? savedUser : u))
      : [...users, savedUser];

  try {
    localStorage.setItem(KEY, JSON.stringify(updatedUsers));
  } catch {
    return { user: null, error: "Não foi possível salvar o usuário no armazenamento local." };
  }

  return {
    user: { ...savedUser, provider: supabaseUser ? "supabase" : "local" },
    error: null,
  };
}

export async function requestPasswordRecovery({ identifier }) {
  const lookup = getUserRecoveryQuestion(identifier);
  if (!lookup.ok) {
    return { ok: false, error: lookup.error };
  }
  return {
    ok: true,
    username: lookup.username,
    questionIndex: lookup.questionIndex,
    question: lookup.question,
    message: "Pergunta carregada. Responda corretamente e informe sua nova senha.",
  };
}

export async function resetMasterPassword({ identifier, answer = "", newPassword = "" }) {
  const cleanId = String(identifier || "").trim().toLowerCase();
  const cleanAnswer = normalizeAnswer(answer);
  const cleanNewPwd = String(newPassword || "");

  if (!cleanId) {
    return { ok: false, error: "Informe o usuário ou login da conta." };
  }
  if (!cleanAnswer) {
    return { ok: false, error: "Digite a resposta da pergunta escolhida para recuperar a conta." };
  }
  if (cleanNewPwd.length < 3) {
    return { ok: false, error: "A nova senha deve ter pelo menos 3 caracteres." };
  }

  const users = getUsers();
  const idx = users.findIndex((u) => {
    const uName = String(u.username || "").toLowerCase();
    const uEmail = String(u.email || "").toLowerCase();
    return uName === cleanId || (uEmail && uEmail === cleanId);
  });
  if (idx === -1) {
    return { ok: false, error: "Usuário não encontrado na base local." };
  }

  const expectedAnswer = String(users[idx].recoveryAnswerNormalized || "");
  if (!expectedAnswer || cleanAnswer !== expectedAnswer) {
    return { ok: false, error: "Resposta incorreta para a pergunta escolhida." };
  }

  users[idx] = { ...users[idx], password: cleanNewPwd };
  try {
    localStorage.setItem(KEY, JSON.stringify(users));
  } catch {
    return { ok: false, error: "Não foi possível salvar a nova senha localmente." };
  }

  return {
    ok: true,
    username: users[idx].username,
    message: `Senha redefinida para "${users[idx].username}". Agora você já pode entrar.`,
  };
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
      return { user: null, error: error?.message || 'Credenciais inválidas no Supabase.' };
    }
    const supaUser = await buildSupabaseSessionUser(data.user);
    try {
      localStorage.setItem('optiflow_session_v1', JSON.stringify(supaUser));
    } catch {
      // ignora falha de armazenamento local
    }
    return { user: supaUser, error: null };
  }

  const localUser = loginUser(cleanId, cleanPwd);
  if (!localUser) {
    return { user: null, error: 'Usuário ou senha inválidos.' };
  }
  const sessionUser = { ...localUser, provider: 'local' };
  try {
    localStorage.setItem('optiflow_session_v1', JSON.stringify(sessionUser));
  } catch {
    // ignora falha de armazenamento local
  }
  return { user: sessionUser, error: null };
}

export const signInWithMasterPassword = signInMasterAccount;

export async function signOutMasterAccount() {
  try {
    localStorage.removeItem('optiflow_session_v1');
  } catch {
    // ignora falha de armazenamento
  }
  if (hasSupabaseConfig()) {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignora erro de rede ao sair
    }
  }
}

export async function getCurrentMasterSession() {
  if (hasSupabaseConfig()) {
    try {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.user) {
        const supaUser = await buildSupabaseSessionUser(data.session.user);
        try {
          localStorage.setItem('optiflow_session_v1', JSON.stringify(supaUser));
        } catch {
          // ignora falha de armazenamento
        }
        return supaUser;
      }
    } catch {
      // fallback para sessão local
    }
  }
  return parseStoredSession();
}

export async function getActiveMasterSession() {
  return getCurrentMasterSession();
}

export function subscribeMasterAuthChanges(callback) {
  if (typeof callback !== "function") return () => {};

  const onStorage = (event) => {
    if (!event || event.key === "optiflow_session_v1" || event.key === KEY) {
      callback(parseStoredSession());
    }
  };

  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("storage", onStorage);
  }

  let authSubscription = null;
  if (hasSupabaseConfig() && supabase?.auth?.onAuthStateChange) {
    try {
      const { data } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (session?.user) {
          const supaUser = await buildSupabaseSessionUser(session.user);
          callback(supaUser);
        } else {
          callback(parseStoredSession());
        }
      });
      authSubscription = data?.subscription || null;
    } catch {
      // ignora erro de assinatura no modo local
    }
  }

  return () => {
    if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
      window.removeEventListener("storage", onStorage);
    }
    try {
      authSubscription?.unsubscribe?.();
    } catch {
      // ignora erro ao cancelar assinatura
    }
  };
}
