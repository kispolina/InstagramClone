import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../theme';
import Avatar from '../components/Avatar';
import {loadFollowers, loadFollowing} from '../services/social';

const PAGE_SIZE = 20;

export default function UserListScreen({username, kind, onBack, onOpenProfile}) {
  const insets = useSafeAreaInsets();
  const [users, setUsers] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const busy = useRef(false);
  const loadPage = useCallback(async (nextCursor = null) => {
    if (busy.current) return;
    const current = ++request.current;
    busy.current = true;
    setError('');
    if (nextCursor) setLoadingMore(true);
    else setLoading(true);
    try {
      const load = kind === 'followers' ? loadFollowers : loadFollowing;
      const page = await load(username, nextCursor, PAGE_SIZE);
      if (current !== request.current) return;
      const items = page.items ?? [];
      setUsers(previous => nextCursor ? previous.concat(items.filter(item => !previous.some(user => user.id === item.id))) : items);
      setCursor(page.nextCursor ?? null);
    } catch (failure) {
      if (current === request.current) setError(failure.message || 'Не вдалося завантажити список.');
    } finally {
      if (current === request.current) {
        busy.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [kind, username]);

  useEffect(() => {
    loadPage();
    return () => { request.current++; };
  }, [loadPage]);

  const title = kind === 'followers' ? 'Підписники' : 'Підписки';
  return (
    <View style={[s.root, {paddingTop: insets.top}]}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Назад" onPress={onBack} style={s.back}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </TouchableOpacity>
        <Text style={s.title}>{title}</Text>
        <View style={s.back} />
      </View>
      {loading ? (
        <ActivityIndicator size="large" color={colors.purple} style={{marginTop: 32}} />
      ) : error && users.length === 0 ? (
        <View style={s.state}>
          <Text style={s.message}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => loadPage()}><Text style={s.retry}>Повторити</Text></TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={user => user.id}
          contentContainerStyle={s.list}
          renderItem={({item}) => (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Відкрити профіль ${item.username}`}
              onPress={() => onOpenProfile?.(item)}
              style={s.row}>
              <Avatar size={44} photo={item.avatarUrl} />
              <View style={s.user}>
                <Text style={s.username}>{item.username}</Text>
                {!!item.displayName && <Text style={s.displayName}>{item.displayName}</Text>}
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={s.message}>Список поки порожній.</Text>}
          ListFooterComponent={loadingMore
            ? <ActivityIndicator color={colors.purple} style={{padding: 20}} />
            : error
              ? <TouchableOpacity accessibilityRole="button" onPress={() => loadPage(cursor)}><Text style={s.message}>{error} · Повторити</Text></TouchableOpacity>
              : null}
          onEndReached={() => cursor && loadPage(cursor)}
          onEndReachedThreshold={0.4}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: {...StyleSheet.absoluteFillObject, zIndex: 25, elevation: 25, backgroundColor: colors.page},
  header: {height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16},
  back: {width: 36, height: 36, alignItems: 'center', justifyContent: 'center'},
  title: {fontSize: 16, fontWeight: '700', color: colors.ink},
  list: {paddingHorizontal: 20, paddingBottom: 32},
  row: {minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12},
  user: {flex: 1, gap: 3},
  username: {fontSize: 14, fontWeight: '600', color: colors.ink},
  displayName: {fontSize: 12, color: colors.mutedText},
  state: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 24},
  message: {fontSize: 14, color: colors.mutedText, textAlign: 'center', padding: 20},
  retry: {fontSize: 14, fontWeight: '600', color: colors.purple},
});
