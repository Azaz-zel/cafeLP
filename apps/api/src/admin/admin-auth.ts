import { CanActivate, ExecutionContext, Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type { Request, Response } from 'express';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { AppConfig, CONFIG } from '../config.js';

const digest = (s: string) => createHash('sha256').update(s).digest();

export const ADMIN_COOKIE = 'cl_admin';
export const SESSION_MS = 7 * 24 * 3600 * 1000;
export const FAIL_LIMIT = 10;
const FAIL_WINDOW_MS = 15 * 60_000;

/** For pages with a form. Under helmet's `no-referrer` a browser posts them with `Origin: null`, which isCrossSite refuses. */
export const FORM_PAGE = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'same-origin' };

export const sessionToken = (req: Request): string | null => new RegExp(`(?:^|;\\s*)${ADMIN_COOKIE}=([\\w-]+)`).exec(req.headers.cookie ?? '')?.[1] ?? null;

@Injectable()
export class AdminAuthService implements OnModuleDestroy {
  private readonly logger = new Logger(AdminAuthService.name);
  private readonly db: DatabaseSync;
  // shortcut: in-memory and per process, so it resets on restart; fine for one container.
  private readonly failures = new Map<string, { count: number; resetAt: number }>();

  constructor(@Inject(CONFIG) private readonly config: AppConfig) {
    mkdirSync(config.dataDir, { recursive: true });
    this.db = new DatabaseSync(join(config.dataDir, 'admin.db'));
    this.db.exec('CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)');
  }

  /** A session token, or why there is none. Only the token's hash is stored. */
  login(client: string, password: string, now = Date.now()): { token: string } | { refused: 'wrong' | 'locked' } {
    const seen = this.failures.get(client);
    if (seen && seen.resetAt > now && seen.count >= FAIL_LIMIT) return { refused: 'locked' };
    const expected = this.config.adminPassword;
    if (!expected) this.logger.warn('ADMIN_PASSWORD belum di-set, /admin selalu ditolak');
    // Compare fixed-length digests so neither length nor content leaks through timing.
    if (!expected || !timingSafeEqual(digest(password), digest(expected))) {
      const count = seen && seen.resetAt > now ? seen.count + 1 : 1;
      this.failures.set(client, { count, resetAt: seen && seen.resetAt > now ? seen.resetAt : now + FAIL_WINDOW_MS });
      if (this.failures.size > 1000) for (const [k, v] of this.failures) if (v.resetAt <= now) this.failures.delete(k);
      this.logger.warn(`Password admin salah dari ${client} (${count}/${FAIL_LIMIT} dalam 15 menit)`);
      return { refused: 'wrong' };
    }
    this.failures.delete(client);
    const token = randomBytes(32).toString('base64url');
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
    this.db.prepare('INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)').run(this.hash(token), now + SESSION_MS);
    return { token };
  }

  valid(token: string | null, now = Date.now()): boolean {
    if (!token || !this.config.adminPassword) return false;
    return !!this.db.prepare('SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?').get(this.hash(token), now);
  }

  logout(token: string) {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(this.hash(token));
  }

  // The password is part of the hash, so changing it in .env ends every session.
  private hash(token: string) {
    return digest(`${token}.${this.config.adminPassword}`).toString('hex');
  }

  onModuleDestroy() {
    this.db.close();
  }
}

/** Sends anyone without a session to the login page. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AdminAuthService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const http = ctx.switchToHttp();
    if (this.auth.valid(sessionToken(http.getRequest<Request>()))) return true;
    http.getResponse<Response>().set('Cache-Control', 'no-store').redirect(303, '/admin/masuk');
    return false;
  }
}
