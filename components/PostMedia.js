import React, {useEffect, useRef, useState} from 'react';
import {View, Text, FlatList, Image, TouchableOpacity, StyleSheet} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useVideoPlayer, VideoView} from 'expo-video';
import {colors} from '../theme';
import {fitImageDimensions, isVideoMedia} from '../helpers';

// Карусель фото й відео. У стрічці відео запускається явним натисканням;
// на екрані допису й у Reels відтворення активується автоматично.
export default function PostMedia({media, width, height, interactive = false, playable = false, active = true, fit = 'cover', onPress}) {
  const [index, setIndex] = useState(0);
  const [imageSizes, setImageSizes] = useState({});
  const [videoSizes, setVideoSizes] = useState({});
  const many = media.length > 1;
  const activeMedia = media[index];
  const activeSize = activeMedia && (isVideoMedia(activeMedia)
    ? videoSizes[activeMedia.url]
    : imageSizes[activeMedia.url]);
  const activeLayout = activeSize
    ? fitImageDimensions(activeSize.width, activeSize.height, width, height)
    : {width, height};
  return (
    <View>
      <View style={[s.frame, {width, height: activeLayout.height}]}>
        <FlatList
          data={media}
          horizontal
          pagingEnabled
          scrollEnabled={many}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          keyExtractor={(item, i) => `${i}:${item.url}`}
          getItemLayout={(_, i) => ({length: width, offset: width * i, index: i})}
          initialNumToRender={1}
          windowSize={3}
          renderItem={({item, index: i}) => (
            <Slide
              item={item}
              width={width}
              height={activeLayout.height}
              maxHeight={height}
              imageSize={imageSizes[item.url]}
              onImageLoad={size => setImageSizes(previous => {
                const current = previous[item.url];
                if (current?.width === size.width && current?.height === size.height) return previous;
                return {...previous, [item.url]: size};
              })}
              onVideoSize={size => setVideoSizes(previous => {
                const current = previous[item.url];
                if (current?.width === size.width && current?.height === size.height) return previous;
                return {...previous, [item.url]: size};
              })}
              active={active && i === index}
              interactive={interactive}
              playable={playable}
              fit={fit}
              onPress={onPress}
            />
          )}
        />
        {many && <View style={s.counter}><Text style={s.counterText}>{index + 1}/{media.length}</Text></View>}
      </View>
      {many && (
        <View style={s.dots}>
          {media.map((_, i) => <View key={i} style={i === index ? s.dotActive : s.dot} />)}
        </View>
      )}
    </View>
  );
}

function Slide({item, width, height, maxHeight, imageSize, onImageLoad, onVideoSize, active, interactive, playable, fit, onPress}) {
  const box = {width, height};
  if (isVideoMedia(item)) {
    if (interactive || playable) {
      return <VideoSlide url={item.url} active={active} box={box} autoplay={interactive} tapToPlay={playable} contentFit={fit} onSize={onVideoSize} />;
    }
    return (
      <TouchableOpacity activeOpacity={0.9} onPress={onPress} disabled={!onPress} style={[s.dark, box]} accessibilityLabel="Відео">
        <View style={s.play}><Ionicons name="play" size={28} color={colors.white} /></View>
      </TouchableOpacity>
    );
  }
  const imageLayout = imageSize
    ? fitImageDimensions(imageSize.width, imageSize.height, width, maxHeight)
    : {width, height: maxHeight};
  return <ImageSlide url={item.url} box={box} imageLayout={imageLayout} fit={fit} onImageLoad={onImageLoad} onPress={onPress} />;
}

