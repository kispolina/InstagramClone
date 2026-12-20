import {api, saveTokens, clearTokens, getRefreshToken} from './api';
import {createPost} from './postUpload';

export {createPost};

// Тимчасовий нікнейм: бекенд вимагає username під час реєстрації, а в макеті
// нікнейм обирається вже після коду. Справжній зберігаємо через updateProfile.
export const TEMP_PREFIX = 'yuno_';
export const isTempUsername = name => !!name && name.startsWith(TEMP_PREFIX);
const tempUsername = () => TEMP_PREFIX + Math.random().toString(36).slice(2, 12).padEnd(10, '0');

async function authenticate(path, body) {
  const res = await api(path, {method: 'POST', body, auth: false});
  await saveTokens(res.data);
  return res.data.user;
}

export const login = (email, password) => authenticate('/auth/login', {login: email.trim(), password});

export const register = (email, password) =>
  authenticate('/auth/register', {email: email.trim(), username: tempUsername(), displayName: 'YUNO', password});

// Код із листа (6 цифр). Потрібен вхід: сервер перевіряє код для поточного користувача.
export const confirmEmail = code => api('/auth/confirm-email', {method: 'POST', body: {code}});
export const resendConfirmation = () => api('/auth/resend-confirmation', {method: 'POST'});

export const forgotPassword = email => api('/auth/forgot-password', {method: 'POST', body: {email: email.trim()}, auth: false});
export const resetPassword = (email, code, newPassword) =>
  api('/auth/reset-password', {method: 'POST', body: {email: email.trim(), code, newPassword}, auth: false});

export async function updateProfile(user, nickname) {
  const res = await api('/users/me', {
    method: 'PUT',
    body: {
      username: nickname,
      displayName: nickname,
      bio: user.bio ?? null,
      websiteUrl: user.websiteUrl ?? null,
      isPrivate: !!user.isPrivate,
    },
  });
  return res.data;
}

export async function loadProfile() {
  return (await api('/users/me')).data;
}

export async function searchUsers(query, limit = 20) {
  const params = new URLSearchParams({query: query.trim(), limit: String(limit)});
  if (!query.trim()) return [];
  const data = (await api(`/users/search?${params.toString()}`)).data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.users)) return data.users;
  return [];
}

export async function loadPublicProfile(username) {
  return (await api(`/users/${encodeURIComponent(username)}`)).data;
}

// { items: Post[], nextCursor: string | null }
export async function loadFeed(cursor = null, limit = 10) {
  const params = new URLSearchParams();
  if (cursor) params.append('cursor', cursor);
  params.append('limit', String(limit));
  return (await api(`/feed?${params.toString()}`)).data;
}

export async function loadReels(cursor = null, limit = 10) {
  const params = new URLSearchParams();
  if (cursor) params.append('cursor', cursor);
  params.append('limit', String(limit));
  return (await api(`/reels?${params.toString()}`)).data;
}

export async function loadUserPosts(username, cursor = null, limit = 30) {
  const params = new URLSearchParams();
  if (cursor) params.append('cursor', cursor);
  params.append('limit', String(limit));
  return (await api(`/users/${encodeURIComponent(username)}/posts?${params.toString()}`)).data;
}

// GET /posts/{id}
export async function getPost(id) {
  return (await api(`/posts/${encodeURIComponent(id)}`)).data;
}

// Спершу просимо сервер анулювати refresh-токен (з короткою очікуваною відповіддю, щоб без мережі
// вихід не «висів»), потім у будь-якому разі чистимо сесію локально.
export async function logout() {
  const refreshToken = getRefreshToken();
  if (refreshToken) {
    try {
      await Promise.race([
        api('/auth/logout', {method: 'POST', body: {refreshToken}}),
        new Promise(resolve => setTimeout(resolve, 5000)),
      ]);
    } catch { /* вихід локально виконається нижче */ }
  }
  await clearTokens();
}
