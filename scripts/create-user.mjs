#!/usr/bin/env node
/**
 * Creates one MAS account: Supabase auth user + profile + username mapping.
 *
 *   MAS_USER_PASSWORD='...' node scripts/create-user.mjs \
 *     --username ahmed --name "أحمد عبد العزيز" --role super_admin
 *
 * The password is read from MAS_USER_PASSWORD (or --password-stdin) and is
 * never printed, logged or written to disk. Every account starts with
 * must_change_password = true.
 */
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const INTERNAL_DOMAIN = 'users.markidea.local';

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    try {
      const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
      for (const line of text.split('\n')) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (!match) continue;
        const [, key, raw] = match;
        if (process.env[key] !== undefined) continue;
        process.env[key] = raw.replace(/^["']|["']$/g, '');
      }
      break;
    } catch {
      /* file absent: rely on the real environment */
    }
  }
}

function args() {
  const out = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith('--')) continue;
    const key = argv[i].slice(2);
    if (key === 'password-stdin') {
      out[key] = true;
      continue;
    }
    out[key] = argv[i + 1];
    i += 1;
  }
  return out;
}

async function readPassword(options) {
  if (process.env.MAS_USER_PASSWORD) return process.env.MAS_USER_PASSWORD;
  if (options['password-stdin']) {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    return Buffer.concat(chunks).toString('utf8').trim();
  }
  throw new Error('Provide the password in MAS_USER_PASSWORD or with --password-stdin.');
}

async function main() {
  loadEnv();
  const options = args();
  const username = String(options.username || '').trim().toLowerCase();
  const fullName = String(options.name || '').trim();
  const role = String(options.role || 'employee').trim();

  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    throw new Error('username must be 3-32 characters: a-z 0-9 . _ -');
  }
  if (!fullName) throw new Error('--name is required');

  const password = await readPassword(options);
  if (!password || password.length < 12) {
    throw new Error('The password must be at least 12 characters.');
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.');
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const authEmail = `${username}@${INTERNAL_DOMAIN}`;

  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email: authEmail,
    password,
    email_confirm: true,
    user_metadata: { username, full_name: fullName }
  });
  if (authError) throw authError;

  const { data: profileId, error: profileError } = await admin.rpc('svc_create_user', {
    p_id: created.user.id,
    p_username: username,
    p_auth_email: authEmail,
    p_full_name: fullName,
    p_role_key: role,
    p_department_id: options.department || null,
    p_job_title_id: options['job-title'] || null,
    p_team_leader_id: options['team-leader'] || null,
    p_email: options.email || null,
    p_phone: options.phone || null,
    p_joined_on: options['joined-on'] || new Date().toISOString().slice(0, 10)
  });

  if (profileError) {
    // Do not leave an auth user without a profile behind.
    await admin.auth.admin.deleteUser(created.user.id);
    throw profileError;
  }

  console.log(JSON.stringify({ created: true, user_id: profileId, username, role }, null, 2));
}

main().catch((error) => {
  console.error('create-user failed:', error.message ?? error);
  process.exit(1);
});
