import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator, Image, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import {Ionicons, MaterialCommunityIcons} from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, desktopColors} from '../theme';
import {Button} from '../ui';
import {isVideoMedia, isVideoUrl, mergeById} from '../helpers';
import {loadProfile, loadPublicProfile} from '../services/account';
import {loadProfilePosts, saveProfile, uploadAvatar} from '../services/profile';
import Avatar from '../components/Avatar';
import {StoryRail} from '../components/Stories';
import ChangePasswordScreen from './ChangePasswordScreen';
import FollowRequestsScreen from './FollowRequestsScreen';
import ProfileSettings from './ProfileSettings';
import SettingsForm, {settingsInputStyle} from './SettingsForm';
import UserListScreen from './UserListScreen';

const GAP = 2;
const DESKTOP_GRID_GAP = 4;

function Stat({value, label, wide}) {
  return (
    <View style={s.stat}>
      <Text style={[s.statValue, wide && s.statValueWide]}>{value ?? '—'}</Text>
      <Text style={[s.statLabel, wide && s.statLabelWide]}>{label}</Text>
    </View>
  );
}

function Highlight({url, add = false, wide = false}) {
  return (
    <View style={s.highlight}>
      <View style={[s.highlightCircle, wide && s.highlightCircleWide, add && s.highlightAdd]}>
        {add
          ? <Ionicons name="add" size={wide ? 36 : 28} color={colors.white} />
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
      style={{width: size, height: size, backgroundColor: '#17121F', overflow: 'hidden'}}>
      {first && !video && <Image source={{uri: first}} style={s.fill} resizeMode="cover" />}
      {video && (
        <View style={[s.fill, s.center]}>
          {first ? <Image source={{uri: first}} style={s.fill} resizeMode="cover" /> : null}
          <View style={s.videoShade} />
          <View style={s.videoPlay}><Ionicons name="play" size={28} color={colors.white} /></View>
        </View>
      )}
      {media.length > 1 && <Ionicons name="copy-outline" size={16} color={colors.white} style={s.multi} />}
    </TouchableOpacity>
  );
}

export default function ProfileScreen({desktop: desktopLayout, onProfileChange, onLogout, onCreate, onOpenPost, onOpenProfile, stories = [], onCreateStory, onOpenStories, settingsRequest, onSettingsHandled, postPatches = {}, version = 0}) {
  const insets = useSafeAreaInsets();
  const [gridWidth, setGridWidth] = useState(0);
  const wide = desktopLayout;
  // The desktop sidebar and content padding are outside the post grid.
  const gridGap = wide ? DESKTOP_GRID_GAP : GAP;
  const gridColumns = wide ? 4 : 3;
  const cell = Math.max(0, (gridWidth - gridGap * (gridColumns - 1)) / gridColumns);
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState(null); // null: ще вантажиться
  const [postsCursor, setPostsCursor] = useState(null);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postsError, setPostsError] = useState('');
  const postsRequest = useRef(0);
  const [mode, setMode] = useState('view');
  const [settingsReturn, setSettingsReturn] = useState('view');
  const [listKind, setListKind] = useState(null);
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

  useEffect(() => {
    if (settingsRequest) {
      setMode('settings');
      onSettingsHandled?.();
    }
  }, [settingsRequest, onSettingsHandled]);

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
      <View style={[s.root, wide && s.rootWide]}>
        <StatusBar barStyle="light-content" />
        <ChangePasswordScreen onBack={() => setMode('account')} onLogout={onLogout} />
      </View>
    );
  }

  if (mode === 'requests') {
    return (
      <View style={[s.root, wide && s.rootWide]}>
        <FollowRequestsScreen
          onBack={() => setMode('privacy')}
          onChanged={refreshUser}
        />
      </View>
    );
  }

  if (mode === 'edit' && user) {
    return (
      <View style={[s.root, wide && s.rootWide]}>
        <StatusBar barStyle="light-content" />
        <EditProfile
          user={user}
          onBack={() => setMode(settingsReturn)}
          onSaved={applyUser}
        />
      </View>
    );
  }

  const imageThumbs = (posts ?? [])
    .map(post => post.media?.[0]?.url)
    .filter(url => url && !isVideoUrl(url));

  if (mode !== 'view' && user) {
    const parent = {
      settings: 'view',
      account: 'settings',
      personal: 'settings',
      privacy: 'personal',
      saved: 'personal',
      archive: 'personal',
    };
    return (
      <View style={[s.root, wide && s.rootWide]}>
        <StatusBar barStyle="light-content" />
        <ProfileSettings
          key={mode}
          page={mode}
          user={user}
          onOpen={page => {
            if (page === 'edit') setSettingsReturn('account');
            setMode(page);
          }}
          onBack={() => setMode(parent[mode])}
          onSaved={applyUser}
          onLogout={onLogout}
          onOpenPost={post => {
            setMode('view');
            onOpenPost?.(post);
          }}
        />
      </View>
    );
  }

  const about = user && (
    <View style={[s.about, wide && s.aboutWide]}>
      {!!user.displayName && <Text style={[s.displayName, wide && s.displayNameWide]}>{user.displayName}</Text>}
      {!!user.bio && <Text style={[s.bio, wide && s.bioWide]}>{user.bio}</Text>}
      {!!user.websiteUrl && <Text numberOfLines={1} style={s.link}>{user.websiteUrl}</Text>}
    </View>
  );

  const stats = user && (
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
  );

  return (
    <View style={[s.root, wide && s.rootWide]}>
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
          contentContainerStyle={[s.content, wide && s.contentWide, {paddingTop: insets.top + (wide ? 64 : 12), paddingBottom: insets.bottom + (wide ? 40 : 130)}]}>
          <View style={[s.top, wide && s.topWide]}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Створити" onPress={onCreate} style={s.plusBtn}>
              <Ionicons name="add" size={24} color={colors.purple} />
            </TouchableOpacity>
            <View style={s.nameRow}>
              <Text numberOfLines={1} style={[s.username, wide && s.usernameWide]}>{user.username}</Text>
              <Ionicons name="chevron-down" size={16} color={colors.white} />
            </View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Налаштування та дії" onPress={() => setMode('settings')} hitSlop={8}>
              <Ionicons name="menu" size={28} color={colors.white} />
            </TouchableOpacity>
          </View>
          <View style={[s.head, wide && s.headWide]}>
            <Avatar size={wide ? 152 : 86} photo={user.avatarUrl} ring={!wide} />
            {wide ? (
              <View style={s.profileInfoWide}>
                <View style={s.profileTitleRow}>
                  <Text numberOfLines={1} style={[s.username, s.usernameWide]}>{user.username}</Text>
                  <Ionicons name="checkmark-circle" size={20} color="#1DA1F2" />
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel="Налаштування профілю" onPress={() => setMode('settings')} style={s.settingsButtonWide}>
                    <Ionicons name="ellipsis-horizontal" size={22} color={colors.white} />
                  </TouchableOpacity>
                  <TouchableOpacity accessibilityRole="button" onPress={() => { setSettingsReturn('view'); setMode('edit'); }} style={s.editWide}>
                    <Text style={s.editText}>Змінити профіль</Text>
                  </TouchableOpacity>
                </View>
                {stats}
                {about}
              </View>
            ) : stats}
          </View>
          {!wide && about}

          <StoryRail
            stories={stories}
            photo={user.avatarUrl}
            onCreate={onCreateStory}
            onOpen={onOpenStories}
            dark
            compact={wide}
          />

          <View style={[s.actions, wide && s.actionsWide, wide && {display: 'none'}]}>
            <TouchableOpacity accessibilityRole="button" onPress={() => { setSettingsReturn('view'); setMode('edit'); }} style={s.edit}>
              <Text style={s.editText}>Змінити профіль</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Поділитися профілем" style={s.share}>
              <Ionicons name="share-outline" size={20} color={colors.ink} />
            </TouchableOpacity>
          </View>

          <View style={[s.tabs, wide && s.tabsWide]}>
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
            <View style={[s.grid, {gap: gridGap}]} onLayout={event => setGridWidth(event.nativeEvent.layout.width)}>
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
    <SettingsForm title="Змінити профіль" onBack={onBack} busy={busy}>
      <View style={s.editAvatar}>
        <Avatar size={96} photo={draft.avatarUrl} />
        <TouchableOpacity accessibilityRole="button" onPress={selectAvatar} disabled={busy} hitSlop={8}>
          <Text style={s.link}>{draft.avatarUrl ? 'Замінити фото' : 'Додати фото'}</Text>
        </TouchableOpacity>
      </View>

      <View style={s.fieldRow}>
        <Label text="Ім’я користувача" style={s.nameField}>
          <TextInput accessibilityLabel="Ім’я користувача" autoCapitalize="none" style={settingsInputStyle} {...input('username')} />
        </Label>
        <Label text="Ім’я профілю" style={s.nameField}>
          <TextInput accessibilityLabel="Ім’я профілю" style={settingsInputStyle} {...input('displayName')} />
        </Label>
      </View>
      <Label text="Про себе">
        <TextInput accessibilityLabel="Про себе" multiline style={[settingsInputStyle, s.multiline]} {...input('bio')} />
      </Label>
      <Label text="Вебсайт">
        <TextInput accessibilityLabel="Вебсайт" autoCapitalize="none" keyboardType="url" style={settingsInputStyle} {...input('websiteUrl')} />
      </Label>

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
    </SettingsForm>
  );
}

