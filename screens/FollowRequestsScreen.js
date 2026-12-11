import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../theme';
import Avatar from '../components/Avatar';
import {acceptFollowRequest, declineFollowRequest, loadFollowRequests} from '../services/social';

const PAGE_SIZE = 20;

export default function FollowRequestsScreen({onBack, onChanged}) {
  const insets = useSafeAreaInsets();
  const [requests, setRequests] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [working, setWorking] = useState(null);
  const [error, setError] = useState('');
  const busy = useRef(false);

  const load = useCallback(async (nextCursor = null) => {
    if (busy.current) return;
    busy.current = true;
    setError('');
    if (nextCursor) setLoadingMore(true);
    else setLoading(true);
    try {
      const page = await loadFollowRequests(nextCursor, PAGE_SIZE);
      const items = page.items ?? [];
      setRequests(previous => nextCursor ? previous.concat(items.filter(item => !previous.some(user => user.id === item.id))) : items);
      setCursor(page.nextCursor ?? null);
    } catch (failure) {
      setError(failure.message || 'Не вдалося завантажити запити.');
    } finally {
      busy.current = false;
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function resolve(username, accept) {
    if (working) return;
    setWorking(username);
    setError('');
    try {
      if (accept) await acceptFollowRequest(username);
      else await declineFollowRequest(username);
      setRequests(previous => previous.filter(user => user.username !== username));
      if (accept) await onChanged?.();
    } catch (failure) {
      setError(failure.message || 'Не вдалося оновити запит.');
    } finally {
      setWorking(null);
    }
  }

  return (
    <View style={[s.root, {paddingTop: insets.top}]}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Назад" onPress={onBack} style={s.back}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </TouchableOpacity>
        <Text style={s.title}>Запити на підписку</Text>
        <View style={s.back} />
      </View>
      {loading ? (
        <ActivityIndicator size="large" color={colors.purple} style={{marginTop: 32}} />
      ) : (
        <FlatList
          data={requests}
          keyExtractor={user => user.id}
          contentContainerStyle={s.list}
          renderItem={({item}) => (
            <View style={s.row}>
              <Avatar size={44} photo={item.avatarUrl} />
              <View style={s.user}>
                <Text style={s.username}>{item.username}</Text>
                {!!item.displayName && <Text style={s.displayName}>{item.displayName}</Text>}
              </View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Прийняти запит ${item.username}`} disabled={!!working} onPress={() => resolve(item.username, true)} style={s.accept}>
                {working === item.username ? <ActivityIndicator size="small" color={colors.white} /> : <Text style={s.acceptText}>Прийняти</Text>}
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Відхилити запит ${item.username}`} disabled={!!working} onPress={() => resolve(item.username, false)} style={s.decline}>
                <Ionicons name="close" size={18} color={colors.ink} />
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={<Text style={s.message}>Нових запитів немає.</Text>}
          ListFooterComponent={loadingMore
            ? <ActivityIndicator color={colors.purple} style={{padding: 20}} />
            : error
              ? <TouchableOpacity accessibilityRole="button" onPress={() => load(cursor)}><Text style={s.message}>{error} · Повторити</Text></TouchableOpacity>
              : null}
          onEndReached={() => cursor && load(cursor)}
          onEndReachedThreshold={0.4}
          showsVerticalScrollIndicator={false}
        />
      )}
      {!!error && requests.length === 0 && <Text accessibilityRole="alert" style={s.message}>{error}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  root: {...StyleSheet.absoluteFillObject, zIndex: 25, elevation: 25, backgroundColor: colors.page},
  header: {height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16},
  back: {width: 36, height: 36, alignItems: 'center', justifyContent: 'center'},
  title: {fontSize: 16, fontWeight: '700', color: colors.ink},
  list: {paddingHorizontal: 16, paddingBottom: 32},
  row: {minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 8},
  user: {flex: 1, gap: 3},
  username: {fontSize: 14, fontWeight: '600', color: colors.ink},
  displayName: {fontSize: 12, color: colors.mutedText},
  accept: {minWidth: 84, height: 34, borderRadius: 18, backgroundColor: colors.purple, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10},
  acceptText: {fontSize: 12, fontWeight: '600', color: colors.white},
  decline: {width: 34, height: 34, borderRadius: 17, backgroundColor: '#EFEFF2', alignItems: 'center', justifyContent: 'center'},
  message: {fontSize: 14, color: colors.mutedText, textAlign: 'center', padding: 20},
});
