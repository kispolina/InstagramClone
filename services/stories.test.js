const {test} = require('node:test');
const assert = require('node:assert/strict');
const {getActiveStories, STORY_LIFETIME_MS} = require('./stories');

test('stories expire after 24 hours and invalid or future timestamps are excluded', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  const active = {id: 'active', createdAt: new Date(now - 1000).toISOString()};
  const expired = {id: 'expired', createdAt: new Date(now - STORY_LIFETIME_MS).toISOString()};
  const future = {id: 'future', createdAt: new Date(now + 1000).toISOString()};
  const invalid = {id: 'invalid', createdAt: 'not-a-date'};

  assert.deepEqual(getActiveStories([active, expired, future, invalid], now), [active]);
});
