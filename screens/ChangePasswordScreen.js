import React, {useRef, useState} from 'react';
import {Text, TextInput} from 'react-native';
import {Button} from '../ui';
import {colors} from '../theme';
import {changePassword} from '../services/profile';
import SettingsForm, {settingsInputStyle} from './SettingsForm';

export default function ChangePasswordScreen({onBack, onLogout}) {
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
    <SettingsForm title="Змінити пароль" onBack={onBack} busy={busy} compact>
      <TextInput
        accessibilityLabel="Поточний пароль"
        placeholder="Поточний пароль"
        value={current}
        onChangeText={setCurrent}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        editable={!busy}
        style={settingsInputStyle}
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
        style={settingsInputStyle}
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
        style={settingsInputStyle}
      />

      {!!error && <Text accessibilityRole="alert" style={{color: colors.white}}>{error}</Text>}

      <Button label={busy ? 'Збереження…' : 'Зберегти пароль'} onPress={save} disabled={busy} />
    </SettingsForm>
  );
}
