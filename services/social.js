import {api} from './api';
import {createPost} from './postUpload';

export {createPost};

export async function saveProfile(profile) {
  const response = await api('/users/me', {
    method: 'PUT',
    body: {
      username: profile.username.trim(),
      displayName: profile.displayName.trim(),
      bio: profile.bio.trim() || null,
      websiteUrl: profile.websiteUrl.trim() || null,
      isPrivate: profile.isPrivate,
    },
  });
  return response.data;
}

export async function uploadAvatar(asset) {
  const form = new FormData();
  appendImage(form, 'file', asset);
  return (await api('/users/me/avatar', {method: 'POST', form})).data;
}

export async function readFeed(cursor) {
  const query = cursor ? '?cursor=' + encodeURIComponent(cursor) : '';
  return (await api('/feed' + query)).data;
}

export async function updatePost(id, caption) {
  return (await api('/posts/' + encodeURIComponent(id), {
    method: 'PUT',
    body: {caption: caption.trim() || null},
  })).data;
}

export async function deletePost(id) {
  await api('/posts/' + encodeURIComponent(id), {method: 'DELETE'});
}

export async function likePost(id) {
  return (await api(`/posts/${encodeURIComponent(id)}/like`, {method: 'POST'})).data;
}

export async function unlikePost(id) {
  return (await api(`/posts/${encodeURIComponent(id)}/like`, {method: 'DELETE'})).data;
}

export async function savePost(id) {
  return (await api(`/posts/${encodeURIComponent(id)}/save`, {method: 'POST'})).data;
}

export async function unsavePost(id) {
  return (await api(`/posts/${encodeURIComponent(id)}/save`, {method: 'DELETE'})).data;
}

export async function loadSavedPosts(cursor = null, limit = 20) {
  const params = new URLSearchParams({limit: String(limit)});
  if (cursor) params.set('cursor', cursor);
  return (await api(`/users/me/saved?${params.toString()}`)).data;
}

export async function followUser(username) {
  return (await api(`/users/${encodeURIComponent(username)}/follow`, {method: 'POST'})).data;
}

export async function unfollowUser(username) {
  return (await api(`/users/${encodeURIComponent(username)}/follow`, {method: 'DELETE'})).data;
}

export function normalizeFollowStatus(status) {
  if (typeof status === 'string') {
    const value = status.toLowerCase();
    if (value === 'none' || value === 'requested' || value === 'following') return value;
  }
  if (status === 0) return 'none';
  if (status === 1) return 'requested';
  if (status === 2) return 'following';
  return null;
}

async function loadUserList(username, kind, cursor = null, limit = 20) {
  const params = new URLSearchParams({limit: String(limit)});
  if (cursor) params.set('cursor', cursor);
  return (await api(`/users/${encodeURIComponent(username)}/${kind}?${params.toString()}`)).data;
}

export const loadFollowers = (username, cursor, limit) =>
  loadUserList(username, 'followers', cursor, limit);

export const loadFollowing = (username, cursor, limit) =>
  loadUserList(username, 'following', cursor, limit);

export async function loadFollowRequests(cursor = null, limit = 20) {
  const params = new URLSearchParams({limit: String(limit)});
  if (cursor) params.set('cursor', cursor);
  return (await api(`/users/me/follow-requests?${params.toString()}`)).data;
}

export async function acceptFollowRequest(username) {
  return (await api(`/users/me/follow-requests/${encodeURIComponent(username)}/accept`, {method: 'POST'})).data;
}

export async function declineFollowRequest(username) {
  await api(`/users/me/follow-requests/${encodeURIComponent(username)}`, {method: 'DELETE'});
}

export async function loadComments(postId, cursor = null, limit = 30) {
  const params = new URLSearchParams();
  if (cursor) params.append('cursor', cursor);
  params.append('limit', String(limit));
  return (await api(`/posts/${encodeURIComponent(postId)}/comments?${params.toString()}`)).data;
}

export async function createComment(postId, text) {
  return (await api(`/posts/${encodeURIComponent(postId)}/comments`, {
    method: 'POST',
    body: {text: text.trim()},
  })).data;
}

export async function deleteComment(id) {
  await api(`/comments/${encodeURIComponent(id)}`, {method: 'DELETE'});
}
