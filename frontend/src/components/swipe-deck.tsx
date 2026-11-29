import { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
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
const BATCH_SIZE = 20;
const PREFETCH_THRESHOLD = 5;

type Profile = {
  id: string;
  name: string;
  age: number;
  bio: string;
  distanceKm: number
};

type SwipeDeckProps = {
  profiles: Profile[];
};

// Temporary profile data for testing until the discovery API is integrated.
const MOCK_PROFILES: Profile[] = Array.from(
  { length: 40 },
  (_, index) => ({
    id: `mock-${index + 1}`,
    name: `Test Profile ${index + 1}`,
    age: 20 + (index % 10),
    bio: 'Enjoys travelling, music and meeting new people.',
    distanceKm: (index + 1) * 0.6,
  })
);

async function fetchMockProfiles(batchIndex: number): Promise<Profile[]> {
  // Simulate network latency to test asynchronous profile loading.
  await new Promise(resolve => setTimeout(resolve, 500));

  const start = batchIndex * BATCH_SIZE;

  return MOCK_PROFILES.slice(start, start + BATCH_SIZE);
}

export default function SwipeDeck({ profiles }: SwipeDeckProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loadedProfiles, setLoadedProfiles] = useState<Profile[]>(profiles);
  const remainingProfiles = loadedProfiles.length - currentIndex;
  const currentProfile = loadedProfiles[currentIndex];
  const translateX = useSharedValue(0);
  const isAnimating = useSharedValue(false);
  const [isLoading, setIsLoading] = useState(false);
  const [batchIndex, setBatchIndex] = useState(0);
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
      console.log('Requesting batch:', batchIndex);

      const newProfiles = await fetchMockProfiles(batchIndex);

      if (newProfiles.length === 0) {
        setHasMoreProfiles(false);
        console.log('No more batches available');
        return;
      }
      // Filter out duplicate profile IDs before appending the new batch.
      setLoadedProfiles(prev => {
        const existingIds = new Set(prev.map(profile => profile.id));

        const uniqueProfiles = newProfiles.filter(profile => {
          if (existingIds.has(profile.id)) {
            return false;
          }

          existingIds.add(profile.id);
          return true;
        });

        return [...prev, ...uniqueProfiles];
      });

      setBatchIndex(prev => prev + 1);

      console.log('Received profiles:', newProfiles.length);

    } catch (error) {
      console.error('Failed to load profiles:', error);
      setLoadError(true);
    } finally {
      isFetching.current = false;
      setIsLoading(false);
    }
  }, [batchIndex, hasMoreProfiles]);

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
  function handleLike() {
    console.log("Liked:", loadedProfiles[currentIndex]?.name);
    nextProfile();
  }

  function handlePass() {
    console.log("Passed:", loadedProfiles[currentIndex]?.name);
    nextProfile();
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
      <View>
        <GestureDetector gesture={panGesture}>
          <Animated.View style={[animatedStyle]}>
            <ProfileCard
              name={currentProfile.name}
              age={currentProfile.age}
              bio={currentProfile.bio}
              distanceKm={currentProfile.distanceKm}
            />
          </Animated.View>
        </GestureDetector>

        <SwipeActions onLike={() => scheduleOnUI(animateSwipe, 'like')} onPass={() => scheduleOnUI(animateSwipe, 'pass')} />
      </View>
    ) : (
      <View>
        {loadError ? (
          <Text onPress={() => setLoadError(false)}>
            Failed to load profiles. Tap to retry.
          </Text>
        ) : isLoading || hasMoreProfiles ? (
          <ActivityIndicator size="large" color="#FF4D6D" />
        ) : (
          <Text>No more profiles available!</Text>
        )}
      </View>
    )

  )
}



