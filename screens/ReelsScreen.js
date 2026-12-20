import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {colors} from '../theme';
import {loadReels} from '../services/account';
import {likePost, unlikePost} from '../services/social';
import {VideoSlide} from '../components/PostMedia';
import Avatar from '../components/Avatar';

const PAGE_SIZE = 8;

function videoFor(post) {
  return post.media?.find(media =>
    typeof media.type === 'string'
      ? media.type.toLowerCase() === 'video'
      : media.type === 1,
  )?.url;
}

export default function ReelsScreen({visible, desktop: desktopLayout, stories = [], storyPhoto, onCreateStory, onOpenStories, version = 0, onOpenPost, onOpenProfile, onPostChanged, postPatches = {}}) {
  const {width, height} = useWindowDimensions();
  const desktop = desktopLayout && width >= 960;
  const [posts, setPosts] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('yunos');
  const busy = useRef(false);
  const generation = useRef(0);
  const loaded = useRef(false);
  const versionRef = useRef(version);
  const patchesRef = useRef(postPatches);
  patchesRef.current = postPatches;
  const pageHeight = desktop ? Math.max(360, height - 112) : Math.max(360, height - 108);
  const videoWidth = desktop
    ? 470
    : Math.min(width - 32, 560);
  const videoHeight = desktop
    ? Math.min(780, height - 244)
    : Math.min(pageHeight - 20, videoWidth * 16 / 9);

  const loadFirst = useCallback(async () => {
    const request = ++generation.current;
    busy.current = true;
    setLoading(true);
    setError('');
    setActiveIndex(0);
    try {
      const page = await loadReels(null, PAGE_SIZE);
      if (request !== generation.current) return;
      const items = (page.items ?? []).filter(post => !!videoFor(post));
      setPosts(items.map(post => ({...post, ...patchesRef.current[post.id]})));
      setCursor(page.nextCursor ?? null);
    } catch (failure) {
      if (request === generation.current) setError(failure.message || 'Не вдалося завантажити Reels.');
    } finally {
      if (request === generation.current) {
        busy.current = false;
        setLoading(false);
      }
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (busy.current || !cursor) return;
    const request = generation.current;
    busy.current = true;
    setLoadingMore(true);
    setError('');
    try {
      const page = await loadReels(cursor, PAGE_SIZE);
      if (request !== generation.current) return;
      const items = (page.items ?? []).filter(post => !!videoFor(post));
      setPosts(previous => {
        const ids = new Set(previous.map(post => post.id));
        return previous.concat(items.filter(post => !ids.has(post.id)));
      });
      setCursor(page.nextCursor ?? null);
    } catch (failure) {
      if (request === generation.current) setError(failure.message || 'Не вдалося завантажити наступне відео.');
    } finally {
      if (request === generation.current) {
        busy.current = false;
        setLoadingMore(false);
      }
    }
  }, [cursor]);

  useEffect(() => {
    if (visible && (!loaded.current || version !== versionRef.current)) {
      loaded.current = true;
      versionRef.current = version;
      loadFirst();
    }
  }, [visible, version, loadFirst]);

  useEffect(() => {
    setPosts(previous => previous.map(post => ({...post, ...postPatches[post.id]})));
  }, [postPatches]);

  function updatePost(updated) {
    setPosts(previous => previous.map(post => post.id === updated.id ? {...post, ...updated} : post));
    onPostChanged?.(updated);
  }

  return (
    <View style={[s.root, desktop && s.rootDesktop]}>
      <View style={s.header}>
        {desktop ? (
          <View style={s.desktopToggle}>
            <TouchableOpacity accessibilityRole="button" onPress={() => setMode('yunos')} style={[s.toggleButton, mode === 'yunos' && s.toggleButtonActive]}>
              <Text style={[s.toggleText, mode === 'yunos' && s.toggleTextActive]}>Відео Yunos</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" onPress={() => setMode('friends')} style={[s.toggleButton, mode === 'friends' && s.toggleButtonActive]}>
              <Text style={[s.toggleText, mode === 'friends' && s.toggleTextActive]}>Друзі</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text accessibilityRole="header" style={s.title}>Reels</Text>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={stories.length ? 'Переглянути мої історії' : 'Створити історію'}
          onPress={stories.length ? () => onOpenStories?.(stories, 0) : onCreateStory}
          style={s.storyButton}>
          <Avatar size={38} photo={storyPhoto} ring={stories.length > 0} />
          {!stories.length && <View style={s.storyPlus}><Ionicons name="add" size={11} color={colors.white} /></View>}
        </TouchableOpacity>
      </View>
      {loading ? (
        <View style={s.state}><ActivityIndicator size="large" color={desktop ? colors.lime : colors.purple} /></View>
      ) : error && posts.length === 0 ? (
        <View style={s.state}>
          <Text style={[s.message, desktop && s.messageDesktop]}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={loadFirst}><Text style={[s.retry, desktop && s.retryDesktop]}>Повторити</Text></TouchableOpacity>
        </View>
      ) : posts.length === 0 ? (
        <View style={s.state}>
          <Ionicons name="videocam-outline" size={40} color={desktop ? colors.white : colors.mutedText} />
          <Text style={[s.message, desktop && s.messageDesktop]}>{cursor ? 'У цій сторінці відео немає.' : 'Відео поки немає.'}</Text>
          {!!cursor && <TouchableOpacity accessibilityRole="button" onPress={loadMore}><Text style={[s.retry, desktop && s.retryDesktop]}>Завантажити ще</Text></TouchableOpacity>}
        </View>
      ) : (
        <>
          {!!error && <TouchableOpacity accessibilityRole="button" onPress={loadMore}><Text style={s.inlineError}>{error} · Повторити</Text></TouchableOpacity>}
          <FlatList
            data={posts}
            keyExtractor={post => post.id}
            renderItem={({item, index}) => (
              <Reel
                post={item}
                desktop={desktop}
                active={visible && index === activeIndex}
                width={videoWidth}
                pageHeight={pageHeight}
                videoHeight={videoHeight}
                onLike={updatePost}
                onOpenPost={onOpenPost}
                onOpenProfile={onOpenProfile}
              />
            )}
            pagingEnabled
            snapToInterval={pageHeight}
            decelerationRate="fast"
            getItemLayout={(_, index) => ({length: pageHeight, offset: pageHeight * index, index})}
            onMomentumScrollEnd={event => {
              const next = Math.round(event.nativeEvent.contentOffset.y / pageHeight);
              setActiveIndex(next);
              if (next >= posts.length - 2) loadMore();
            }}
            onEndReached={loadMore}
            onEndReachedThreshold={0.25}
            ListFooterComponent={loadingMore ? <ActivityIndicator color={desktop ? colors.lime : colors.purple} style={{padding: 20}} /> : null}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}
    </View>
  );
}

function Reel({post, active, desktop, width, pageHeight, videoHeight, onLike, onOpenPost, onOpenProfile}) {
  const [liked, setLiked] = useState(!!post.isLiked);
  const [likesCount, setLikesCount] = useState(post.likesCount ?? 0);
  const [busy, setBusy] = useState(false);
  const [likeError, setLikeError] = useState('');
  const mediaUrl = videoFor(post);
  const author = post.author ?? {};

  useEffect(() => {
    setLiked(!!post.isLiked);
    setLikesCount(post.likesCount ?? 0);
  }, [post.isLiked, post.likesCount]);

  async function toggleLike() {
    if (busy) return;
    setBusy(true);
    setLikeError('');
    try {
      const result = await (liked ? unlikePost(post.id) : likePost(post.id));
      setLiked(result.isLiked);
      setLikesCount(result.likesCount);
      onLike({...post, isLiked: result.isLiked, likesCount: result.likesCount});
    } catch (failure) {
      setLikeError(failure.message || 'Не вдалося оновити вподобайку.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[s.page, desktop && s.pageDesktop, {height: pageHeight}]}>
      <View style={[s.videoFrame, desktop && s.videoFrameDesktop, {width, height: videoHeight}]}>
        <VideoSlide key={post.id} url={mediaUrl} active={active} box={{width: '100%', height: '100%'}} />
        <View pointerEvents="box-none" style={[s.actions, desktop && s.actionsDesktop]}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={liked ? 'Прибрати вподобайку' : 'Подобається'} disabled={busy} onPress={toggleLike} style={s.action}>
            <Ionicons name={liked ? 'heart' : 'heart-outline'} size={28} color={liked ? colors.pink : colors.white} />
            <Text style={s.actionLabel}>{likesCount}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Коментарі" onPress={() => onOpenPost?.(post)} style={s.action}>
            <Ionicons name="chatbubble-ellipses-outline" size={26} color={colors.white} />
            <Text style={s.actionLabel}>Коментарі</Text>
          </TouchableOpacity>
        </View>
        <View style={s.caption}>
          <TouchableOpacity accessibilityRole="button" onPress={() => onOpenProfile?.(author)}>
            <Text style={s.author}>@{author.username || author.displayName}</Text>
          </TouchableOpacity>
          {!!post.caption && <Text numberOfLines={2} style={s.captionText}>{post.caption}</Text>}
        </View>
        {!!likeError && <Text accessibilityRole="alert" style={s.likeError}>{likeError}</Text>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.page},
  rootDesktop: {backgroundColor: colors.purple},
  header: {height: 56, alignItems: 'center', justifyContent: 'center'},
  desktopToggle: {height: 44, flexDirection: 'row', alignItems: 'center', gap: 8},
  toggleButton: {height: 44, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 22},
  toggleButtonActive: {backgroundColor: 'rgba(255,255,255,0.12)'},
  toggleText: {fontSize: 20, color: 'rgba(255,255,255,0.72)', fontWeight: '700'},
  toggleTextActive: {color: colors.white},
  storyButton: {position: 'absolute', right: 16, top: 8},
  storyPlus: {position: 'absolute', right: 0, bottom: 0, width: 16, height: 16, borderRadius: 8, backgroundColor: '#1A7BFF', borderWidth: 1, borderColor: colors.white, alignItems: 'center', justifyContent: 'center'},
  title: {fontSize: 20, fontWeight: '700', color: colors.ink},
  titleDesktop: {color: colors.white},
  page: {width: '100%', alignItems: 'center', justifyContent: 'center', paddingBottom: 8},
  pageDesktop: {paddingRight: 80, paddingBottom: 0},
  videoFrame: {position: 'relative', overflow: 'hidden', borderRadius: 16, backgroundColor: '#111'},
  videoFrameDesktop: {overflow: 'visible'},
  actions: {position: 'absolute', right: 12, bottom: 94, gap: 20, alignItems: 'center'},
  actionsDesktop: {right: -76, bottom: 94},
  action: {alignItems: 'center', gap: 4, padding: 6},
  actionLabel: {fontSize: 12, color: colors.white, textShadowColor: '#000', textShadowRadius: 5},
  caption: {position: 'absolute', left: 16, right: 72, bottom: 16, gap: 5},
  author: {fontSize: 14, fontWeight: '700', color: colors.white, textShadowColor: '#000', textShadowRadius: 5},
  captionText: {fontSize: 13, color: colors.white, textShadowColor: '#000', textShadowRadius: 5},
  state: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24},
  message: {fontSize: 14, color: colors.mutedText, textAlign: 'center'},
  messageDesktop: {color: colors.white},
  retry: {fontSize: 14, fontWeight: '600', color: colors.purple},
  retryDesktop: {color: colors.lime},
  inlineError: {paddingVertical: 8, color: colors.error, textAlign: 'center'},
  likeError: {position: 'absolute', right: 12, bottom: 76, maxWidth: 180, color: colors.error, textAlign: 'right', textShadowColor: '#000', textShadowRadius: 5},
});
