export const INITIAL_USERS = [
  { id: 'u1', username: 'master', password: '123', name: 'Diretor Master', role: 'MASTER', route: '/master' },
  { id: 'u2', username: 'chefe', password: '123', name: 'Chefe de Operacoes', role: 'CHEFE', route: '/chefe' },
  { id: 'u3', username: 'funcionario', password: '123', name: 'Tecnico de Campo', role: 'FUNCIONARIO', route: '/funcionario' },
];

const KEY = 'optiflow_users_v1';

export function getUsers() {
  const raw = localStorage.getItem(KEY);
  if (!raw) {
    localStorage.setItem(KEY, JSON.stringify(INITIAL_USERS));
    return INITIAL_USERS;
  }
  return JSON.parse(raw);
}

export function loginUser(username, password) {
  const users = getUsers();
  return users.find(
    (u) => u.username.toLowerCase() === username.trim().toLowerCase() && u.password === password
  ) || null;
}

export const authenticateUser = loginUser;
