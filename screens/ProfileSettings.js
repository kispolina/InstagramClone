import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View, useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {colors, desktopColors} from '../theme';
import {isVideoMedia} from '../helpers';
import {saveProfile} from '../services/profile';
import {loadSavedPosts} from '../services/social';
import SettingsForm from './SettingsForm';

const titles = {
  settings: 'Налаштування та дії',
  account: 'Обліковий запис',
  personal: 'Персональні налаштування',
  privacy: 'Конфіденційність облікового запису',
  saved: 'Збережене',
  archive: 'Архів',
};

function Row({label, icon, onPress, desktop = false, active = false}) {
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} style={[s.row, desktop && s.desktopRow, desktop && active && s.desktopRowActive]}>
      <Ionicons name={icon} size={20} color={desktop ? desktopColors.muted : colors.white} />
      <Text style={[s.label, desktop && s.desktopLabel, desktop && active && s.desktopLabelActive]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={desktop ? desktopColors.muted : colors.white} />
    </TouchableOpacity>
  );
}

function SavedPosts({onOpenPost}) {
  const [posts, setPosts] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [width, setWidth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const cell = Math.max(0, (width - 8) / 3);

  async function load(nextCursor = null) {
    if (nextCursor) setLoadingMore(true);
    else setLoading(true);
    setError('');
    try {
      const page = await loadSavedPosts(nextCursor);
      setPosts(previous => nextCursor ? previous.concat(page.items ?? []) : page.items ?? []);
      setCursor(page.nextCursor ?? null);
    } catch (failure) {
      setError(failure.message || 'Не вдалося завантажити збережені дописи.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  useEffect(() => { load(); }, []);

  return (
    <View style={s.savedContent} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {loading && <ActivityIndicator color={colors.lime} />}
      {!!error && (
        <TouchableOpacity accessibilityRole="button" onPress={() => load()}>
          <Text accessibilityRole="alert" style={s.savedMessage}>{error} Натисніть, щоб повторити.</Text>
        </TouchableOpacity>
      )}
      {!loading && !error && posts.length === 0 && <Text style={s.savedMessage}>Збережених дописів ще немає.</Text>}
      {!!posts.length && width > 0 && (
        <View style={s.savedGrid}>
          {posts.map(post => {
            const media = post.media?.[0];
            return (
              <TouchableOpacity
                key={post.id}
                accessibilityRole="button"
                accessibilityLabel="Відкрити збережений допис"
                onPress={() => onOpenPost?.(post)}
                style={[s.savedItem, {width: cell, height: cell}]}>
                {media?.url && !isVideoMedia(media)
                  ? <Image source={{uri: media.url}} resizeMode="cover" style={StyleSheet.absoluteFill} />
                  : <Ionicons name={isVideoMedia(media) ? 'play' : 'image-outline'} size={28} color={desktopColors.muted} />}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
      {!!cursor && (
        <TouchableOpacity accessibilityRole="button" onPress={() => load(cursor)} disabled={loadingMore} style={s.loadMore}>
          {loadingMore
            ? <ActivityIndicator size="small" color={colors.lime} />
            : <Text style={s.savedMessage}>Завантажити ще</Text>}
        </TouchableOpacity>
      )}
    </View>
  );
}

export default function ProfileSettings({page, user, onOpen, onBack, onSaved, onLogout, onOpenPost}) {
  const {width} = useWindowDimensions();
  const desktop = width >= 960;
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [settingsQuery, setSettingsQuery] = useState('');

  async function updatePrivacy(isPrivate) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const updated = await saveProfile({
        ...user,
        bio: user.bio ?? '',
        websiteUrl: user.websiteUrl ?? '',
        isPrivate,
      });
      onSaved(updated);
    } catch (failure) {
      setError(failure.message || 'Не вдалося зберегти приватність.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const row = (target, icon, label = titles[target]) =>
    <Row label={label} icon={icon} desktop={desktop} active={page === target} onPress={() => onOpen(target)} />;
  const matches = label => !settingsQuery || label.toLowerCase().includes(settingsQuery.trim().toLowerCase());
  const accountItems = [
    {target: 'account', icon: 'lock-closed-outline', label: 'Обліковий запис і безпека'},
    {target: 'privacy', icon: 'shield-outline', label: 'Конфіденційність'},
  ];
  const contentItems = [
    {target: 'saved', icon: 'bookmark-outline', label: 'Збережене'},
    {target: 'archive', icon: 'archive-outline', label: 'Архів'},
  ];

  const content = (
    <>
      {page === 'settings' && (
        <>
          {row('account', 'person-circle-outline')}
          {row('personal', 'options-outline')}
          <Row label="Вийти" icon="log-out-outline" onPress={onLogout} />
        </>
      )}
      {page === 'account' && (
        <>
          <Text style={s.text}>@{user.username}</Text>
          {row('edit', 'create-outline', 'Змінити профіль')}
          {row('password', 'key-outline', 'Змінити пароль')}
        </>
      )}
      {page === 'personal' && (
        <>
          {row('privacy', 'lock-closed-outline')}
          {row('saved', 'bookmark-outline')}
          {row('archive', 'archive-outline')}
        </>
      )}
      {page === 'privacy' && (
        <>
          <View style={s.row}>
            <Text style={s.label}>Приватний профіль</Text>
            <Switch
              accessibilityLabel="Приватний профіль"
              value={Boolean(user.isPrivate)}
              disabled={busy}
              trackColor={{true: colors.lime}}
              onValueChange={updatePrivacy}
            />
          </View>
          {Boolean(user.isPrivate) && row('requests', 'people-outline', 'Запити на підписку')}
          {busy && <Text accessibilityLiveRegion="polite" style={s.text}>Збереження…</Text>}
          {Boolean(error) && <Text accessibilityRole="alert" style={s.text}>{error}</Text>}
        </>
      )}
      {page === 'saved' && <SavedPosts onOpenPost={onOpenPost} />}
      {page === 'archive' && <Text style={s.text}>Макет розділу. Перегляд архіву ще не підключено.</Text>}
    </>
  );

  if (desktop) {
    return (
      <View style={s.desktopRoot}>
        <ScrollView style={s.desktopMenu} contentContainerStyle={s.desktopMenuContent}>
          <Text style={s.desktopMenuTitle}>Налаштування</Text>
          <View style={s.desktopMenuSearch}>
            <Ionicons name="search-outline" size={18} color={desktopColors.muted} />
            <TextInput
              accessibilityLabel="Пошук налаштувань"
              value={settingsQuery}
              onChangeText={setSettingsQuery}
              placeholder="Пошук налаштувань"
              placeholderTextColor={desktopColors.muted}
              style={s.desktopMenuSearchInput}
            />
          </View>
          <View style={s.desktopAccount}>
            <View style={s.desktopAvatar}><Text style={s.desktopAvatarText}>{user.username?.[0]?.toUpperCase() || 'Y'}</Text></View>
            <View style={{flex: 1}}>
              <Text style={s.desktopAccountName}>{user.username}</Text>
              <Text style={s.desktopAccountHint}>Обліковий запис, пароль, сеанси</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={desktopColors.muted} />
          </View>
          {accountItems.some(item => matches(item.label)) && <Text style={s.desktopGroup}>АКАУНТ</Text>}
          {accountItems.filter(item => matches(item.label)).map(item => (
            <Row key={item.target} desktop active={page === item.target} label={item.label} icon={item.icon} onPress={() => onOpen(item.target)} />
          ))}
          {contentItems.some(item => matches(item.label)) && <Text style={s.desktopGroup}>КОНТЕНТ І ЧАС</Text>}
          {contentItems.filter(item => matches(item.label)).map(item => (
            <Row key={item.target} desktop active={page === item.target} label={item.label} icon={item.icon} onPress={() => onOpen(item.target)} />
          ))}
          <View style={s.desktopMenuSpacer} />
          <Row desktop label="Вийти" icon="log-out-outline" onPress={onLogout} />
        </ScrollView>
        <ScrollView style={s.desktopDetail} contentContainerStyle={s.desktopDetailContent}>
          <View style={s.desktopDetailInner}>
            <View style={s.desktopDetailHeader}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Назад до профілю" onPress={onBack} style={s.desktopBack}>
                <Ionicons name="chevron-back" size={20} color={colors.white} />
              </TouchableOpacity>
              <Text accessibilityRole="header" style={s.desktopDetailTitle}>{titles[page]}</Text>
            </View>
            {content}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <SettingsForm title={titles[page]} onBack={onBack} busy={busy}>
      {content}
    </SettingsForm>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  label: {flex: 1, color: colors.white, fontSize: 16},
  text: {color: colors.white, fontSize: 15},
  desktopRoot: {flex: 1, flexDirection: 'row', backgroundColor: desktopColors.background},
  desktopMenu: {width: 343, backgroundColor: desktopColors.sidebar, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: desktopColors.border},
  desktopMenuContent: {minHeight: '100%', paddingHorizontal: 16, paddingTop: 80, paddingBottom: 20, gap: 4},
  desktopMenuTitle: {fontSize: 24, fontWeight: '700', color: colors.white, marginBottom: 31},
  desktopMenuSearch: {height: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, marginBottom: 24, borderRadius: 14, backgroundColor: desktopColors.surface},
  desktopMenuSearchInput: {flex: 1, height: '100%', fontSize: 14, color: colors.white, outlineStyle: 'none'},
  desktopAccount: {minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 18, borderRadius: 16, backgroundColor: '#24183F'},
  desktopAvatar: {width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.purple},
  desktopAvatarText: {fontSize: 18, fontWeight: '700', color: colors.lime},
  desktopAccountName: {fontSize: 15, fontWeight: '700', color: colors.white},
  desktopAccountHint: {fontSize: 12, color: desktopColors.muted, marginTop: 4},
  desktopGroup: {fontSize: 11, fontWeight: '700', color: desktopColors.muted, marginTop: 12, marginBottom: 4, paddingHorizontal: 4},
  desktopRow: {minHeight: 52, borderRadius: 10, backgroundColor: 'transparent', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: desktopColors.border},
  desktopRowActive: {backgroundColor: '#32294A'},
  desktopLabel: {fontSize: 14, color: colors.white},
  desktopLabelActive: {fontWeight: '700', color: colors.lime},
  desktopMenuSpacer: {flexGrow: 1},
  desktopDetail: {flex: 1, minWidth: 0},
  desktopDetailContent: {paddingHorizontal: 48, paddingTop: 76, paddingBottom: 48, alignItems: 'center'},
  desktopDetailInner: {width: '100%', maxWidth: 640, gap: 18},
  desktopDetailHeader: {flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 8},
  desktopBack: {width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: desktopColors.surface},
  desktopDetailTitle: {fontSize: 28, fontWeight: '700', color: colors.white},
  savedContent: {gap: 16, width: '100%'},
  savedGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 4},
  savedItem: {alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: desktopColors.surface},
  savedMessage: {fontSize: 14, color: desktopColors.muted, textAlign: 'center', paddingVertical: 12},
  loadMore: {alignItems: 'center', paddingVertical: 12},
});
