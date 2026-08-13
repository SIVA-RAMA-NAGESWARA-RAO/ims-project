const jwt = require('jsonwebtoken');

// Short-lived access token, kept in memory on the client (never localStorage).
const generateAccessToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  });

// Long-lived refresh token, set as an httpOnly cookie. Carries tokenVersion
// so "logout from all devices" can invalidate every outstanding refresh
// token for a user without a server-side revocation list.
const generateRefreshToken = (user) =>
  jwt.sign({ id: user._id, tokenVersion: user.tokenVersion }, process.env.REFRESH_TOKEN_SECRET, {
    expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '30d',
  });

const verifyRefreshToken = (token) => jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);

const REFRESH_COOKIE_NAME = process.env.REFRESH_COOKIE_NAME || 'ims_refresh';

const refreshCookieOptions = () => {
  const isProd = process.env.NODE_ENV === 'production';
  // Cross-site means frontend and backend live on different registrable
  // domains (e.g. two separate Vercel projects) — that requires
  // SameSite=None, and SameSite=None is only ever honored by browsers when
  // Secure is also set, in every environment, no exceptions. Same-site local
  // dev (frontend/backend both on localhost, different ports) doesn't need
  // any of that: SameSite=Lax cookies flow between same-site ports without
  // requiring HTTPS, which is the simpler, more reliable default for local
  // development. COOKIE_CROSS_SITE lets either behavior be forced explicitly
  // (e.g. if backend and frontend are deployed to the same Vercel project,
  // 'lax' is sufficient and can be kept even in production).
  const crossSite = process.env.COOKIE_CROSS_SITE === 'true' || (isProd && process.env.COOKIE_CROSS_SITE !== 'false');
  return {
    httpOnly: true,
    secure: crossSite,
    sameSite: crossSite ? 'none' : 'lax',
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days; keep in sync with REFRESH_TOKEN_EXPIRES_IN
  };
};

const setRefreshCookie = (res, token) => {
  res.cookie(REFRESH_COOKIE_NAME, token, refreshCookieOptions());
};

const clearRefreshCookie = (res) => {
  res.clearCookie(REFRESH_COOKIE_NAME, { ...refreshCookieOptions(), maxAge: undefined });
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  setRefreshCookie,
  clearRefreshCookie,
  REFRESH_COOKIE_NAME,
};
