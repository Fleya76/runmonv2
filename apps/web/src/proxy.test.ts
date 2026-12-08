import { SESSION_COOKIE_NAME } from '@runmon/contracts';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { proxy } from './proxy';

function request(path: string, withSession = false) {
  const req = new NextRequest(new URL(path, 'http://web.test'));
  if (withSession) req.cookies.set(SESSION_COOKIE_NAME, 'token');
  return req;
}

describe('proxy', () => {
  it('serves the public landing page on / without a session', () => {
    const res = proxy(request('/'));
    expect(res.headers.get('x-middleware-rewrite')).toBe('http://web.test/bienvenue');
  });

  it('lets / through to the signed-in home with a session', () => {
    const res = proxy(request('/', true));
    expect(res.headers.get('x-middleware-rewrite')).toBeNull();
    expect(res.headers.get('location')).toBeNull();
  });

  it('still redirects protected pages to login without a session', () => {
    const res = proxy(request('/projects'));
    expect(res.headers.get('location')).toBe('http://web.test/login?next=%2Fprojects');
  });

  it('keeps the landing page public', () => {
    const res = proxy(request('/bienvenue'));
    expect(res.headers.get('location')).toBeNull();
  });
});
