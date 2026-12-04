import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../theme';
import Avatar from '../components/Avatar';
import {isVideoUrl} from '../helpers';
import {loadPublicProfile, loadUserPosts} from '../services/account';

const GAP = 2;

export default function PublicProfile({user: initialUser, version, onBack, onOpenPost}) {
  const insets = useSafeAreaInsets();
  const {width: windowWidth} = useWindowDimensions();
  const width = Math.min(windowWidth, 430);
  const cell = Math.floor((width - GAP * 2) / 3);
  const [user, setUser] = useState(initialUser);
  const [posts, setPosts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [postsError, setPostsError] = useState('');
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
        if (profile.isPrivate && !profile.isMe) setPosts([]);
        else await loadPosts();
      }
    } catch (failure) {
      if (alive.current) setError(failure.message || 'Не вдалося завантажити профіль.');
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [initialUser.username, loadPosts]);

  useEffect(() => {
    alive.current = true;
    loadProfile();
    return () => { alive.current = false; };
  }, [loadProfile]);

  const firstVersion = useRef(version);
  useEffect(() => {
    if (version !== firstVersion.current) {
      firstVersion.current = version;
      if (!user?.isPrivate || user.isMe) loadPosts();
    }
  }, [version, user, loadPosts]);

  function retry() {
    setPosts(null);
    loadProfile();
  }

  return (
    <View style={s.root}>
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
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: Math.max(insets.bottom, 16) + 32}}>
          <View style={s.profileHead}>
            <Avatar size={86} photo={user?.avatarUrl ?? initialUser.avatarUrl} ring />
            <View style={s.userInfo}>
              <Text style={s.displayName}>{user?.displayName || initialUser.displayName || user?.username}</Text>
              <Text style={s.username}>@{user?.username || initialUser.username}</Text>
            </View>
          </View>
          {!!user?.bio && <Text style={s.bio}>{user.bio}</Text>}
          {!!user?.websiteUrl && <Text style={s.website}>{user.websiteUrl}</Text>}
          {user?.isPrivate && !user?.isMe ? (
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
                <View style={s.grid}>
                  {posts.map(post => {
                    const media = post.media ?? [];
                    const first = media[0]?.url;
                    const video = first ? isVideoUrl(first) : false;
                    return (
                      <TouchableOpacity
                        key={post.id}
                        accessibilityRole="button"
                        accessibilityLabel="Відкрити допис"
                        onPress={() => onOpenPost?.(post)}
                        style={[s.gridItem, {width: cell, height: cell}]}>
                        {first && !video && <Image source={{uri: first}} style={s.fill} resizeMode="cover" />}
                        {video && <View style={[s.fill, s.video]}><Ionicons name="play" size={26} color={colors.white} /></View>}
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
    </View>
  );
}

const s = StyleSheet.create({
  root: {...StyleSheet.absoluteFillObject, backgroundColor: colors.purple, zIndex: 15, elevation: 15},
  header: {height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16},
  back: {width: 36, height: 36, alignItems: 'center', justifyContent: 'center'},
  title: {flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', color: colors.white},
  profileHead: {flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: 20, paddingTop: 16},
  userInfo: {flex: 1, gap: 4},
  displayName: {fontSize: 17, fontWeight: '700', color: colors.white},
  username: {fontSize: 13, color: 'rgba(255,255,255,0.75)'},
  bio: {fontSize: 13, color: colors.white, paddingHorizontal: 20, marginTop: 14},
  website: {fontSize: 13, color: colors.lime, paddingHorizontal: 20, marginTop: 6},
  postsTitle: {fontSize: 15, fontWeight: '700', color: colors.white, paddingHorizontal: 20, marginTop: 24, marginBottom: 8},
  private: {fontSize: 14, color: colors.white, textAlign: 'center', paddingHorizontal: 24, paddingTop: 32},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: GAP},
  gridItem: {backgroundColor: 'rgba(255,255,255,0.12)'},
  fill: {...StyleSheet.absoluteFillObject},
  video: {alignItems: 'center', justifyContent: 'center', backgroundColor: '#222'},
  multi: {position: 'absolute', top: 6, right: 6},
  state: {flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, paddingHorizontal: 24},
  error: {fontSize: 14, color: colors.white, textAlign: 'center', paddingHorizontal: 20, paddingTop: 24},
  retry: {fontSize: 14, fontWeight: '600', color: colors.lime},
  empty: {fontSize: 14, color: colors.white, textAlign: 'center', paddingHorizontal: 32, paddingTop: 24},
});
