export const STORY_LIFETIME_MS = 24 * 60 * 60 * 1000;

export function getActiveStories(stories, now = Date.now()) {
  return stories.filter(story => {
    const createdAt = new Date(story.createdAt).getTime();
    return Number.isFinite(createdAt) && now - createdAt >= 0 && now - createdAt < STORY_LIFETIME_MS;
  });
}