function ImageSlide({url, box, imageLayout, fit, onImageLoad, onPress}) {
  const [failed, setFailed] = useState(false);
  return (
    <TouchableOpacity activeOpacity={onPress ? 0.9 : 1} onPress={onPress} disabled={!onPress} style={[s.imageSlide, box]}>
      {failed
        ? <Ionicons name="image-outline" size={48} color={colors.mutedText} />
        : <Image
          source={{uri: url}}
          style={box}
          resizeMode={fit}
          onLoad={({nativeEvent}) => {
            const source = nativeEvent && nativeEvent.source;
            if (source && source.width > 0 && source.height > 0) {
              onImageLoad({width: source.width, height: source.height});
            }
          }}
          onError={() => setFailed(true)}
        />}
    </TouchableOpacity>
  );
}

export function VideoSlide({url, active, box, autoplay = true, tapToPlay = false, contentFit = 'cover', onSize}) {
  const player = useVideoPlayer(url, p => { p.loop = true; });
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const hasPlayed = useRef(false);

  useEffect(() => {
    const sub = player.addListener('statusChange', ({status}) => {
      setFailed(status === 'error');
      const track = player.videoTrack;
      const size = track?.size ?? player.availableVideoTracks?.[0]?.size;
      if (size?.width > 0 && size?.height > 0) onSize?.({width: size.width, height: size.height});
    });
    return () => sub.remove();
  }, [player, onSize]);

  // Вихід із видимої області завжди скидає позицію: при поверненні відео починається спочатку.
  useEffect(() => {
    if (active && (autoplay || hasPlayed.current)) {
      player.currentTime = 0;
      player.play();
      setPlaying(true);
    } else {
      player.pause();
      player.currentTime = 0;
      setPlaying(false);
    }
    return () => {
      player.pause();
      player.currentTime = 0;
    };
  }, [active, autoplay, player]);

  function togglePlayback() {
    if (!active) return;
    if (playing) {
      player.pause();
      setPlaying(false);
    } else {
      hasPlayed.current = true;
      player.play();
      setPlaying(true);
    }
  }

  if (failed) {
    return (
      <View style={[s.dark, box]}>
        <Ionicons name="alert-circle-outline" size={40} color="rgba(255,255,255,0.7)" />
        <Text style={s.failText}>Не вдалося відтворити відео</Text>
      </View>
    );
  }
  return (
    <View style={[s.video, box]}>
      <VideoView player={player} style={box} nativeControls={!tapToPlay} contentFit={contentFit} />
      {tapToPlay && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Призупинити відео' : 'Відтворити відео'}
          onPress={togglePlayback}
          activeOpacity={0.85}
          style={[s.videoToggle, !playing && s.videoTogglePaused]}
        >
          <Ionicons name={playing ? 'pause' : 'play'} size={playing ? 20 : 28} color={colors.white} />
          {!playing && <Text style={s.videoPrompt}>Натисніть, щоб відтворити відео</Text>}
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  frame: {borderRadius: 10, overflow: 'hidden', backgroundColor: colors.white},
  imageSlide: {backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center'},
  dark: {backgroundColor: '#111', alignItems: 'center', justifyContent: 'center', gap: 8},
  video: {backgroundColor: '#111', alignItems: 'center', justifyContent: 'center'},
  videoToggle: {position: 'absolute', top: 12, right: 12, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center'},
  videoTogglePaused: {top: 0, right: 0, bottom: 0, left: 0, width: undefined, height: undefined, borderRadius: 0, backgroundColor: 'rgba(0,0,0,0.18)'},
  videoPrompt: {marginTop: 10, fontSize: 14, fontWeight: '600', color: colors.white, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4},
  play: {width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center'},
  failText: {fontSize: 14, color: 'rgba(255,255,255,0.8)'},
  counter: {position: 'absolute', top: 12, right: 12, backgroundColor: colors.pink, borderRadius: 30, paddingHorizontal: 8, paddingVertical: 4},
  counterText: {fontSize: 14, color: colors.white},
  dots: {flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', marginTop: 8},
  dotActive: {width: 20, height: 6, borderRadius: 30, backgroundColor: '#D9D9D9'},
  dot: {width: 6, height: 6, borderRadius: 30, backgroundColor: '#595959'},
});
