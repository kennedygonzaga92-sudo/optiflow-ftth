import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('data:text/javascript,' + encodeURIComponent("import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; export async function resolve(s, c, next) { if (s.indexOf('lib/supabase') !== -1) { return { url: 'data:text/javascript,' + encodeURIComponent('export const supabase = null; export function hasSupabaseConfig() { return false; }'), shortCircuit: true }; } try { return await next(s, c); } catch (e) { if (e && e.code === 'ERR_MODULE_NOT_FOUND' && (s.startsWith('./') || s.startsWith('../')) && s.indexOf('.js', s.length - 3) === -1 && c && c.parentURL) { const p = fileURLToPath(new URL(s + '.js', c.parentURL)); if (fs.existsSync(p)) return next(s + '.js', c); } throw e; } }"));

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear() };

const { getUsers, loginUser, registerMasterAccount, requestPasswordRecovery, resetMasterPassword } = await import('./authStore.js');

test('registerMasterAccount cria usuario e bloqueia duplicado', async () => {
  mem.clear();
  const ok = await registerMasterAccount({ name: 'Operador', username: 'op.teste', password: '123', role: 'CHEFE' });
  assert.equal(ok.error, null);
  assert.equal(ok.user && ok.user.username, 'op.teste');
  assert.equal(ok.user && ok.user.route, '/chefe');
  const dup = await registerMasterAccount({ username: 'OP.TESTE', password: '456' });
  assert.equal(dup.user, null);
  const logged = loginUser('op.teste', '123');
  assert.equal(logged && logged.username, 'op.teste');
  assert.ok(getUsers().some(u => u.username === 'op.teste'));
});

test('requestPasswordRecovery e resetMasterPassword por email e whatsapp', async () => {
  mem.clear();
  const em = await requestPasswordRecovery({ identifier: 'master', channel: 'email' });
  assert.equal(em.ok, true);
  assert.match(em.code || '', /^[0-9]{6}$/);
  assert.equal((await resetMasterPassword({ identifier: 'master', channel: 'email', code: '000000', newPassword: '999' })).ok, false);
  assert.equal((await resetMasterPassword({ identifier: 'master', channel: 'email', code: em.code, newPassword: 'pwd1' })).ok, true);
  const l1 = loginUser('master', 'pwd1');
  assert.equal(l1 && l1.username, 'master');
  const wa = await requestPasswordRecovery({ identifier: 'master', channel: 'whatsapp', phone: '(35) 99999-8888' });
  assert.equal(wa.ok, true);
  assert.ok(String(wa.whatsappUrl || '').indexOf('https://wa.me/35999998888?text=') === 0);
  assert.equal((await resetMasterPassword({ identifier: 'master', channel: 'whatsapp', phone: '35999998888', code: wa.code, newPassword: 'pwd2' })).ok, true);
  const l2 = loginUser('master', 'pwd2');
  assert.equal(l2 && l2.username, 'master');
});
