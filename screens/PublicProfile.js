import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, desktopColors} from '../theme';
import Avatar from '../components/Avatar';
import {StoryRail} from '../components/Stories';
import {isVideoMedia} from '../helpers';
import {loadPublicProfile, loadUserPosts} from '../services/account';
import {followUser, normalizeFollowStatus, unfollowUser} from '../services/social';
import UserListScreen from './UserListScreen';

const GAP = 2;

export default function PublicProfile({user: initialUser, currentUsername, version, onBack, onOpenPost, onOpenProfile, onFollowChanged, stories = [], onCreateStory, onOpenStories, postPatches = {}}) {
  const insets = useSafeAreaInsets();
  const {width: windowWidth} = useWindowDimensions();
  const desktop = windowWidth >= 960;
  const gridGap = desktop ? 4 : GAP;
  const width = Math.min(windowWidth, desktop ? 935 : 1000);
  const gridColumns = desktop ? 4 : 3;
  const cell = Math.floor((width - gridGap * (gridColumns - 1)) / gridColumns);
  const [user, setUser] = useState(initialUser);
  const [posts, setPosts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [postsError, setPostsError] = useState('');
  const [followBusy, setFollowBusy] = useState(false);
  const [followError, setFollowError] = useState('');
  const [listKind, setListKind] = useState(null);
  const alive = useRef(true);

  const loadPosts = useCallback(async () => {
    setPostsError('');
    try {
      const page = await loadUserPosts(initialUser.username, null, 30);
      if (alive.current) setPosts(page.items ?? []);
    } catch (failure) {
      if (alive.current) {
        setPostsError(failure.message || 'Не вдалося завантажити дописи.');
        setPosts([]);
      }
    }
  }, [initialUser.username]);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const profile = await loadPublicProfile(initialUser.username);
      if (alive.current) {
        setUser(profile);
        const isMe = profile.isMe ?? profile.username === currentUsername;
        if (profile.isPrivate && !isMe && normalizeFollowStatus(profile.followStatus) !== 'following') setPosts([]);
        else await loadPosts();
      }
    } catch (failure) {
      if (alive.current) setError(failure.message || 'Не вдалося завантажити профіль.');
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [initialUser.username, currentUsername, loadPosts]);

  useEffect(() => {
    alive.current = true;
    loadProfile();
    return () => { alive.current = false; };
  }, [loadProfile]);

  const firstVersion = useRef(version);
  useEffect(() => {
    if (version !== firstVersion.current) {
      firstVersion.current = version;
      if (!user?.isPrivate || isMe || normalizeFollowStatus(user.followStatus) === 'following') loadPosts();
    }
  }, [version, user, loadPosts]);

  function retry() {
    setPosts(null);
    loadProfile();
  }

  async function toggleFollow() {
    if (followBusy || isMe) return;
    setFollowBusy(true);
    setFollowError('');
    try {
      const current = normalizeFollowStatus(user.followStatus);
      const result = current === 'following'
        ? await unfollowUser(user.username)
        : await followUser(user.username);
      const status = normalizeFollowStatus(result.status);
      if (!status) throw new Error('Сервер повернув невідомий статус підписки.');
      setUser(previous => ({
        ...previous,
        followStatus: status,
        followersCount: result.followersCount ?? previous.followersCount,
      }));
      if (user.isPrivate && status !== 'following') setPosts([]);
      else if (current !== 'following' && status === 'following') loadPosts();
      onFollowChanged?.();
    } catch (failure) {
      setFollowError(failure.message || 'Не вдалося оновити підписку.');
    } finally {
      setFollowBusy(false);
    }
  }

  const followStatus = normalizeFollowStatus(user?.followStatus);
  const isMe = user?.isMe ?? user?.username === currentUsername;
  const canSeePosts = !user?.isPrivate || isMe || followStatus === 'following';

  return (
    <View style={[s.root, desktop && s.rootDesktop]}>
      <View style={[s.header, {paddingTop: insets.top + 8}]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Назад до пошуку" onPress={onBack} style={s.back}>
          <Ionicons name="chevron-back" size={26} color={colors.white} />
        </TouchableOpacity>
        <Text numberOfLines={1} style={s.title}>{user?.username || initialUser.username}</Text>
        <View style={s.back} />
      </View>
      {loading && !user ? (
        <ActivityIndicator size="large" color={colors.white} style={{marginTop: 40}} />
      ) : error ? (
        <View style={s.state}>
          <Text style={s.error}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={retry}><Text style={s.retry}>Повторити</Text></TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{width: '100%'}}
          contentContainerStyle={{paddingBottom: Math.max(insets.bottom, 16) + 32, width: '100%', maxWidth: 1000, alignSelf: 'center'}}>
          <View style={[s.profileHead, desktop && s.profileHeadDesktop]}>
            <Avatar size={desktop ? 152 : 86} photo={user?.avatarUrl ?? initialUser.avatarUrl} ring={!desktop} />
            <View style={s.userInfo}>
              <Text style={s.displayName}>{user?.displayName || initialUser.displayName || user?.username}</Text>
              <Text style={s.username}>@{user?.username || initialUser.username}</Text>
            </View>
          </View>
          {isMe && (
            <StoryRail
              stories={stories}
              photo={user?.avatarUrl ?? initialUser.avatarUrl}
              onCreate={onCreateStory}
              onOpen={onOpenStories}
              dark
              compact={desktop}
            />
          )}
          <View style={s.stats}>
            <View style={s.stat}><Text style={s.statValue}>{user?.postsCount ?? '—'}</Text><Text style={s.statLabel}>Дописи</Text></View>
            <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled: !canSeePosts}} disabled={!canSeePosts} onPress={() => setListKind('followers')} style={[s.stat, !canSeePosts && s.disabledStat]}>
              <Text style={s.statValue}>{user?.followersCount ?? '—'}</Text><Text style={s.statLabel}>Підписники</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled: !canSeePosts}} disabled={!canSeePosts} onPress={() => setListKind('following')} style={[s.stat, !canSeePosts && s.disabledStat]}>
              <Text style={s.statValue}>{user?.followingCount ?? '—'}</Text><Text style={s.statLabel}>Підписки</Text>
            </TouchableOpacity>
          </View>
          {!!user?.bio && <Text style={s.bio}>{user.bio}</Text>}
          {!!user?.websiteUrl && <Text style={s.website}>{user.websiteUrl}</Text>}
          {!isMe && (
            <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled: followBusy}} disabled={followBusy} onPress={toggleFollow} style={[s.followButton, followStatus === 'following' && s.followingButton]}>
              {followBusy
                ? <ActivityIndicator size="small" color={followStatus === 'following' ? colors.purple : colors.white} />
                : <Text style={[s.followText, followStatus === 'following' && s.followingText]}>
                    {followStatus === 'following' ? 'Підписки' : followStatus === 'requested' ? 'Запит надіслано' : 'Підписатися'}
                  </Text>}
            </TouchableOpacity>
          )}
          {!!followError && <Text accessibilityRole="alert" style={s.error}>{followError}</Text>}
          {!canSeePosts ? (
            <Text style={s.private}>Цей профіль приватний.</Text>
          ) : (
            <>
              <Text style={s.postsTitle}>Дописи</Text>
              {posts === null ? (
                <ActivityIndicator color={colors.white} style={{marginTop: 24}} />
              ) : postsError ? (
                <TouchableOpacity accessibilityRole="button" onPress={loadPosts}>
                  <Text style={s.error}>{postsError} Натисніть, щоб повторити.</Text>
                </TouchableOpacity>
              ) : posts.length === 0 ? (
                <Text style={s.empty}>Дописів ще немає.</Text>
              ) : (
                <View style={[s.grid, {gap: gridGap}]}>
                  {posts.map(post => {
                    const media = post.media ?? [];
                    const first = media[0]?.url;
                    const video = media.length > 0 && isVideoMedia(media[0]);
                    return (
                      <TouchableOpacity
                        key={post.id}
                        accessibilityRole="button"
                        accessibilityLabel="Відкрити допис"
                        onPress={() => onOpenPost?.({...post, ...postPatches[post.id]})}
                        style={[s.gridItem, {width: cell, height: cell}]}>
                        {first && !video && <Image source={{uri: first}} style={s.fill} resizeMode="cover" />}
                        {video && (
                          <View style={[s.fill, s.video]}>
                            {first ? <Image source={{uri: first}} style={s.fill} resizeMode="cover" /> : null}
                            <View style={s.videoShade} />
                            <Ionicons name="play" size={28} color={colors.white} />
                          </View>
                        )}
                        {media.length > 1 && <Ionicons name="copy-outline" size={16} color={colors.white} style={s.multi} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}
      {listKind && (
        <UserListScreen
          username={user?.username || initialUser.username}
          kind={listKind}
          onBack={() => setListKind(null)}
          onOpenProfile={profile => {
            setListKind(null);
            onOpenProfile?.(profile);
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: {...StyleSheet.absoluteFillObject, backgroundColor: colors.purple, zIndex: 15, elevation: 15},
  rootDesktop: {backgroundColor: desktopColors.background},
  header: {height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16},
  back: {width: 36, height: 36, alignItems: 'center', justifyContent: 'center'},
  title: {flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', color: colors.white},
  profileHead: {flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: 20, paddingTop: 16},
  profileHeadDesktop: {gap: 76, paddingHorizontal: 38, paddingTop: 24},
  userInfo: {flex: 1, gap: 4},
  displayName: {fontSize: 17, fontWeight: '700', color: colors.white},
  username: {fontSize: 13, color: 'rgba(255,255,255,0.75)'},
  bio: {fontSize: 13, color: colors.white, paddingHorizontal: 20, marginTop: 14},
  website: {fontSize: 13, color: colors.lime, paddingHorizontal: 20, marginTop: 6},
  stats: {flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 32, marginTop: 20},
  stat: {alignItems: 'center', gap: 3},
  disabledStat: {opacity: 0.6},
  statValue: {fontSize: 16, fontWeight: '700', color: colors.white},
  statLabel: {fontSize: 12, color: colors.white},
  followButton: {height: 38, borderRadius: 20, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', marginHorizontal: 20, marginTop: 18},
  followingButton: {backgroundColor: colors.white},
  followText: {fontSize: 14, fontWeight: '600', color: colors.purple},
  followingText: {color: colors.ink},
  postsTitle: {fontSize: 15, fontWeight: '700', color: colors.white, paddingHorizontal: 20, marginTop: 24, marginBottom: 8},
  private: {fontSize: 14, color: colors.white, textAlign: 'center', paddingHorizontal: 24, paddingTop: 32},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: GAP},
  gridItem: {backgroundColor: '#17121F', overflow: 'hidden'},
  fill: {...StyleSheet.absoluteFillObject},
  video: {alignItems: 'center', justifyContent: 'center', backgroundColor: '#222'},
  videoShade: {...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.18)'},
  multi: {position: 'absolute', top: 6, right: 6},
  state: {flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, paddingHorizontal: 24},
  error: {fontSize: 14, color: colors.white, textAlign: 'center', paddingHorizontal: 20, paddingTop: 24},
  retry: {fontSize: 14, fontWeight: '600', color: colors.lime},
  empty: {fontSize: 14, color: colors.white, textAlign: 'center', paddingHorizontal: 32, paddingTop: 24},
});
