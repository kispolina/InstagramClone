import React, {useCallback, useEffect, useState} from 'react';
import {View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet, useWindowDimensions, TextInput} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../theme';
import Avatar from '../components/Avatar';
import PostMedia from '../components/PostMedia';
import {getPost} from '../services/account';
import {createComment, deleteComment, deletePost, likePost, loadComments, unlikePost, updatePost} from '../services/social';
import {timeAgo} from '../helpers';

// Екран допису поверх Home. Спочатку показує дані зі стрічки, потім оновлює їх через GET /posts/{id}.
export default function PostDetails({post: initial, onBack, onPostChanged, onPostDeleted, onOpenProfile}) {
  const insets = useSafeAreaInsets();
  const {width, height: windowHeight} = useWindowDimensions();
  const [post, setPost] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [likeBusy, setLikeBusy] = useState(false);
  const [working, setWorking] = useState(false);
  const [editCaption, setEditCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(initial.caption ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState('');
  const [comments, setComments] = useState([]);
  const [commentsCursor, setCommentsCursor] = useState(null);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsMoreLoading, setCommentsMoreLoading] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [deletingComment, setDeletingComment] = useState(null);

  useEffect(() => {
    setPost(initial);
    setCaptionDraft(initial.caption ?? '');
  }, [initial.id]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPost(await getPost(initial.id));
    } catch (e) {
      setError(e.message); // залишаємо дані зі стрічки
    } finally {
      setLoading(false);
    }
  }, [initial.id]);

  useEffect(() => { load(); }, [load]);

  const refreshComments = useCallback(async () => {
    setCommentsLoading(true);
    setCommentsError('');
    try {
      const page = await loadComments(initial.id);
      setComments(page.items ?? []);
      setCommentsCursor(page.nextCursor ?? null);
    } catch (failure) {
      setCommentsError(failure.message || 'Не вдалося завантажити коментарі.');
    } finally {
      setCommentsLoading(false);
    }
  }, [initial.id]);

  useEffect(() => { refreshComments(); }, [refreshComments]);

  const desktop = width >= 960;
  const mediaWidth = desktop ? 1120 : Math.max(0, width);
  const mediaHeight = desktop ? windowHeight - 140 : Math.round(windowHeight * 0.72);
  const author = post.author ?? {};
  const media = post.media ?? [];

  async function toggleLike() {
    if (likeBusy) return;
    setLikeBusy(true);
    setActionError('');
    try {
      const result = await (post.isLiked ? unlikePost(post.id) : likePost(post.id));
      const updated = {...post, isLiked: result.isLiked, likesCount: result.likesCount};
      setPost(updated);
      onPostChanged?.(updated);
    } catch (failure) {
      setActionError(failure.message || 'Не вдалося оновити вподобайку.');
    } finally {
      setLikeBusy(false);
    }
  }

  async function saveCaption() {
    if (working) return;
    setWorking(true);
    setActionError('');
    try {
      const updated = await updatePost(post.id, captionDraft);
      setPost(updated);
      setCaptionDraft(updated.caption ?? '');
      setEditCaption(false);
      onPostChanged?.(updated);
    } catch (failure) {
      setActionError(failure.message || 'Не вдалося зберегти підпис.');
    } finally {
      setWorking(false);
    }
  }

  async function removePost() {
    if (working) return;
    setWorking(true);
    setActionError('');
    try {
      await deletePost(post.id);
      onPostDeleted?.(post.id);
    } catch (failure) {
      setActionError(failure.message || 'Не вдалося видалити допис.');
      setConfirmDelete(false);
      setWorking(false);
    }
  }

  async function submitComment() {
    const text = commentDraft.trim();
    if (!text || commentBusy) return;
    setCommentBusy(true);
    setCommentsError('');
    try {
      await createComment(post.id, text);
      setCommentDraft('');
      await refreshComments();
    } catch (failure) {
      setCommentsError(failure.message || 'Не вдалося додати коментар.');
    } finally {
      setCommentBusy(false);
    }
  }

  async function removeComment(id) {
    if (deletingComment) return;
    setDeletingComment(id);
    setCommentsError('');
    try {
      await deleteComment(id);
      await refreshComments();
    } catch (failure) {
      setCommentsError(failure.message || 'Не вдалося видалити коментар.');
    } finally {
      setDeletingComment(null);
    }
  }

  async function loadMoreComments() {
    if (!commentsCursor || commentsMoreLoading) return;
    setCommentsMoreLoading(true);
    setCommentsError('');
    try {
      const page = await loadComments(initial.id, commentsCursor);
      setComments(prev => prev.concat(page.items ?? []));
      setCommentsCursor(page.nextCursor ?? null);
    } catch (failure) {
      setCommentsError(failure.message || 'Не вдалося завантажити коментарі.');
    } finally {
      setCommentsMoreLoading(false);
    }
  }

  return (
    <View style={s.root}>
      <View style={[s.header, {paddingTop: insets.top + 8}]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Назад" onPress={onBack} hitSlop={12} style={s.back}>
          <Ionicons name="chevron-back" size={26} color={colors.ink} />
        </TouchableOpacity>
        <Text style={s.title}>Допис</Text>
        <View style={s.back}>{loading && <ActivityIndicator size="small" color={colors.purple} />}</View>
      </View>

      <ScrollView contentContainerStyle={{paddingBottom: Math.max(insets.bottom, 16) + 24}}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Профіль ${author.username || author.displayName}`} onPress={() => onOpenProfile?.(author)} style={s.author}>
          <Avatar size={40} photo={author.avatarUrl} />
          <View>
            <Text style={s.name}>{author.displayName || author.username}</Text>
            {!!author.username && <Text style={s.username}>@{author.username}</Text>}
          </View>
        </TouchableOpacity>

        {media.length > 0 && (
          <View style={{alignItems: 'center'}}>
            <PostMedia media={media} width={mediaWidth} height={mediaHeight} interactive fit="contain" />
          </View>
        )}

        <View style={s.body}>
          <View style={s.likeRow}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={post.isLiked ? 'Прибрати вподобайку' : 'Подобається'} disabled={likeBusy} onPress={toggleLike} style={s.likeButton}>
              <Ionicons name={post.isLiked ? 'heart' : 'heart-outline'} size={24} color={colors.white} />
              <Text style={[s.likesCount, {color: colors.white}]}>{post.likesCount ?? 0}</Text>
            </TouchableOpacity>
            {!!post.isMine && !editCaption && (
              <TouchableOpacity accessibilityRole="button" onPress={() => { setCaptionDraft(post.caption ?? ''); setEditCaption(true); setActionError(''); }}>
                <Text style={s.actionLink}>Редагувати</Text>
              </TouchableOpacity>
            )}
          </View>
          {editCaption ? (
            <View style={s.editBox}>
              <TextInput
                accessibilityLabel="Підпис до допису"
                value={captionDraft}
                onChangeText={setCaptionDraft}
                editable={!working}
                multiline
                maxLength={2200}
                placeholder="Напишіть підпис…"
                style={s.captionInput}
              />
              <View style={s.editActions}>
                <TouchableOpacity accessibilityRole="button" disabled={working} onPress={() => { setEditCaption(false); setCaptionDraft(post.caption ?? ''); }}>
                  <Text style={s.actionLink}>Скасувати</Text>
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" disabled={working} onPress={saveCaption} style={s.primaryButton}>
                  {working ? <ActivityIndicator size="small" color={colors.white} /> : <Text style={s.primaryText}>Зберегти</Text>}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            !!post.caption && <Text style={s.caption}>{post.caption}</Text>
          )}
          {!!post.isMine && (
            <View style={s.deleteRow}>
              {confirmDelete ? (
                <>
                  <Text style={s.deletePrompt}>Видалити допис?</Text>
                  <TouchableOpacity accessibilityRole="button" disabled={working} onPress={() => setConfirmDelete(false)}><Text style={s.actionLink}>Скасувати</Text></TouchableOpacity>
                  <TouchableOpacity accessibilityRole="button" disabled={working} onPress={removePost} style={s.deleteButton}>
                    {working ? <ActivityIndicator size="small" color={colors.white} /> : <Text style={s.primaryText}>Видалити</Text>}
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity accessibilityRole="button" onPress={() => { setConfirmDelete(true); setActionError(''); }}>
                  <Text style={s.deleteLink}>Видалити допис</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          <Text style={s.time}>
            {timeAgo(post.createdAt)}{post.updatedAt ? ' · змінено' : ''}
          </Text>
          {!!error && (
            <TouchableOpacity accessibilityRole="button" onPress={load}>
              <Text style={s.error}>{error} Натисніть, щоб оновити.</Text>
            </TouchableOpacity>
          )}
          {!!actionError && <Text accessibilityRole="alert" style={s.error}>{actionError}</Text>}
        </View>

        <View style={s.comments}>
          <Text style={s.sectionTitle}>Коментарі</Text>
          {commentsLoading ? (
            <ActivityIndicator color={colors.purple} />
          ) : commentsError && comments.length === 0 ? (
            <TouchableOpacity accessibilityRole="button" onPress={refreshComments}>
              <Text accessibilityRole="alert" style={s.error}>{commentsError} Натисніть, щоб повторити.</Text>
            </TouchableOpacity>
          ) : comments.length === 0 ? (
            <Text style={s.emptyComments}>Коментарів ще немає.</Text>
          ) : comments.map(comment => (
            <View key={comment.id} style={s.comment}>
              <Avatar size={32} photo={comment.author?.avatarUrl} />
              <View style={s.commentContent}>
                <Text style={s.commentText}>
                  <Text style={s.commentAuthor}>{comment.author?.username || comment.author?.displayName || ''} </Text>
                  {comment.text}
                </Text>
                <Text style={s.commentTime}>{timeAgo(comment.createdAt)}</Text>
              </View>
              {comment.isMine && (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Видалити коментар" onPress={() => removeComment(comment.id)} disabled={commentBusy || !!deletingComment}>
                  {deletingComment === comment.id ? <ActivityIndicator size="small" color={colors.mutedText} /> : <Ionicons name="trash-outline" size={18} color={colors.mutedText} />}
                </TouchableOpacity>
              )}
            </View>
          ))}
          {!!commentsCursor && (
            <TouchableOpacity accessibilityRole="button" onPress={loadMoreComments} disabled={commentsMoreLoading}>
              {commentsMoreLoading ? <ActivityIndicator size="small" color={colors.purple} /> : <Text style={s.actionLink}>Завантажити ще</Text>}
            </TouchableOpacity>
          )}
          {!!commentsError && comments.length > 0 && <Text accessibilityRole="alert" style={s.error}>{commentsError}</Text>}
          <View style={s.commentComposer}>
            <TextInput
              accessibilityLabel="Напишіть коментар"
              value={commentDraft}
              onChangeText={setCommentDraft}
              editable={!commentBusy}
              placeholder="Додайте коментар…"
              style={s.commentInput}
              returnKeyType="send"
              onSubmitEditing={submitComment}
            />
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Опублікувати коментар" disabled={commentBusy || !commentDraft.trim()} onPress={submitComment}>
              {commentBusy ? <ActivityIndicator size="small" color={colors.purple} /> : <Text style={[s.actionLink, !commentDraft.trim() && {opacity: 0.4}]}>Надіслати</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  // elevation потрібен, щоб на Android екран був вище за таббар (він теж має elevation)
  root: {...StyleSheet.absoluteFillObject, backgroundColor: colors.page, zIndex: 20, elevation: 20},
  header: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8},
  back: {width: 36, height: 36, alignItems: 'center', justifyContent: 'center'},
  title: {fontSize: 16, fontWeight: '600', color: colors.ink},
  author: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12},
  name: {fontSize: 14, fontWeight: '600', color: colors.ink},
  username: {fontSize: 12, color: colors.muted},
  body: {paddingHorizontal: 16, paddingTop: 12, gap: 8},
  likeRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  likeButton: {flexDirection: 'row', alignItems: 'center', gap: 6},
  likesCount: {fontSize: 14, color: colors.ink},
  actionLink: {fontSize: 13, fontWeight: '600', color: colors.purple},
  editBox: {gap: 8},
  captionInput: {minHeight: 72, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, color: colors.ink, textAlignVertical: 'top'},
  editActions: {flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 16},
  primaryButton: {minHeight: 34, minWidth: 84, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.purple, alignItems: 'center', justifyContent: 'center'},
  primaryText: {fontSize: 13, fontWeight: '600', color: colors.white},
  deleteRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 12},
  deletePrompt: {fontSize: 13, color: colors.ink},
  deleteButton: {minHeight: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.crimson, alignItems: 'center', justifyContent: 'center'},
  deleteLink: {fontSize: 13, color: colors.crimson},
  caption: {fontSize: 15, lineHeight: 21, color: '#0A0A0A'},
  time: {fontSize: 12, color: colors.muted},
  error: {fontSize: 13, color: colors.error},
  comments: {paddingHorizontal: 16, paddingTop: 20, gap: 14},
  sectionTitle: {fontSize: 16, fontWeight: '700', color: colors.ink},
  emptyComments: {fontSize: 13, color: colors.mutedText},
  comment: {flexDirection: 'row', alignItems: 'flex-start', gap: 10},
  commentContent: {flex: 1, gap: 4},
  commentText: {fontSize: 13, lineHeight: 18, color: colors.ink},
  commentAuthor: {fontWeight: '700'},
  commentTime: {fontSize: 11, color: colors.muted},
  commentComposer: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border},
  commentInput: {flex: 1, minHeight: 40, fontSize: 14, color: colors.ink, outlineStyle: 'none'},
});
