import React, {useState} from 'react';
import {ActivityIndicator, Image, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../theme';
import {VideoSlide} from '../components/PostMedia';

export default function CreateStory({onClose, onPublished}) {
  const insets = useSafeAreaInsets();
  const {width, height} = useWindowDimensions();
  const [asset, setAsset] = useState(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mediaWidth = Math.min(width - 36, 430);
  const mediaHeight = Math.min(height - 220, mediaWidth * 16 / 9);

  async function pickMedia() {
    setError('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsMultipleSelection: false,
        videoMaxDuration: 15,
        quality: 0.8,
      });
      if (result.canceled) return;
      const selected = result.assets?.[0];
      if (!selected?.uri) {
        setError('Не вдалося прочитати файл. Оберіть його повторно.');
        return;
      }
      if (selected.type === 'video' && selected.duration > 15000) {
        setError('Відео для історії має тривати не більше 15 секунд.');
        return;
      }
      setAsset({
        id: `${Date.now()}`,
        uri: selected.uri,
        type: selected.type === 'video' ? 'video' : 'image',
        caption: '',
      });
    } catch (failure) {
      setError(failure.message || 'Не вдалося відкрити галерею. Спробуйте ще раз.');
    }
  }

  function publish() {
    if (!asset || busy) return;
    setBusy(true);
    try {
      onPublished({...asset, caption: caption.trim(), createdAt: new Date().toISOString()});
    } catch (failure) {
      setError(failure.message || 'Не вдалося створити історію.');
      setBusy(false);
    }
  }

  const previewStyle = {width: mediaWidth, height: mediaHeight};
  return (
    <View style={s.root}>
      <View style={[s.header, {paddingTop: insets.top + 8}]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Закрити" onPress={onClose} style={s.iconButton}>
          <Ionicons name="close" size={25} color={colors.white} />
        </TouchableOpacity>
        <Text style={s.title}>Нова історія</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Вибрати медіа" onPress={pickMedia} style={s.iconButton}>
          <Ionicons name="images-outline" size={23} color={colors.white} />
        </TouchableOpacity>
      </View>
      <KeyboardAvoidingView style={s.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[s.preview, previewStyle]}>
          {!asset ? (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Обрати фото або відео" activeOpacity={0.9} onPress={pickMedia} style={s.empty}>
              <Ionicons name="add-circle-outline" size={42} color={colors.white} />
              <Text style={s.help}>Оберіть фото або відео до 15 секунд</Text>
            </TouchableOpacity>
          ) : asset.type === 'video' ? (
            <VideoSlide key={asset.id} url={asset.uri} active box={previewStyle} autoplay />
          ) : (
            <Image source={{uri: asset.uri}} style={previewStyle} resizeMode="cover" />
          )}
          {!!asset && (
            <TextInput
              accessibilityLabel="Підпис до історії"
              value={caption}
              onChangeText={setCaption}
              placeholder="Додайте підпис…"
              placeholderTextColor="rgba(255,255,255,0.75)"
              maxLength={300}
              style={s.caption}
            />
          )}
        </View>
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        <TouchableOpacity accessibilityRole="button" disabled={!asset || busy} onPress={publish} style={[s.publish, (!asset || busy) && s.disabled]}>
          {busy ? <ActivityIndicator size="small" color={colors.purple} /> : <Text style={s.publishText}>Поділитися історією</Text>}
        </TouchableOpacity>
      </KeyboardAvoidingView>
      <Text style={[s.localNote, {paddingBottom: Math.max(insets.bottom, 12)}]}>Історія доступна лише в цій сесії — сервер поки не підтримує сторіс.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: {...StyleSheet.absoluteFillObject, zIndex: 40, elevation: 40, backgroundColor: colors.purple},
  header: {paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  iconButton: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center'},
  title: {fontSize: 17, fontWeight: '700', color: colors.white},
  body: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18},
  preview: {overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: '#2A1D48'},
  empty: {alignItems: 'center', gap: 12, padding: 28},
  help: {fontSize: 14, color: colors.white, textAlign: 'center'},
  caption: {position: 'absolute', left: 12, right: 12, bottom: 20, minHeight: 44, padding: 10, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.42)', color: colors.white, textAlign: 'center'},
  error: {marginTop: 12, color: colors.error, textAlign: 'center'},
  publish: {minWidth: 220, minHeight: 46, marginTop: 18, paddingHorizontal: 20, borderRadius: 24, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center'},
  disabled: {opacity: 0.55},
  publishText: {fontSize: 15, fontWeight: '700', color: colors.purple},
  localNote: {paddingHorizontal: 20, paddingTop: 8, textAlign: 'center', color: 'rgba(255,255,255,0.7)', fontSize: 12},
});
