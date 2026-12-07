const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const {transformSync} = require('@babel/core');

function loadService(filename, dependencies) {
  const filePath = path.join(__dirname, filename);
  const source = fs.readFileSync(filePath, 'utf8');
  const {code} = transformSync(source, {
    babelrc: false,
    configFile: false,
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const loaded = new Module(filePath, module);
  loaded.filename = filePath;
  loaded.paths = Module._nodeModulePaths(__dirname);
  const originalRequire = loaded.require.bind(loaded);
  loaded.require = name => dependencies[name] ?? originalRequire(name);
  loaded._compile(code, filePath);
  return loaded.exports;
}

function createApiMock(data) {
  const calls = [];
  const api = async (url, options = {}) => {
    calls.push({url, options});
    return {data};
  };
  return {api, calls};
}

test('post update, delete and likes use the backend post routes', async () => {
  const response = {postId: 'post-id', likesCount: 4, isLiked: true};
  const {api, calls} = createApiMock(response);
  const social = loadService('social.js', {
    'react-native': {Platform: {OS: 'web'}},
    './api': {api},
  });

  assert.equal(await social.updatePost('post/id', ' caption '), response);
  assert.deepEqual(calls.shift(), {
    url: '/posts/post%2Fid',
    options: {method: 'PUT', body: {caption: 'caption'}},
  });

  await social.updatePost('post-id', '   ');
  assert.deepEqual(calls.shift(), {
    url: '/posts/post-id',
    options: {method: 'PUT', body: {caption: null}},
  });

  await social.deletePost('post-id');
  assert.deepEqual(calls.shift(), {url: '/posts/post-id', options: {method: 'DELETE'}});
  assert.equal(await social.likePost('post-id'), response);
  assert.deepEqual(calls.shift(), {url: '/posts/post-id/like', options: {method: 'POST'}});
  assert.equal(await social.unlikePost('post-id'), response);
  assert.deepEqual(calls.shift(), {url: '/posts/post-id/like', options: {method: 'DELETE'}});
  assert.equal(calls.length, 0);
});

test('comments use the documented routes, query parameters and text body', async () => {
  const response = {items: [{id: 'comment-id', text: 'hello'}], nextCursor: null};
  const {api, calls} = createApiMock(response);
  const social = loadService('social.js', {
    'react-native': {Platform: {OS: 'web'}},
    './api': {api},
  });

  assert.equal(await social.loadComments('post-id', 'next +', 5), response);
  assert.deepEqual(calls.shift(), {
    url: '/posts/post-id/comments?cursor=next+%2B&limit=5',
    options: {},
  });

  assert.equal(await social.createComment('post-id', '  a comment  '), response);
  assert.deepEqual(calls.shift(), {
    url: '/posts/post-id/comments',
    options: {method: 'POST', body: {text: 'a comment'}},
  });

  await social.deleteComment('comment/id');
  assert.deepEqual(calls.shift(), {
    url: '/comments/comment%2Fid',
    options: {method: 'DELETE'},
  });
  assert.equal(calls.length, 0);
});

test('search and profile reads use the documented user routes', async () => {
  const response = [{id: 'user-id', username: 'neo'}];
  const {api, calls} = createApiMock(response);
  const account = loadService('account.js', {
    'react-native': {Platform: {OS: 'web'}},
    './api': {api, saveTokens: async () => {}, clearTokens: async () => {}, getRefreshToken: () => null},
  });

  assert.equal(await account.searchUsers(' neo ', 10), response);
  assert.deepEqual(calls.shift(), {url: '/users/search?query=neo&limit=10', options: {}});
  assert.equal(await account.loadPublicProfile('neo/name'), response);
  assert.deepEqual(calls.shift(), {url: '/users/neo%2Fname', options: {}});
  assert.equal(await account.loadUserPosts('neo', 'cursor +', 25), response);
  assert.deepEqual(calls.shift(), {
    url: '/users/neo/posts?cursor=cursor+%2B&limit=25',
    options: {},
  });
  assert.equal(calls.length, 0);
});