function Label({text, style, children}) {
  return (
    <View style={[s.field, style]}>
      <Text style={s.label}>{text}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  root: {flex: 1, minWidth: 0, backgroundColor: colors.purple},
  rootWide: {backgroundColor: desktopColors.background},
  scroll: {flex: 1, minWidth: 0},
  content: {width: '100%', maxWidth: 960, alignSelf: 'center'},
  contentWide: {maxWidth: 935, width: '100%', paddingHorizontal: 0},
  topWide: {display: 'none'},
  usernameWide: {fontSize: 22},
  headWide: {gap: 76, marginTop: 0, paddingHorizontal: 38},
  profileInfoWide: {flex: 1, minWidth: 0, gap: 16},
  profileTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 16},
  settingsButtonWide: {paddingHorizontal: 4},
  editWide: {height: 38, paddingHorizontal: 16, borderRadius: 10, backgroundColor: desktopColors.surface, alignItems: 'center', justifyContent: 'center'},
  statsWide: {flex: 0, justifyContent: 'flex-start', gap: 32},
  statValueWide: {fontSize: 24},
  statLabelWide: {fontSize: 14},
  aboutWide: {marginTop: 0, paddingHorizontal: 0, gap: 4},
  displayNameWide: {fontSize: 18},
  bioWide: {fontSize: 15, lineHeight: 22},
  highlightsWide: {paddingHorizontal: 38, marginTop: 32, gap: 30},
  actionsWide: {width: 280, paddingHorizontal: 0, marginTop: 16},
  tabsWide: {marginTop: 22, marginBottom: 12},
  fill: {...StyleSheet.absoluteFillObject},
  videoShade: {...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.18)'},
  videoPlay: {width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(0,0,0,0.48)', alignItems: 'center', justifyContent: 'center'},
  center: {alignItems: 'center', justifyContent: 'center'},
  state: {flex: 1, gap: 16, paddingHorizontal: 24},
  stateText: {fontSize: 14, color: colors.white, textAlign: 'center'},

  top: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, height: 40},
  plusBtn: {width: 36, height: 36, borderRadius: 18, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center'},
  nameRow: {flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1, paddingHorizontal: 12},
  username: {fontSize: 16, fontWeight: '600', color: colors.white},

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
  highlightCircleWide: {width: 82, height: 82, borderRadius: 41},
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

  grid: {flexDirection: 'row', flexWrap: 'wrap'},
  multi: {position: 'absolute', top: 6, right: 6},
  empty: {fontSize: 14, color: colors.white, textAlign: 'center', paddingHorizontal: 32, paddingTop: 32},

  editAvatar: {alignSelf: 'flex-start', alignItems: 'center', gap: 8},
  fieldRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 12},
  field: {gap: 6, minWidth: 0},
  nameField: {flexBasis: 240, flexGrow: 1, flexShrink: 1},
  label: {fontSize: 14, color: colors.white},
  multiline: {minHeight: 72, textAlignVertical: 'top'},
  privateRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  error: {fontSize: 13, color: colors.error},
  saved: {fontSize: 13, color: colors.lime},
});
