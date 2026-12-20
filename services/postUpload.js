import {Platform} from 'react-native';
import {api} from './api';

const MAX_FILES = 10;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function createPost(caption, media) {
  if (!Array.isArray(media) || media.length < 1 || media.length > MAX_FILES) {
    throw new Error('Оберіть від 1 до 10 файлів.');
  }

  const form = new FormData();
  const value = typeof caption === 'string' ? caption.trim() : '';
  if (value) form.append('caption', value);

  for (let index = 0; index < media.length; index++) {
    const item = media[index];
    if (!item?.uri || !['image', 'video'].includes(item.type)) {
      throw new Error('Не вдалося прочитати один із вибраних файлів. Оберіть його повторно.');
    }

    const video = item.type === 'video';
    const size = item.file?.size ?? item.fileSize;
    if (!video && Number.isFinite(size) && size > MAX_IMAGE_BYTES) {
      throw new Error('Розмір кожного зображення має бути до 5 МБ.');
    }

    const name = item.fileName || `media-${index + 1}.${video ? 'mp4' : 'jpg'}`;
    const mimeType = item.mimeType || item.file?.type || (video ? 'video/mp4' : 'image/jpeg');
    if (Platform.OS === 'web') {
      let blob = item.file;
      if (!blob) {
        const response = await fetch(item.uri);
        if (!response.ok) throw new Error('Не вдалося прочитати вибраний файл. Оберіть його повторно.');
        blob = await response.blob();
      }
      if (!blob.type && typeof Blob !== 'undefined') blob = new Blob([blob], {type: mimeType});
      form.append('files', blob, name);
    } else {
      form.append('files', {uri: item.uri, name, type: mimeType});
    }
  }

  return (await api('/posts', {method: 'POST', form, timeoutMs: 180000})).data;
}
