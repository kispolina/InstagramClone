import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../theme';
import Avatar from '../components/Avatar';
import {searchUsers} from '../services/account';

export default function SearchScreen({onOpenProfile}) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const request = useRef(0);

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
    <View style={[s.root, {paddingTop: insets.top + 16}]}>
      <Text accessibilityRole="header" style={s.title}>Пошук</Text>
      <View style={s.searchBox}>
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
          style={s.input}
        />
        {!!query && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Очистити пошук" onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={20} color={colors.mutedText} />
          </TouchableOpacity>
        )}
      </View>
      {loading && <ActivityIndicator color={colors.purple} style={{marginTop: 24}} />}
      {!!error && <TouchableOpacity accessibilityRole="button" onPress={() => setRetry(value => value + 1)}><Text accessibilityRole="alert" style={s.message}>{error} Натисніть, щоб повторити.</Text></TouchableOpacity>}
      {!loading && !error && !!query.trim() && users.length === 0 && (
        <Text style={s.message}>Користувачів не знайдено.</Text>
      )}
      {!query.trim() && <Text style={s.hint}>Знайдіть профіль за ім’ям користувача.</Text>}
      <View style={s.results}>
        {users.map(user => (
          <TouchableOpacity
            key={user.id}
            accessibilityRole="button"
            accessibilityLabel={`Відкрити профіль ${user.username}`}
            onPress={() => onOpenProfile?.(user)}
            style={s.userRow}>
            <Avatar size={44} photo={user.avatarUrl} />
            <View style={s.userText}>
              <Text style={s.username}>{user.username}</Text>
              {!!user.displayName && <Text style={s.displayName}>{user.displayName}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.page, paddingHorizontal: 20, alignItems: 'center'},
  title: {width: '100%', maxWidth: 760, fontSize: 24, fontWeight: '700', color: colors.ink, marginBottom: 16},
  searchBox: {width: '100%', maxWidth: 760, height: 46, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#EFEFF2'},
  input: {flex: 1, height: '100%', fontSize: 15, color: colors.ink},
  hint: {fontSize: 14, color: colors.mutedText, textAlign: 'center', marginTop: 28},
  message: {fontSize: 14, color: colors.mutedText, textAlign: 'center', marginTop: 24},
  results: {width: '100%', maxWidth: 760, marginTop: 12},
  userRow: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10},
  userText: {flex: 1, gap: 3},
  username: {fontSize: 14, fontWeight: '600', color: colors.ink},
  displayName: {fontSize: 12, color: colors.mutedText},
});
