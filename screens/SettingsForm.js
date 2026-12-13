import React from 'react';
import {ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../theme';

export default function SettingsForm({title, onBack, busy, compact, children}) {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={s.scroll}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[s.content, {paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32}]}>
      <View style={[s.panel, compact && s.compact]}>
        <View style={s.header}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Назад"
            onPress={onBack}
            disabled={busy}
            style={s.back}>
            <Ionicons name="chevron-back" size={22} color={colors.purple} />
          </TouchableOpacity>
          <Text accessibilityRole="header" style={s.title}>{title}</Text>
        </View>
        {children}
      </View>
    </ScrollView>
  );
}

export const settingsInputStyle = {
  minHeight: 44,
  paddingHorizontal: 12,
  paddingVertical: 10,
  borderRadius: 8,
  backgroundColor: colors.white,
  color: colors.ink,
  fontSize: 16,
};

const s = StyleSheet.create({
  scroll: {flex: 1, minWidth: 0},
  content: {paddingHorizontal: 16, alignItems: 'center'},
  panel: {
    width: '100%',
    maxWidth: 720,
    padding: 20,
    gap: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 16,
    backgroundColor: 'rgba(31,6,99,0.2)',
  },
  compact: {maxWidth: 520},
  header: {flexDirection: 'row', alignItems: 'center', gap: 12},
  back: {width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center'},
  title: {flex: 1, fontSize: 22, fontWeight: '700', color: colors.white},
});
