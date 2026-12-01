const bcrypt = require('bcryptjs');
const authService = require('../services/authService');
const authRepo = require('../db/authRepo');
const { ok, fail } = require('../utils/apiResponse');
const { REFRESH_COOKIE_NAME, refreshCookieOptions } = require('../utils/jwt');
const { logActivity } = require('../utils/activityLogger');

function setRefreshCookie(res, refreshToken) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions);
}

function authFail(req, res, status, message, code, details) {
  if (req.get('X-Client-Silent-Auth') === '1') {
    return res.status(200).json({
      success: false,
      status,
      error: { message, code, details },
    });
  }
  return fail(res, status, message, code, details);
}

async function register(req, res, next) {
  try {
    const { username, email, password, displayName } = req.body;
    const { user, role, accessToken, refreshToken } = await authService.register({ username, email, password, displayName });

    setRefreshCookie(res, refreshToken);
    await logActivity({ userId: user.User_ID, action: 'register', entityType: 'User', entityId: user.User_ID, ip: req.ip });

    return ok(res, { user, accessToken, role }, undefined, 201);
  } catch (err) {
    if (err.status) return authFail(req, res, err.status, err.message, err.code);
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    const { user, role, accessToken, refreshToken } = await authService.login({ username, password });

    setRefreshCookie(res, refreshToken);
    await logActivity({ userId: user.User_ID, action: 'login', entityType: 'User', entityId: user.User_ID, ip: req.ip });

    return ok(res, { user, accessToken, role });
  } catch (err) {
    if (err.status) return authFail(req, res, err.status, err.message, err.code);
    return next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME];
    const { user, role, accessToken, refreshToken } = await authService.refresh(token);
    setRefreshCookie(res, refreshToken);
    return ok(res, { authenticated: true, accessToken, role, user });
  } catch (err) {
    if (err.status) {
      if (req.get('X-Client-Silent-Auth') === '1') {
        res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
        return ok(res, { authenticated: false, accessToken: null, role: 'guest', user: null });
      }
      return fail(res, err.status, err.message, err.code);
    }
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    if (req.user) {
      await logActivity({ userId: req.user.User_ID, action: 'logout', entityType: 'User', entityId: req.user.User_ID, ip: req.ip });
    }
    return ok(res, { message: 'Выход выполнен' });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res) {
  return ok(res, { user: req.user, role: req.userRole });
}

async function updateProfile(req, res, next) {
  try {
    const { displayName, bio, avatarUrl, beltTitle, beltColor, beltStripes, karateStyle, dojoRank } = req.body;
    const parsedStripes =
      beltStripes !== undefined && beltStripes !== null && beltStripes !== ''
        ? Math.max(0, Math.min(10, parseInt(beltStripes, 10) || 0))
        : undefined;
    const row = await authRepo.updateProfile(req.user.User_ID, {
      displayName: displayName !== undefined ? String(displayName).slice(0, 100) : undefined,
      bio: bio !== undefined ? String(bio).slice(0, 4000) : undefined,
      avatarUrl: avatarUrl !== undefined ? String(avatarUrl).slice(0, 500) : undefined,
      beltTitle: beltTitle !== undefined ? String(beltTitle).slice(0, 100) : undefined,
      beltColor: beltColor !== undefined ? String(beltColor).slice(0, 20) : undefined,
      beltStripes: parsedStripes,
      karateStyle: karateStyle !== undefined ? String(karateStyle).slice(0, 100) : undefined,
      dojoRank: dojoRank !== undefined ? String(dojoRank).slice(0, 100) : undefined,
    });
    return ok(res, { user: authRepo.toSafeUser(row) });
  } catch (err) {
    if (err.status) return fail(res, err.status, err.message, err.code);
    return next(err);
  }
}

async function uploadAvatar(req, res, next) {
  try {
    if (!req.file) {
      return fail(res, 400, 'Файл изображения не был загружен', 'NO_FILE');
    }
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    const row = await authRepo.updateProfile(req.user.User_ID, { avatarUrl });
    await logActivity({
      userId: req.user.User_ID,
      action: 'upload_avatar',
      entityType: 'User',
      entityId: req.user.User_ID,
      ip: req.ip,
    });
    return ok(res, {
      user: authRepo.toSafeUser(row),
      avatarUrl,
      message: 'Аватар успешно загружен',
    });
  } catch (err) {
    if (err.status) return fail(res, err.status, err.message, err.code);
    return next(err);
  }
}

async function deleteAccount(req, res, next) {
  try {
    const { password } = req.body;
    // Пароль всё ещё нужно сверить — для этого достаём хеш через ту же процедуру,
    // что и логин; хеш никогда не покидает этот контроллер.
    const row = await authRepo.getById(req.user.User_ID);
    const match = await bcrypt.compare(password || '', row.Password_Hash);
    if (!match) return authFail(req, res, 401, 'Неверный пароль', 'INVALID_PASSWORD');

    await logActivity({ userId: row.User_ID, action: 'delete_account', entityType: 'User', entityId: row.User_ID, ip: req.ip });
    await authRepo.deleteAccount(row.User_ID);

    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    return ok(res, { message: 'Аккаунт удалён' });
  } catch (err) {
    if (err.status) return fail(res, err.status, err.message, err.code);
    return next(err);
  }
}

module.exports = { register, login, refresh, logout, me, updateProfile, uploadAvatar, deleteAccount };
