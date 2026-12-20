import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, Image, useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, desktopColors} from '../theme';
import Avatar from '../components/Avatar';
import PublicProfile from './PublicProfile';
import {searchUsers, loadFeed} from '../services/account';
import {isVideoMedia} from '../helpers';

export default function SearchScreen({desktop: desktopLayout, onOpenProfile, onOpenPost, currentUsername, version = 0, postPatches = {}}) {
  const insets = useSafeAreaInsets();
  const {width} = useWindowDimensions();
  const desktop = desktopLayout && width >= 960;
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const request = useRef(0);
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [activeChip, setActiveChip] = useState('Всі');
  const [selectedUser, setSelectedUser] = useState(null);
  const CHIPS = ['Всі', 'Популярне', 'Їжа', 'Технології', 'Розваги', 'Popular'];

  useEffect(() => {
    if (!desktop) { setPostsLoading(false); return undefined; }
    let alive = true;
    loadFeed(null, 30).then(result => {
      if (alive) setPosts(result.items ?? []);
    }).catch(() => {}).finally(() => {
      if (alive) setPostsLoading(false);
    });
    return () => { alive = false; };
  }, [desktop]);

  useEffect(() => {
    const value = query.trim();
    const current = ++request.current;
    if (!value) {
      setUsers([]);
      setError('');
      setLoading(false);
      return undefined;
    }

    setUsers([]);
    setLoading(true);
    const timer = setTimeout(async () => {
      setError('');
      try {
        const results = await searchUsers(value);
        if (current === request.current) setUsers(results);
      } catch (failure) {
        if (current === request.current) setError(failure.message || 'Не вдалося виконати пошук.');
      } finally {
        if (current === request.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, retry]);

  return (
    <>
    <ScrollView
      style={[s.root, desktop && s.rootDesktop]}
      contentContainerStyle={[s.content, {paddingTop: insets.top + (desktop ? 32 : 16)}]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      <Text accessibilityRole="header" style={[s.title, desktop && s.titleDesktop]}>Пошук</Text>
      <View style={[s.searchBox, desktop && s.searchBoxDesktop]}>
        <Ionicons name="search-outline" size={20} color={colors.mutedText} />
        <TextInput
          accessibilityLabel="Пошук користувачів"
          value={query}
          onChangeText={setQuery}
          placeholder="Ім’я користувача"
          placeholderTextColor={colors.placeholder}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={[s.input, desktop && s.inputDesktop]}
        />
        {!!query && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Очистити пошук" onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={20} color={colors.mutedText} />
          </TouchableOpacity>
        )}
      </View>
      {desktop && !query.trim() && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} style={s.chipsWrap}>
          {CHIPS.map(chip => (
            <TouchableOpacity
              key={chip}
              accessibilityRole="button"
              onPress={() => setActiveChip(chip)}
              style={[s.chip, activeChip === chip && s.chipActive]}>
              <Text style={[s.chipText, activeChip === chip && s.chipTextActive]}>{chip}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
      {loading && <ActivityIndicator color={colors.purple} style={{marginTop: 24}} />}
      {!!error && <TouchableOpacity accessibilityRole="button" onPress={() => setRetry(value => value + 1)}><Text accessibilityRole="alert" style={[s.message, desktop && s.messageDesktop]}>{error} Натисніть, щоб повторити.</Text></TouchableOpacity>}
      {!loading && !error && !!query.trim() && users.length === 0 && (
        <Text style={[s.message, desktop && s.messageDesktop]}>Користувачів не знайдено.</Text>
      )}
      {!query.trim() && <Text style={[s.hint, desktop && s.messageDesktop]}>Знайдіть профіль за ім’ям користувача.</Text>}
      {!desktop ? (
      <View style={s.results}>
        {users.map(user => (
          <TouchableOpacity
            key={user.id}
            accessibilityRole="button"
            accessibilityLabel={`Відкрити профіль ${user.username}`}
            onPress={() => setSelectedUser(user)}
            style={[s.userRow, desktop && s.userRowDesktop]}>
            <Avatar size={44} photo={user.avatarUrl} />
            <View style={s.userText}>
              <Text style={[s.username, desktop && s.usernameDesktop]}>{user.username}</Text>
              {!!user.displayName && <Text style={[s.displayName, desktop && s.displayNameDesktop]}>{user.displayName}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </TouchableOpacity>
        ))}
      </View>
      ) : !query.trim() ? (
        <View style={s.exploreGrid}>
          {postsLoading
            ? <ActivityIndicator color={colors.lime} style={{marginTop: 40}} />
            : posts.map((post, index) => {
              const media = post.media?.[0];
              const video = media && isVideoMedia(media);
              const tall = index % 7 === 2 || index % 7 === 5;
              const wide = index % 7 === 0;
              return (
                <TouchableOpacity
                  key={post.id}
                  accessibilityRole="button"
                  accessibilityLabel="Відкрити допис"
                  onPress={() => onOpenPost?.(post)}
                  style={[s.exploreItem, tall && s.exploreTall, wide && s.exploreWide]}>
                  {media?.url
                    ? video
                      ? <View style={[s.exploreImage, s.exploreVideo]}><Ionicons name="play" size={30} color={colors.white} /></View>
                      : <Image source={{uri: media.url}} resizeMode="cover" style={s.exploreImage} />
                    : <View style={[s.exploreImage, s.explorePlaceholder]}><Ionicons name="image-outline" size={36} color={colors.white} /></View>}
                  {!!post.caption && tall && <View style={s.exploreCaption}><Text numberOfLines={4} style={s.exploreCaptionText}>{post.caption}</Text></View>}
                </TouchableOpacity>
              );
            })}
        </View>
      ) : (
        <View style={[s.results, s.resultsDesktop]}>
          {users.map(user => (
            <TouchableOpacity
              key={user.id}
              accessibilityRole="button"
              accessibilityLabel={`Відкрити профіль ${user.username}`}
              onPress={() => setSelectedUser(user)}
              style={[s.userRow, s.userRowDesktop]}>
              <Avatar size={44} photo={user.avatarUrl} />
              <View style={s.userText}>
                <Text style={[s.username, s.usernameDesktop]}>{user.username}</Text>
                {!!user.displayName && <Text style={[s.displayName, s.displayNameDesktop]}>{user.displayName}</Text>}
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
    {!!selectedUser && (
      <PublicProfile
        user={selectedUser}
        currentUsername={currentUsername}
        version={version}
        postPatches={postPatches}
        onBack={() => setSelectedUser(null)}
        onOpenPost={onOpenPost}
        onOpenProfile={profile => setSelectedUser(profile)}
      />
    )}
    </>
  );
}

const s = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.page, paddingHorizontal: 20},
  rootDesktop: {backgroundColor: colors.purple},
  content: {alignItems: 'center', paddingBottom: 24},
  chipsWrap: {width: '100%', maxWidth: 1100, marginTop: 16, marginBottom: 8},
  chips: {gap: 8, alignItems: 'center', paddingRight: 16},
  chip: {height: 38, borderRadius: 19, paddingHorizontal: 16, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center'},
  chipActive: {backgroundColor: colors.lime},
  chipText: {fontSize: 14, color: '#1D1D1F', fontWeight: '600'},
  chipTextActive: {color: '#1D1D1F'},
  exploreGrid: {width: '100%', maxWidth: 1100, flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10},
  exploreItem: {width: '19.1%', height: 176, borderRadius: 10, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.12)'},
  exploreWide: {width: '39.3%'},
  exploreTall: {height: 266},
  exploreImage: {width: '100%', height: '100%'},
  exploreVideo: {backgroundColor: '#111', alignItems: 'center', justifyContent: 'center'},
  explorePlaceholder: {backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center'},
  exploreCaption: {position: 'absolute', left: 0, right: 0, bottom: 0, padding: 10, backgroundColor: 'rgba(255,255,255,0.92)'},
  exploreCaptionText: {fontSize: 17, lineHeight: 21, color: '#111', fontWeight: '700'},
  title: {width: '100%', maxWidth: 760, fontSize: 24, fontWeight: '700', color: colors.ink, marginBottom: 16},
  titleDesktop: {display: 'none'},
  searchBox: {width: '100%', maxWidth: 760, height: 46, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#EFEFF2'},
  searchBoxDesktop: {maxWidth: 1100, height: 48, borderRadius: 18, backgroundColor: colors.white},
  input: {flex: 1, height: '100%', fontSize: 15, color: colors.ink},
  inputDesktop: {color: colors.ink},
  hint: {fontSize: 14, color: colors.mutedText, textAlign: 'center', marginTop: 28},
  message: {fontSize: 14, color: colors.mutedText, textAlign: 'center', marginTop: 24},
  messageDesktop: {color: colors.white},
  results: {width: '100%', maxWidth: 760, marginTop: 12},
  resultsDesktop: {maxWidth: 1100, marginTop: 24},
  userRow: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10},
  userRowDesktop: {borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.2)'},
  userText: {flex: 1, gap: 3},
  username: {fontSize: 14, fontWeight: '600', color: colors.ink},
  displayName: {fontSize: 12, color: colors.mutedText},
  usernameDesktop: {color: colors.white},
  displayNameDesktop: {color: desktopColors.muted},
});
