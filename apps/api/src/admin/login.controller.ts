import { Body, Controller, ForbiddenException, Get, Inject, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { listSlugs, loadCafe, photosDir } from '../cafes/cafe-store.js';
import { AppConfig, CONFIG } from '../config.js';
import { isCrossSite } from '../visits/visits.controller.js';
import { ADMIN_COOKIE, AdminAuthService, FORM_PAGE, SESSION_MS, sessionToken } from './admin-auth.js';
import { renderLogin } from './login.view.js';

@Controller('admin')
@Throttle({ default: { limit: 30, ttl: 60_000 } })
export class LoginController {
  constructor(
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly auth: AdminAuthService,
  ) {}

  @Get('masuk')
  page(@Req() req: Request, @Res() res: Response) {
    if (this.auth.valid(sessionToken(req))) return res.redirect(303, '/admin');
    this.send(res, 200);
  }

  @Post('masuk')
  login(@Body() body: { password?: unknown } | undefined, @Req() req: Request, @Res() res: Response) {
    if (isCrossSite(req)) throw new ForbiddenException();
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!password) return this.send(res, 400, 'Isi password dulu.');
    // Same client key as the throttler (see app.module.ts).
    const result = this.auth.login(String(req.headers['cf-connecting-ip'] ?? req.ip), password);
    if ('refused' in result) {
      return result.refused === 'locked' ? this.send(res, 429, 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.') : this.send(res, 401, 'Password salah.');
    }
    res
      .cookie(ADMIN_COOKIE, result.token, { httpOnly: true, sameSite: 'lax', secure: this.config.publicUrl?.startsWith('https://') ?? false, path: '/admin', maxAge: SESSION_MS })
      .redirect(303, '/admin');
  }

  @Post('keluar')
  logout(@Req() req: Request, @Res() res: Response) {
    if (isCrossSite(req)) throw new ForbiddenException();
    const token = sessionToken(req);
    if (token) this.auth.logout(token);
    res.clearCookie(ADMIN_COOKIE, { path: '/admin' }).redirect(303, '/admin/masuk');
  }

  private send(res: Response, status: number, error?: string) {
    res.status(status).set(FORM_PAGE).type('html').send(renderLogin(this.photo(), error));
  }

  /** A photo of the first public demo. Prospects' own photos (pitch: true) stay off a page anyone can open. */
  private photo(): string | null {
    for (const slug of listSlugs(this.config.contentDir)) {
      const loaded = loadCafe(this.config.contentDir, slug);
      if (!loaded?.ok || loaded.cafe.pitch) continue;
      const { hero } = loaded.cafe.photos;
      if (existsSync(join(photosDir(this.config.contentDir, slug), hero))) return `/media/${slug}/${hero}`;
    }
    return null;
  }
}
