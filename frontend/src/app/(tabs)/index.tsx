
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SwipeDeck from '@/components/swipe-deck';
import { Brand, Space, Type } from '@/constants/theme';

export default function DiscoverScreen() {

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Spark</Text>

        <SwipeDeck />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Brand.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Space.l,
    gap: Space.xl,
  },
  title: {
    ...Type.largeTitle,
    color: Brand.pink,
  },
});
