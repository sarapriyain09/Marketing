import { queryOne, runStatement } from '@/lib/db-client';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { isDemoMode } from './app-mode';

export async function seedUsers() {
  const existing = await queryOne('SELECT id FROM users WHERE email = ?', ['admin@velynxia.com']);
  if (existing) return;

  const hash = await bcrypt.hash('Splendid2024!', 12);
  const uuid = randomUUID();
  const legacyId = `usr_${uuid.replace(/-/g, '').slice(0, 24)}`;
  await runStatement(`
    INSERT INTO users (id_text_legacy, uuid, name, email, "passwordHash", role, "createdAt", "updatedAt")
    VALUES (?, ?, ?, ?, ?, ?, now(), now())
  `, [legacyId, uuid, 'Admin', 'admin@velynxia.com', hash, 'ADMIN']);

  console.log('✓ Default admin user created: admin@velynxia.com / Splendid2024!');
}

export async function verifyUser(email: string, password: string) {
  const user = await queryOne('SELECT id, name, email, "passwordHash", role FROM users WHERE email = ?', [email]) as { id: number; name: string; email: string; passwordHash: string; role: string } | undefined;
  if (!user) return null;
  const normalizedRole = (user.role || '').toLowerCase();
  if (isDemoMode() && normalizedRole !== 'admin') return null;
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return null;
  return { id: user.id, name: user.name, email: user.email, role: normalizedRole };
}
