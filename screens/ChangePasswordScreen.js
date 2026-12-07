import React, {useRef, useState} from 'react';
import {ScrollView, StyleSheet, Text, TextInput} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Button} from '../ui';
import {colors} from '../theme';
import {changePassword} from '../services/profile';

export default function ChangePasswordScreen({onBack, onLogout}) {
  const insets = useSafeAreaInsets();
  const submitting = useRef(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (submitting.current) return;

    if (!current || !next || !confirmation) {
      setError('Заповніть усі три поля.');
      return;
    }

    if (next !== confirmation) {
      setError('Новий пароль і підтвердження не збігаються.');
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError('');

    try {
      await changePassword(current, next);
    } catch (failure) {
      setError(failure.message || 'Не вдалося змінити пароль.');
      submitting.current = false;
      setBusy(false);
      return;
    }

    await onLogout();
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.container, {paddingTop: insets.top + 24}]}>
      <Text style={styles.title}>Змінити пароль</Text>

      <TextInput
        accessibilityLabel="Поточний пароль"
        placeholder="Поточний пароль"
        value={current}
        onChangeText={setCurrent}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        editable={!busy}
        style={styles.input}
      />
      <TextInput
        accessibilityLabel="Новий пароль"
        placeholder="Новий пароль"
        value={next}
        onChangeText={setNext}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        editable={!busy}
        style={styles.input}
      />
      <TextInput
        accessibilityLabel="Підтвердження нового пароля"
        placeholder="Підтвердіть новий пароль"
        value={confirmation}
        onChangeText={setConfirmation}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        editable={!busy}
        style={styles.input}
      />

      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}

      <Button label={busy ? 'Збереження…' : 'Зберегти пароль'} onPress={save} disabled={busy} />
      <Button label="Назад" onPress={onBack} disabled={busy} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {paddingHorizontal: 20, paddingBottom: 130, gap: 12},
  title: {fontSize: 24, fontWeight: '700', color: colors.white},
  input: {backgroundColor: colors.white, color: colors.ink, borderRadius: 8, padding: 12},
  error: {color: colors.white},
});