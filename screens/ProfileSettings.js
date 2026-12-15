import React, {useRef, useState} from 'react';
import {StyleSheet, Switch, Text, TouchableOpacity, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {colors} from '../theme';
import {saveProfile} from '../services/profile';
import SettingsForm from './SettingsForm';

const titles = {
  settings: 'Налаштування та дії',
  account: 'Обліковий запис',
  personal: 'Персональні налаштування',
  privacy: 'Конфіденційність облікового запису',
  saved: 'Збережене',
  archive: 'Архів',
};

function Row({label, icon, onPress}) {
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} style={s.row}>
      <Ionicons name={icon} size={20} color={colors.white} />
      <Text style={s.label}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.white} />
    </TouchableOpacity>
  );
}

export default function ProfileSettings({page, user, onOpen, onBack, onSaved, onLogout}) {
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
    <Row label={label} icon={icon} onPress={() => onOpen(target)} />;

  return (
    <SettingsForm title={titles[page]} onBack={onBack} busy={busy}>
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
      {page === 'saved' && <Text style={s.text}>Макет розділу. Список збережених дописів ще не підключено.</Text>}
      {page === 'archive' && <Text style={s.text}>Макет розділу. Перегляд архіву ще не підключено.</Text>}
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
});
