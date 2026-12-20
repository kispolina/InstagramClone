import React, {useEffect, useRef, useState} from 'react';
import {
  Animated, BackHandler, Easing, Image, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../theme';
import Avatar from './Avatar';
import {VideoSlide} from './PostMedia';

export function StoryRail({stories = [], suggestions = [], photo, onCreate, onOpen, dark = false, compact = false}) {
  const hasStories = stories.length > 0;
  const color = dark ? colors.white : colors.ink;
  if (compact) {
    return (
      <View style={[s.rail, s.compactRail]}>
        <View style={s.compactItem}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Створити вибране"
            onPress={onCreate}
            style={s.compactPlus}>
            <Ionicons name="add" size={36} color={colors.white} />
          </TouchableOpacity>
          <Text style={[s.label, s.compactLabel, {color}]}>Нове</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={s.rail}>
      <View style={s.storyItem}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={hasStories ? 'Переглянути мої історії' : 'Створити історію'}
          onPress={hasStories ? () => onOpen?.(stories, 0) : onCreate}
          style={s.avatarButton}>
          <Avatar size={66} photo={photo} ring={hasStories} />
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Додати історію"
          onPress={onCreate}
          style={s.add}>
          <Ionicons name="add" size={16} color={colors.white} />
        </TouchableOpacity>
        <Text numberOfLines={1} style={[s.label, {color}]}>{hasStories ? 'Моя історія' : 'Ваша історія'}</Text>
      </View>
      {suggestions.map((item, index) => (
        <TouchableOpacity
          key={`${item.username}-${index}`}
          accessibilityRole="button"
          accessibilityLabel={`Історія: ${item.username}`}
          onPress={item.uri && onOpen ? () => onOpen([item], 0) : undefined}
          style={s.storyItem}>
          <Avatar size={66} photo={item.avatarUrl} ring />
          <Text numberOfLines={1} style={[s.label, {color}]}>{item.username}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function StoryViewer({stories, startIndex = 0, onClose}) {
  const insets = useSafeAreaInsets();
  const {width, height} = useWindowDimensions();
  const [index, setIndex] = useState(startIndex);
  const progress = useRef(new Animated.Value(0)).current;
  const indexRef = useRef(index);
  const closeRef = useRef(onClose);
  const storiesRef = useRef(stories);
  closeRef.current = onClose;
  storiesRef.current = stories;
  indexRef.current = index;
  const current = stories[index];
  const duration = current?.type === 'video' ? 15000 : 7000;
  const advanceRef = useRef(null);

  advanceRef.current = () => {
    if (indexRef.current >= storiesRef.current.length - 1) closeRef.current?.();
    else setIndex(value => Math.min(value + 1, storiesRef.current.length - 1));
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeRef.current?.();
      return true;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    progress.setValue(0);
    const animation = Animated.timing(progress, {toValue: 1, duration, easing: Easing.linear, useNativeDriver: false});
    animation.start(({finished}) => {
      if (finished) advanceRef.current?.();
    });
    return () => animation.stop();
  }, [current?.id, duration, progress]);

  if (!current) return null;
  const author = current.author?.username || 'Ваша історія';
  const progressWidth = progress.interpolate({inputRange: [0, 1], outputRange: ['0%', '100%']});
  const box = {width, height};

  return (
    <View style={s.viewer}>
      {current.type === 'video'
        ? <VideoSlide key={current.id} url={current.uri} active box={box} autoplay />
        : <Image source={{uri: current.uri}} style={s.media} resizeMode="contain" />}
      <View style={[s.top, {paddingTop: insets.top + 10}]}>
        <View style={s.progressTrack}>
          <Animated.View style={[s.progress, {width: progressWidth}]} />
        </View>
        <View style={s.header}>
          <Avatar size={34} photo={current.author?.avatarUrl} />
          <Text numberOfLines={1} style={s.author}>{author}</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Закрити історію" onPress={onClose} hitSlop={12} style={s.close}>
            <Ionicons name="close" size={28} color={colors.white} />
          </TouchableOpacity>
        </View>
      </View>
      <View pointerEvents="box-none" style={s.controls}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Попередня історія" onPress={() => setIndex(value => Math.max(0, value - 1))} style={s.previous} />
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Наступна історія" onPress={() => advanceRef.current?.()} style={s.next} />
      </View>
      {!!current.caption && <Text style={[s.caption, {bottom: insets.bottom + 28}]}>{current.caption}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  rail: {width: '100%', flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12},
  compactRail: {paddingHorizontal: 38, paddingTop: 24, paddingBottom: 0},
  compactItem: {width: 82, alignItems: 'center', gap: 6},
  compactPlus: {width: 82, height: 82, borderRadius: 41, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)', backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center'},
  compactLabel: {width: 82},
  storyItem: {width: 72, alignItems: 'center', position: 'relative'},
  avatarButton: {padding: 3},
  add: {position: 'absolute', right: 2, bottom: 20, width: 22, height: 22, borderRadius: 11, backgroundColor: '#1A7BFF', borderWidth: 2, borderColor: colors.white, alignItems: 'center', justifyContent: 'center'},
  label: {width: 72, textAlign: 'center', fontSize: 12, marginTop: 2},
  viewer: {...StyleSheet.absoluteFillObject, zIndex: 80, elevation: 80, backgroundColor: '#111'},
  media: {...StyleSheet.absoluteFillObject, width: '100%', height: '100%'},
  top: {position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12},
  progressTrack: {height: 3, backgroundColor: 'rgba(255,255,255,0.4)', borderRadius: 2, overflow: 'hidden', marginBottom: 10},
  progress: {height: '100%', backgroundColor: colors.white},
  header: {flexDirection: 'row', alignItems: 'center', gap: 8},
  author: {flex: 1, color: colors.white, fontSize: 14, fontWeight: '700'},
  close: {padding: 4},
  controls: {position: 'absolute', left: 0, right: 0, top: 110, bottom: 60, flexDirection: 'row'},
  previous: {width: '38%'},
  next: {flex: 1},
  caption: {position: 'absolute', left: 18, right: 18, color: colors.white, fontSize: 16, textAlign: 'center', textShadowColor: '#000', textShadowRadius: 5},
});
