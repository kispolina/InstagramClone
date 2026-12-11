import {Platform} from 'react-native';
import {api, saveTokens, clearTokens, getRefreshToken} from './api';
const MAX_FILES = 10;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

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
  return (await api(`/users/search?${params.toString()}`)).data ?? [];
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

// POST /posts expects multipart/form-data with caption and repeated files fields.
export async function createPost(caption, media) {
  if (!media.length || media.length > MAX_FILES) {
    throw new Error('Оберіть від 1 до 10 файлів.');
  }
  const form = new FormData();
  if (caption && caption.trim()) form.append('caption', caption.trim());
  for (let i = 0; i < media.length; i++) {
    const item = media[i];
    const video = item.type === 'video';
    const size = item.file?.size ?? item.fileSize;
    if (!video && size > MAX_IMAGE_BYTES) {
      throw new Error('Розмір кожного зображення має бути до 5 МБ.');
    }
    const name = item.fileName || `media-${i + 1}.${video ? 'mp4' : 'jpg'}`;
    const type = item.mimeType || (video ? 'video/mp4' : 'image/jpeg');
    if (Platform.OS === 'web') {
      const blob = item.file ?? (await (await fetch(item.uri)).blob());
      form.append('files', blob, name);
    } else {
      form.append('files', {uri: item.uri, name, type});
    }
  }
  // Відео вантажиться довше за звичайний запит
  return (await api('/posts', {method: 'POST', form, timeoutMs: 180000})).data;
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
