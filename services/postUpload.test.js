const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const {transformSync} = require('@babel/core');

function loadService(dependencies) {
  const filePath = path.join(__dirname, 'postUpload.js');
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

test('post creation uploads trimmed caption and selected image/video files, returning the API post', async () => {
  const post = {id: 'created-post'};
  const calls = [];
  const {createPost} = loadService({
    'react-native': {Platform: {OS: 'web'}},
    './api': {api: async (url, options) => { calls.push({url, options}); return {data: post}; }},
  });
  const image = new Blob(['image'], {type: 'image/jpeg'});
  const video = new Blob(['video'], {type: 'video/mp4'});

  assert.equal(await createPost('  caption  ', [
    {uri: 'blob:image', type: 'image', file: image, fileName: 'photo.jpg', fileSize: 5},
    {uri: 'blob:video', type: 'video', file: video, fileName: 'clip.mp4', mimeType: 'video/mp4'},
  ]), post);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, '/posts');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.timeoutMs, 180000);
  assert.equal(calls[0].options.form.get('caption'), 'caption');
  const files = calls[0].options.form.getAll('files');
  assert.equal(files.length, 2);
  assert.deepEqual(files.map(file => file.name), ['photo.jpg', 'clip.mp4']);
});

test('post creation rejects missing media, malformed files, and images over the upload limit', async () => {
  const {createPost} = loadService({
    'react-native': {Platform: {OS: 'web'}},
    './api': {api: async () => ({data: {}})},
  });

  await assert.rejects(createPost('', []), /Оберіть від 1 до 10 файлів/);
  await assert.rejects(createPost('', [{uri: 'blob:x', type: 'audio'}]), /Оберіть його повторно/);
  await assert.rejects(createPost('', [{
    uri: 'blob:large',
    type: 'image',
    fileSize: 5 * 1024 * 1024 + 1,
  }]), /до 5 МБ/);
});
