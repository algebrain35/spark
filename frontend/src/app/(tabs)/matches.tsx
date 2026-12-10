// Matches tab: everyone you've matched with, newest first (GET /matches). tapping a match opens its chat screen. The list reloads every time the tab is opened, so a chat that was unmatched or blocked just disappears right away
import {Image} from 'expo-image';
import {router, useFocusEffect} from 'expo-router';
import {useCallback, useState} from 'react';
import {ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {PrimaryButton} from '@/components/primary-button';
import {BottomTabInset, Brand} from '@/constants/theme';
import {ApiError, getMatches, Match} from '@/lib/api';
import {DEMO_MODE} from '@/lib/demo-server';
const PLACEHOLDER = require('@/assets/images/profile-placeholder.png');

export default function MatchesScreen() {
  const [matches, setMatches] = useState<Match[] | null>(null); // it is null until the first load finishes
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    if (DEMO_MODE) return;
    try {
      setMatches(await getMatches());
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error. Please try again");
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }
  function openChat(match: Match) {
    router.push({
      pathname: '/chat/[matchId]',
      params: { matchId: match.match_id, name: match.name ?? 'Your match', userId: match.user_id },
    });
  }
  let content;
  if (DEMO_MODE) {
    content = <Message title="Matches need the real server" detail="Demo mode is currently on" />;
  } else if (matches === null && error === null) {
    content = <ActivityIndicator color={Brand.textMuted} style={styles.loading} />;
  } else if (matches === null) {
    content = <Message title="Error: can't load your matches" detail={error ?? ''} onRetry={refresh} />;
  } else {
    content = (
      <FlatList
        data={matches}
        keyExtractor={(match) => match.match_id}
        contentContainerStyle={[styles.list, { paddingBottom: BottomTabInset + 40 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Brand.textMuted} />}
        ListHeaderComponent={error ? <Text style={styles.error}>{error}</Text> : undefined}
        ListEmptyComponent={
          <Message
            title="No matches yet"
            detail="When you and someone both like each other, they'll show up here."
          />
        }
        renderItem={({ item }) => <MatchRow match={item} onPress={() => openChat(item)} />}
      />
    );
  }
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Text style={styles.pageTitle} accessibilityRole="header">
        Matches
      </Text>
      {content}
    </SafeAreaView>
  );
}

function MatchRow({ match, onPress }: { match: Match; onPress: () => void }) {
  const name = match.name ?? 'Your match';
  const when = matchedWhen(match.created_at);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${when}. Open chat`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <Image
        source={match.photo ? { uri: match.photo } : PLACEHOLDER}
        placeholder={PLACEHOLDER}
        style={styles.avatar}
        contentFit="cover"
      />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.rowDetail}>{when}</Text>
      </View>
      <View style={styles.arrow} importantForAccessibility="no-hide-descendants">
        <Text style={styles.arrowText}>›</Text>
      </View>
    </Pressable>
  );
}
function Message({ title, detail, onRetry }: { title: string; detail: string; onRetry?: () => void }) {
  return (
    <View style={styles.message}>
      <Text style={styles.messageTitle}>{title}</Text>
      <Text style={styles.messageDetail}>{detail}</Text>
      {onRetry ? (
        <View style={styles.retry}>
          <PrimaryButton title="Try Again" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}
function matchedWhen(createdAt: string) {
  const date = new Date(createdAt);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Matched today';
  if (date.toDateString() === yesterday.toDateString()) return 'Matched yesterday';
  return `Matched ${date.toLocaleDateString(undefined, {day: 'numeric', month: 'short'})}`;
}

const styles = StyleSheet.create({
  // The whole screen
  screen: { flex: 1, backgroundColor: Brand.background },
  // "Matches" title at the top
  pageTitle: { fontSize: 34, fontWeight: 'bold', color: 'white', paddingHorizontal: 20, paddingTop: 16, marginBottom: 8 },
  // Spinner while loading
  loading: { marginTop: 32 },
  // The list of matches
  list: { flexGrow: 1, paddingHorizontal: 20, gap: 12 },
  // Red error text
  error: { fontSize: 13, color: Brand.error, textAlign: 'center' },
  // One match row
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 40, backgroundColor: Brand.surface },
  rowPressed: { backgroundColor: Brand.surfaceRaised },
  // Round profile photo
  avatar: { width: 56, height: 56, borderRadius: 28 },
  // Name and Matched today
  rowText: { flex: 1 },
  rowTitle: { fontSize: 17, fontWeight: 'bold', color: 'white' },
  rowDetail: { fontSize: 13, color: Brand.textMuted },
  // Round › button on the right
  arrow: { width: 32, height: 32, borderRadius: 16, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 20, color: 'white' },
  // Messages like "No matches yet"
  message: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  messageTitle: { fontSize: 20, fontWeight: 'bold', color: 'white', textAlign: 'center' },
  messageDetail: { fontSize: 15, color: Brand.textMuted, textAlign: 'center', marginTop: 8 },
  // Try Again button
  retry: { alignSelf: 'stretch', marginTop: 16 },
});

