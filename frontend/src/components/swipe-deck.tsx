import { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import {
  getDiscoveryDeck,
  recordSwipe,
  type DiscoveryCard,
} from '@/lib/api';
import { Brand } from '@/constants/theme';
import ProfileCard from '@/components/profile-card';
import SwipeActions from '@/components/swipe-actions';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import {
  usePanGesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming
} from 'react-native-reanimated';
const SWIPE_THRESHOLD = 100;
const PREFETCH_THRESHOLD = 5;


export default function SwipeDeck() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loadedProfiles, setLoadedProfiles] = useState<DiscoveryCard[]>([]);
  const remainingProfiles = loadedProfiles.length - currentIndex;
  const currentProfile = loadedProfiles[currentIndex];
  const translateX = useSharedValue(0);
  const isAnimating = useSharedValue(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMoreProfiles, setHasMoreProfiles] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Prevent overlapping batch requests before React updates the loading state.
  const isFetching = useRef(false);

  function nextProfile() {
    setCurrentIndex(prev =>
      prev < loadedProfiles.length ? prev + 1 : prev
    );
  }

  const loadMoreProfiles = useCallback(async () => {
    if (isFetching.current || !hasMoreProfiles) {
      return;
    }

    isFetching.current = true;
    setIsLoading(true);
    setLoadError(false);

    try {
      // Exclude only unswiped profiles that are already loaded.
      const excludedIds = loadedProfiles
        .slice(currentIndex)
        .map(profile => profile.user_id);

      console.log('Requesting profiles. Excluded:', excludedIds.length);

      const { cards: newProfiles } = await getDiscoveryDeck(excludedIds);

      // Filter out duplicate profiles before updating state.
      const existingIds = new Set(
        loadedProfiles.map(profile => profile.user_id)
      );

      const freshProfiles = newProfiles.filter(profile => {
        if (existingIds.has(profile.user_id)) {
          return false;
        }

        existingIds.add(profile.user_id);
        return true;
      });

      // Stop fetching if the batch is empty or contains only duplicates.
      if (freshProfiles.length === 0) {
        setHasMoreProfiles(false);
        console.log('No more batches available');
        return;
      }

      setLoadedProfiles(prev => [...prev, ...freshProfiles]);

      console.log('Received profiles:', freshProfiles.length);

    } catch (error) {
      console.error('Failed to load profiles:', error);
      setLoadError(true);
    } finally {
      isFetching.current = false;
      setIsLoading(false);
    }
  }, [loadedProfiles, currentIndex, hasMoreProfiles]);

  // Load the initial batch and prefetch more profiles when five or fewer remain.
  useEffect(() => {
    if (
      remainingProfiles <= PREFETCH_THRESHOLD &&
      !isLoading &&
      hasMoreProfiles &&
      !loadError
    ) {
      loadMoreProfiles();
    }
  }, [
    remainingProfiles,
    isLoading,
    hasMoreProfiles,
    loadError,
    loadMoreProfiles
  ]);

  // Reset the card position and unlock swiping after the next profile is rendered.
  useEffect(() => {
    translateX.value = 0;
    isAnimating.value = false;
  }, [currentIndex, translateX, isAnimating]);

  async function submitSwipe(direction: 'like' | 'pass') {
    const profile = loadedProfiles[currentIndex];

    if (!profile) {
      translateX.value = 0;
      isAnimating.value = false;
      return;
    }

    try {
      const result = await recordSwipe(profile.user_id, direction);

      console.log('Swipe saved:', direction, profile.name);

      nextProfile();

      if (result.matched) {
        Alert.alert(
          "It's a Match!",
          `You and ${profile.name} liked each other!`,
          [{ text: 'Keep discovering' }]
        );
      }
    } catch (error) {
      console.error('Failed to save swipe:', error);

      translateX.value = withSpring(0);
      isAnimating.value = false;

      Alert.alert(
        'Unable to save swipe',
        error instanceof Error
          ? error.message
          : 'Please try again.'
      );
    }
  }

  function handleLike() {
    void submitSwipe('like');
  }

  function handlePass() {
    void submitSwipe('pass');
  }

  // Animate the card off-screen before processing the swipe on the React Native thread.
  const animateSwipe = (direction: 'like' | 'pass') => {
    'worklet';

    if (isAnimating.value) {
      return;
    }

    isAnimating.value = true;

    const destination = direction === 'like' ? 500 : -500;

    translateX.value = withTiming(destination, { duration: 250 }, (finished) => {
      if (finished) {

        if (direction === 'like') {
          scheduleOnRN(handleLike);
        } else {
          scheduleOnRN(handlePass);
        }
      } else {
        isAnimating.value = false;
        translateX.value = 0;
      }
    });
  };



  const panGesture = usePanGesture({
    onUpdate: (event) => {
      if (isAnimating.value) {
        return;
      }
      translateX.value = event.translationX;
    },
    onDeactivate: () => {
      if (isAnimating.value) {
        return;
      }
      if (translateX.value > SWIPE_THRESHOLD) {
        animateSwipe('like');

      } else if (translateX.value < -SWIPE_THRESHOLD) {
        animateSwipe('pass');

      } else {
        translateX.value = withSpring(0);
      }
    },
  });

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateX: translateX.value }
      ],
    };
  });
  return (
    currentProfile ? (
      <View style={styles.deck}>
        <GestureDetector gesture={panGesture}>
          <Animated.View style={[animatedStyle]}>
            <ProfileCard
              key={currentProfile.user_id}
              name={currentProfile.name}
              age={currentProfile.age}
              bio={currentProfile.bio}
              distance={currentProfile.distance}
              photos={currentProfile.photos}
              superLikedYou={currentProfile.super_liked_you}
            />
          </Animated.View>
        </GestureDetector>

        <SwipeActions onLike={() => scheduleOnUI(animateSwipe, 'like')} onPass={() => scheduleOnUI(animateSwipe, 'pass')} />
      </View>
    ) : (
      <View style={styles.status}>
        {loadError ? (
          <Text
            style={styles.statusText}
            onPress={() => setLoadError(false)}
          >
            Failed to load profiles. Tap to retry.
          </Text>
        ) : isLoading || hasMoreProfiles ? (
          <ActivityIndicator size="large" color={Brand.pink} />
        ) : (
          <Text style={styles.statusText}>
            No more profiles available!
          </Text>
        )}
      </View>
    )

  )
}

const styles = StyleSheet.create({
  deck: {
    width: '100%',
    maxWidth: 420,
  },
  status: {
    padding: 24,
    alignItems: 'center',
  },
  statusText: {
    color: Brand.textMuted,
    fontSize: 16,
    textAlign: 'center',
  },
});



