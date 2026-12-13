import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator, Image, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import {Ionicons, MaterialCommunityIcons} from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../theme';
import {Button} from '../ui';
import {isVideoMedia, isVideoUrl, mergeById} from '../helpers';
import {loadProfile, loadPublicProfile} from '../services/account';
import {loadProfilePosts, saveProfile, uploadAvatar} from '../services/profile';
import Avatar from '../components/Avatar';
import ChangePasswordScreen from './ChangePasswordScreen';
import FollowRequestsScreen from './FollowRequestsScreen';
import UserListScreen from './UserListScreen';

const GAP = 2;
const HIGHLIGHTS = 3;

function Stat({value, label, wide}) {
  return (
    <View style={s.stat}>
      <Text style={[s.statValue, wide && s.statValueWide]}>{value ?? '—'}</Text>
      <Text style={[s.statLabel, wide && s.statLabelWide]}>{label}</Text>
    </View>
  );
}

function Highlight({url, add = false}) {
  return (
    <View style={s.highlight}>
      <View style={[s.highlightCircle, add && s.highlightAdd]}>
        {add
          ? <Ionicons name="add" size={28} color={colors.white} />
          : url
            ? <Image source={{uri: url}} style={s.highlightImage} />
            : null}
      </View>
      <Text style={s.highlightLabel}>Нове</Text>
    </View>
  );
}

function GridItem({post, size, onPress}) {
  const media = post.media ?? [];
  const first = media[0]?.url;
  const video = media.length > 0 && isVideoMedia(media[0]);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Відкрити допис"
      activeOpacity={0.85}
      onPress={() => onPress?.(post)}
      style={{width: size, height: size, backgroundColor: 'rgba(255,255,255,0.12)'}}>
      {first && !video && <Image source={{uri: first}} style={s.fill} resizeMode="cover" />}
      {video && <View style={[s.fill, s.center]}><Ionicons name="play" size={28} color={colors.white} /></View>}
      {media.length > 1 && <Ionicons name="copy-outline" size={16} color={colors.white} style={s.multi} />}
    </TouchableOpacity>
  );
}

