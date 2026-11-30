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
const PREFETCH_THRESHOLD = 5;
const API_URL = process.env.EXPO_PUBLIC_API_URL;
const DEV_TOKEN = process.env.EXPO_PUBLIC_DISCOVERY_DEV_TOKEN;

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

// Retrieve a batch of eligible profiles from the Discovery API.
async function fetchProfiles(excludedIds: string[]): Promise<Profile[]> {
  if (!API_URL) {
  throw new Error('Discovery API URL is missing');
}

  const query = excludedIds
    .map(id => `excluded_ids=${encodeURIComponent(id)}`)
    .join('&');

  const url = `${API_URL}/discovery/deck${query ? `?${query}` : ''}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: DEV_TOKEN
  ? { 'X-Dev-Token': DEV_TOKEN }
  : {},
  });

  if (!response.ok) {
    throw new Error(`Discovery request failed: ${response.status}`);
  }

  return await response.json();
}

export default function SwipeDeck({ profiles }: SwipeDeckProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loadedProfiles, setLoadedProfiles] = useState<Profile[]>(profiles);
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
    // Exclude all previously loaded profiles from the next batch.
    const excludedIds = loadedProfiles.map(profile => profile.id);

    console.log('Requesting profiles. Excluded:', excludedIds.length);

    const newProfiles = await fetchProfiles(excludedIds);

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

    console.log('Received profiles:', newProfiles.length);

  } catch (error) {
    console.error('Failed to load profiles:', error);
    setLoadError(true);
  } finally {
    isFetching.current = false;
    setIsLoading(false);
  }
}, [loadedProfiles, hasMoreProfiles]);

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



