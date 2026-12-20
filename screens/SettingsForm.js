import React from 'react';
import {ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, desktopColors} from '../theme';

export default function SettingsForm({title, onBack, busy, compact, children}) {
  const insets = useSafeAreaInsets();
  const {width} = useWindowDimensions();
  const desktop = width >= 960;

  return (
    <ScrollView
      style={s.scroll}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[s.content, desktop && s.contentDesktop, {paddingTop: insets.top + (desktop ? 48 : 24), paddingBottom: insets.bottom + 32}]}>
      <View style={[s.panel, compact && s.compact, desktop && s.panelDesktop]}>
        <View style={s.header}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Назад"
            onPress={onBack}
            disabled={busy}
            style={[s.back, desktop && s.backDesktop]}>
            <Ionicons name="chevron-back" size={22} color={desktop ? colors.white : colors.purple} />
          </TouchableOpacity>
          <Text accessibilityRole="header" style={[s.title, desktop && s.titleDesktop]}>{title}</Text>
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
  contentDesktop: {paddingHorizontal: 48, alignItems: 'flex-start'},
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
  panelDesktop: {maxWidth: 640, padding: 0, borderWidth: 0, borderRadius: 0, backgroundColor: 'transparent'},
  header: {flexDirection: 'row', alignItems: 'center', gap: 12},
  back: {width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center'},
  backDesktop: {backgroundColor: desktopColors.surface},
  title: {flex: 1, fontSize: 22, fontWeight: '700', color: colors.white},
  titleDesktop: {fontSize: 28},
});