export default function ProfileScreen({onProfileChange, onLogout, onCreate, onOpenPost, onOpenProfile, postPatches = {}, version = 0}) {
  const insets = useSafeAreaInsets();
  const [contentWidth, setContentWidth] = useState(0);
  const [gridWidth, setGridWidth] = useState(0);
  const wide = contentWidth >= 700;
  // The desktop sidebar and content padding are outside the post grid.
  const cell = Math.max(0, (gridWidth - GAP * 2) / 3);
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState(null); // null: ще вантажиться
  const [postsCursor, setPostsCursor] = useState(null);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postsError, setPostsError] = useState('');
  const postsRequest = useRef(0);
  const [mode, setMode] = useState('view'); // view | edit
  const [menu, setMenu] = useState(false);
  const [listKind, setListKind] = useState(null);
  const [showRequests, setShowRequests] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const alive = useRef(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const current = await loadProfile();
      const profile = await loadPublicProfile(current.username);
      if (!alive.current) return;
      setUser(profile);
      onProfileChange(profile);
    } catch (failure) {
      if (alive.current) setError(failure.message || 'Не вдалося завантажити профіль.');
    } finally {
      if (alive.current) setLoading(false);
    }
  }

  async function loadPosts(username = user?.username, cursor = null) {
    if (!username) return;
    const request = ++postsRequest.current;
    setPostsLoading(true);
    setPostsError('');
    try {
      const page = await loadProfilePosts(username, cursor);
      if (request !== postsRequest.current) return;
      const items = page.items ?? [];
      setPosts(previous => cursor ? mergeById(previous ?? [], items) : items);
      setPostsCursor(items.length > 0 ? page.nextCursor ?? null : null);
    } catch (failure) {
      if (request === postsRequest.current) {
        setPostsError(failure.message || 'Не вдалося завантажити дописи.');
      }
    } finally {
      if (request === postsRequest.current) setPostsLoading(false);
    }
  }

  useEffect(() => {
    alive.current = true;
    load();
    return () => { alive.current = false; };
  }, []);

  const username = user?.username;

  useEffect(() => {
    if (!username) return undefined;
    setPosts(null);
    setPostsCursor(null);
    loadPosts(username);
    return () => { postsRequest.current++; };
  }, [username, version]);

  function applyUser(updated) {
    const merged = {...user, ...updated};
    setUser(merged);
    onProfileChange(merged);
  }

  async function refreshUser() {
    try {
      const updated = await loadPublicProfile(user.username);
      applyUser(updated);
    } catch (failure) {
      setError(failure.message || 'Не вдалося оновити статистику профілю.');
    }
  }

  if (mode === 'password') {
    return (
      <View style={s.root}>
        <StatusBar barStyle="light-content" />
        <ChangePasswordScreen onBack={() => setMode('view')} onLogout={onLogout} />
      </View>
    );
  }

  if (showRequests) {
    return (
      <View style={s.root}>
        <FollowRequestsScreen
          onBack={() => setShowRequests(false)}
          onChanged={refreshUser}
        />
      </View>
    );
  }

  if (mode === 'edit' && user) {
    return (
      <View style={s.root}>
        <StatusBar barStyle="light-content" />
        <EditProfile
          user={user}
          onBack={() => setMode('view')}
          onSaved={applyUser}
        />
      </View>
    );
  }

  const imageThumbs = (posts ?? [])
    .map(post => post.media?.[0]?.url)
    .filter(url => url && !isVideoUrl(url));

  return (
    <View style={s.root} onLayout={event => setContentWidth(event.nativeEvent.layout.width)}>
      <StatusBar barStyle="light-content" />
      {!user ? (
        <View style={[s.center, s.state, {paddingTop: insets.top}]}>
          {loading
            ? <ActivityIndicator size="large" color={colors.white} />
            : (
              <>
                <Text style={s.stateText}>{error || 'Профіль недоступний.'}</Text>
                <Button label="Повторити" onPress={load} />
              </>
            )}
        </View>
      ) : (
        <ScrollView
          style={s.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[s.content, wide && s.contentWide, {paddingTop: insets.top + (wide ? 32 : 12), paddingBottom: insets.bottom + (wide ? 40 : 130)}]}>
          <View style={[s.top, wide && s.topWide]}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Створити" onPress={onCreate} style={s.plusBtn}>
              <Ionicons name="add" size={24} color={colors.purple} />
            </TouchableOpacity>
            <View style={s.nameRow}>
              <Text numberOfLines={1} style={[s.username, wide && s.usernameWide]}>{user.username}</Text>
              <Ionicons name="chevron-down" size={16} color={colors.white} />
            </View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Меню" onPress={() => setMenu(v => !v)} hitSlop={8}>
              <Ionicons name="menu" size={28} color={colors.white} />
            </TouchableOpacity>
          </View>
          {menu && (
            <View style={s.menu}>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  setMenu(false);
                  setMode('password');
                }}
                style={s.menuItem}>
                <Text style={s.menuText}>Змінити пароль</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" onPress={onLogout} style={s.menuItem}>
                <Ionicons name="log-out-outline" size={20} color={colors.ink} />
                <Text style={s.menuText}>Вийти</Text>
              </TouchableOpacity>
              {!!user.isPrivate && (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    setMenu(false);
                    setShowRequests(true);
                  }}
                  style={s.menuItem}>
                  <Text style={s.menuText}>Запити на підписку</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={[s.head, wide && s.headWide]}>
            <Avatar size={wide ? 120 : 86} photo={user.avatarUrl} ring />
            <View style={[s.stats, wide && s.statsWide]}>
              <Stat value={user.postsCount} label="Пости" wide={wide} />
              <TouchableOpacity accessibilityRole="button" onPress={() => setListKind('followers')} style={s.stat}>
                <Text style={[s.statValue, wide && s.statValueWide]}>{user.followersCount ?? '—'}</Text>
                <Text style={[s.statLabel, wide && s.statLabelWide]}>Підписників</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" onPress={() => setListKind('following')} style={s.stat}>
                <Text style={[s.statValue, wide && s.statValueWide]}>{user.followingCount ?? '—'}</Text>
                <Text style={[s.statLabel, wide && s.statLabelWide]}>Підписок</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[s.about, wide && s.aboutWide]}>
            {!!user.displayName && <Text style={[s.displayName, wide && s.displayNameWide]}>{user.displayName}</Text>}
            {!!user.bio && <Text style={[s.bio, wide && s.bioWide]}>{user.bio}</Text>}
            {!!user.websiteUrl && <Text numberOfLines={1} style={s.link}>{user.websiteUrl}</Text>}
          </View>

          {/* Заглушки «Нове»: в API немає добірок */}
          <View style={s.highlights}>
            <Highlight add />
            {Array.from({length: HIGHLIGHTS}, (_, i) => <Highlight key={i} url={imageThumbs[i]} />)}
          </View>

          <View style={[s.actions, wide && s.actionsWide]}>
            <TouchableOpacity accessibilityRole="button" onPress={() => setMode('edit')} style={s.edit}>
              <Text style={s.editText}>Змінити профіль</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Поділитися профілем" style={s.share}>
              <Ionicons name="share-outline" size={20} color={colors.ink} />
            </TouchableOpacity>
          </View>

          <View style={s.tabs}>
            <View style={[s.tab, s.tabActive]}><Ionicons name="grid-outline" size={22} color={colors.white} /></View>
            <View style={s.tab}><MaterialCommunityIcons name="play-box-outline" size={24} color="rgba(255,255,255,0.55)" /></View>
            <View style={s.tab}><Ionicons name="repeat" size={24} color="rgba(255,255,255,0.55)" /></View>
          </View>

          {postsLoading && <ActivityIndicator color={colors.white} style={{marginTop: 24}} />}
          {!!postsError && (
            <View style={{padding: 16}}>
              <Text accessibilityRole="alert" style={{color: colors.white}}>{postsError}</Text>
              <Button
                label="Повторити"
                onPress={() => loadPosts(username, posts === null ? null : postsCursor)}
              />
            </View>
          )}
          {!postsLoading && !postsError && posts !== null && posts.length === 0 && (
            <Text style={s.empty}>Дописів ще немає. Натисніть «+» і опублікуйте перший.</Text>
          )}
          {posts !== null && posts.length > 0 && (
            <View style={s.grid} onLayout={event => setGridWidth(event.nativeEvent.layout.width)}>
              {gridWidth > 0 && posts.map(post => <GridItem key={post.id} post={{...post, ...postPatches[post.id]}} size={cell} onPress={onOpenPost} />)}
            </View>
          )}
          {!!postsCursor && !postsLoading && !postsError && (
            <View style={{padding: 16}}>
              <Button label="Показати ще" onPress={() => loadPosts(username, postsCursor)} />
            </View>
          )}
        </ScrollView>
      )}
      {listKind && (
        <UserListScreen
          username={user.username}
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

function EditProfile({user, onBack, onSaved}) {
  const insets = useSafeAreaInsets();
  const active = useRef(false);
  const [draft, setDraft] = useState({...user, bio: user.bio ?? '', websiteUrl: user.websiteUrl ?? ''});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  async function run(action) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError('');
    setSaved('');
    try {
      await action();
    } catch (failure) {
      setError(failure.message || 'Сталася помилка. Спробуйте ще раз.');
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  function change(name, value) {
    setSaved('');
    setDraft(previous => ({...previous, [name]: value}));
  }

  const input = name => ({value: draft[name], editable: !busy, onChangeText: value => change(name, value)});

  function selectAvatar() {
    return run(async () => {
      const selection = await ImagePicker.launchImageLibraryAsync({mediaTypes: ['images']});
      if (selection.canceled) return;
      const updated = await uploadAvatar(selection.assets[0]);
      setDraft(previous => ({...previous, avatarUrl: updated.avatarUrl}));
      onSaved(updated);
      setSaved('Аватар збережено.');
    });
  }

  function save() {
    return run(async () => {
      const updated = await saveProfile(draft);
      setDraft({...updated, bio: updated.bio ?? '', websiteUrl: updated.websiteUrl ?? ''});
      onSaved(updated);
      setSaved('Профіль збережено.');
    });
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[s.editPanel, {paddingTop: insets.top + 12, width: '100%', maxWidth: 760, alignSelf: 'center'}]}>
      <View style={s.editHeader}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Назад" onPress={onBack} disabled={busy} style={s.back}>
          <Ionicons name="chevron-back" size={18} color={colors.purple} />
        </TouchableOpacity>
        <Text style={s.editTitle}>Змінити профіль</Text>
        <View style={{width: 28}} />
      </View>

      <View style={s.editAvatar}>
        <Avatar size={96} photo={draft.avatarUrl} />
        <TouchableOpacity accessibilityRole="button" onPress={selectAvatar} disabled={busy} hitSlop={8}>
          <Text style={s.link}>{draft.avatarUrl ? 'Замінити фото' : 'Додати фото'}</Text>
        </TouchableOpacity>
      </View>

      <Label text="Ім’я користувача"><TextInput accessibilityLabel="Ім’я користувача" autoCapitalize="none" style={s.input} {...input('username')} /></Label>
      <Label text="Ім’я профілю"><TextInput accessibilityLabel="Ім’я профілю" style={s.input} {...input('displayName')} /></Label>
      <Label text="Про себе"><TextInput accessibilityLabel="Про себе" multiline style={[s.input, s.multiline]} {...input('bio')} /></Label>
      <Label text="Вебсайт"><TextInput accessibilityLabel="Вебсайт" autoCapitalize="none" keyboardType="url" style={s.input} {...input('websiteUrl')} /></Label>

      <View style={s.privateRow}>
        <Text style={s.label}>Приватний профіль</Text>
        <Switch
          accessibilityLabel="Приватний профіль"
          value={!!draft.isPrivate}
          disabled={busy}
          trackColor={{true: colors.lime, false: 'rgba(255,255,255,0.3)'}}
          onValueChange={value => change('isPrivate', value)}
        />
      </View>

      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      {!error && !!saved && <Text accessibilityLiveRegion="polite" style={s.saved}>{saved}</Text>}
      {busy && <ActivityIndicator color={colors.white} />}
      <Button label="Зберегти профіль" onPress={save} disabled={busy} />
    </ScrollView>
  );
}

function Label({text, children}) {
  return (
    <View style={{gap: 6}}>
      <Text style={s.label}>{text}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  root: {flex: 1, minWidth: 0, backgroundColor: colors.purple},
  scroll: {flex: 1, minWidth: 0},
  content: {width: '100%', maxWidth: 960, alignSelf: 'center'},
  contentWide: {paddingHorizontal: 32},
  topWide: {height: 48},
  usernameWide: {fontSize: 22},
  headWide: {gap: 40, marginTop: 28},
  statsWide: {maxWidth: 480, justifyContent: 'space-between'},
  statValueWide: {fontSize: 24},
  statLabelWide: {fontSize: 14},
  aboutWide: {marginTop: 20, gap: 6},
  displayNameWide: {fontSize: 18},
  bioWide: {fontSize: 15, lineHeight: 22},
  actionsWide: {maxWidth: 460, marginTop: 24},
  fill: {...StyleSheet.absoluteFillObject},
  center: {alignItems: 'center', justifyContent: 'center'},
  state: {flex: 1, gap: 16, paddingHorizontal: 24},
  stateText: {fontSize: 14, color: colors.white, textAlign: 'center'},

  top: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, height: 40},
  plusBtn: {width: 36, height: 36, borderRadius: 18, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center'},
  nameRow: {flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1, paddingHorizontal: 12},
  username: {fontSize: 16, fontWeight: '600', color: colors.white},
  menu: {alignSelf: 'flex-end', marginRight: 20, marginTop: 4, backgroundColor: colors.white, borderRadius: 8, paddingHorizontal: 12},
  menuItem: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12},
  menuText: {fontSize: 14, color: colors.ink},

  head: {flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: 20, marginTop: 16},
  stats: {flex: 1, flexDirection: 'row', justifyContent: 'space-around'},
  stat: {alignItems: 'center', gap: 2},
  statValue: {fontSize: 16, fontWeight: '700', color: colors.white},
  statLabel: {fontSize: 12, color: colors.white},

  about: {paddingHorizontal: 20, marginTop: 12, gap: 2},
  displayName: {fontSize: 14, fontWeight: '700', color: colors.white},
  bio: {fontSize: 12, color: colors.white},
  link: {fontSize: 12, color: '#C9B8FF'},

  highlights: {flexDirection: 'row', gap: 16, paddingHorizontal: 20, marginTop: 16},
  highlight: {alignItems: 'center', gap: 4},
  highlightCircle: {width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: colors.white, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  highlightAdd: {borderColor: 'rgba(255,255,255,0.7)', backgroundColor: 'transparent'},
  highlightImage: {width: '100%', height: '100%'},
  highlightLabel: {fontSize: 12, color: colors.white},

  actions: {flexDirection: 'row', gap: 8, paddingHorizontal: 20, marginTop: 16},
  edit: {flex: 1, height: 36, borderRadius: 8, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center'},
  editText: {fontSize: 14, fontWeight: '500', color: colors.ink},
  share: {width: 36, height: 36, borderRadius: 8, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center'},

  tabs: {flexDirection: 'row', marginTop: 16, marginBottom: GAP},
  tab: {flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent'},
  tabActive: {borderBottomColor: colors.lime},

  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: GAP},
  multi: {position: 'absolute', top: 6, right: 6},
  empty: {fontSize: 14, color: colors.white, textAlign: 'center', paddingHorizontal: 32, paddingTop: 32},

  editPanel: {paddingHorizontal: 20, paddingBottom: 130, gap: 16},
  editHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  editTitle: {fontSize: 16, fontWeight: '700', color: colors.white},
  back: {width: 28, height: 28, borderRadius: 14, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center'},
  editAvatar: {alignItems: 'center', gap: 8},
  label: {fontSize: 14, color: colors.white},
  input: {backgroundColor: colors.white, color: colors.ink, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44, fontSize: 14},
  multiline: {minHeight: 72, textAlignVertical: 'top'},
  privateRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  error: {fontSize: 13, color: colors.error},
  saved: {fontSize: 13, color: colors.lime},
});
