// One conversation. Opened from the Matches tab:
//   router.push({ pathname: '/chat/[matchId]', params: { matchId, name, userId } })
// userId (the other person) is optional; without it the screen looks it up for block/report.
// The live connection, catch-up after reconnects and duplicate handling live in lib/chat.ts.
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SafetyMenu } from '@/components/safety-menu';
import { Brand, MinTouch, Radius, Space, Type } from '@/constants/theme';
import { getMatches } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ChatStatus, useChat } from '@/lib/chat';

type Row =
  | { kind: 'message'; key: string; body: string; mine: boolean }
  | { kind: 'pending'; key: string; body: string; failed: boolean };

const STATUS_TEXT: Partial<Record<ChatStatus, string>> = {
  connecting: 'Connecting…',
  reconnecting: 'Reconnecting…',
  closed: 'This chat has ended.',
  unavailable: 'Chat needs the real server (demo mode is on).',
};

export default function ChatScreen() {
  const params = useLocalSearchParams<{ matchId: string; name?: string; userId?: string }>();
  const { matchId, name } = params;
  const { profile } = useAuth();
  const myId = profile?.user_id ?? '';
  const { messages, pending, status, hasOlder, loadingOlder, send, loadOlder } = useChat(matchId, myId);
  const [draft, setDraft] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [partnerId, setPartnerId] = useState<string | null>(params.userId ?? null);

  // Opened without userId (e.g. an old link): find the other person from the match list.
  useEffect(() => {
    if (partnerId || status === 'unavailable') return;
    getMatches()
      .then((list) => setPartnerId(list.find((m) => m.match_id === matchId)?.user_id ?? null))
      .catch(() => {});
  }, [partnerId, matchId, status]);

  function leaveChat() {
    if (router.canGoBack()) router.back();
    else router.replace('/matches');
  }

  // Unmatched or blocked while open: tell them, then go back to Matches.
  useEffect(() => {
    if (status !== 'closed') return;
    const timer = setTimeout(leaveChat, 2000);
    return () => clearTimeout(timer);
  }, [status]);

  // Newest first, because the list is inverted (newest at the bottom, like every chat app).
  const rows: Row[] = [
    ...[...pending].reverse().map((p) => ({ kind: 'pending' as const, key: p.clientId, body: p.body, failed: p.failed })),
    ...[...messages].reverse().map((m) => ({ kind: 'message' as const, key: m.id, body: m.body, mine: m.sender_id === myId })),
  ];

  const canSend = status !== 'closed' && status !== 'unavailable' && draft.trim().length > 0;

  function handleSend() {
    if (send(draft)) setDraft('');
  }

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: name ?? 'Chat',
          headerRight: () =>
            status === 'closed' || status === 'unavailable' ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Options for ${name ?? 'this match'}: unmatch, block or report`}
                hitSlop={12}
                onPress={() => setMenuOpen(true)}
                style={styles.headerButton}>
                <Text style={styles.headerButtonText}>•••</Text>
              </Pressable>
            ),
        }}
      />
      <SafetyMenu
        visible={menuOpen}
        name={name ?? 'this person'}
        matchId={matchId}
        userId={partnerId}
        onClose={() => setMenuOpen(false)}
        onEnded={leaveChat}
      />

      {STATUS_TEXT[status] ? (
        <Text style={[styles.status, status === 'closed' && styles.statusClosed]}>{STATUS_TEXT[status]}</Text>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}>
        <FlatList
          inverted
          data={rows}
          keyExtractor={(row) => row.key}
          contentContainerStyle={styles.list}
          onEndReached={loadOlder} // with an inverted list, the "end" is the top: older messages
          onEndReachedThreshold={0.2}
          ListFooterComponent={loadingOlder ? <ActivityIndicator color={Brand.textMuted} style={styles.older} /> : undefined}
          renderItem={({ item }) =>
            item.kind === 'message' ? (
              <Bubble body={item.body} mine={item.mine} />
            ) : (
              <Pressable
                disabled={!item.failed}
                onPress={() => send(item.body, item.key)}
                accessibilityRole="button"
                accessibilityLabel={item.failed ? 'Message not sent. Tap to retry.' : 'Sending message'}>
                <Bubble body={item.body} mine faded />
                <Text style={[styles.note, item.failed && styles.noteFailed]}>
                  {item.failed ? 'Not sent · Tap to retry' : 'Sending…'}
                </Text>
              </Pressable>
            )
          }
        />

        {rows.length === 0 && status === 'live' && !hasOlder ? (
          <Text style={styles.empty}>You matched with {name ?? 'them'}. Say hi!</Text>
        ) : null}

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder={status === 'closed' ? 'Chat ended' : 'Message'}
            placeholderTextColor={Brand.placeholder}
            editable={status !== 'closed' && status !== 'unavailable'}
            multiline
            maxLength={2000}
            accessibilityLabel="Message"
          />
          <Pressable
            style={({ pressed }) => [styles.send, !canSend && styles.sendDisabled, pressed && styles.sendPressed]}
            onPress={handleSend}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send">
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Bubble({ body, mine, faded = false }: { body: string; mine: boolean; faded?: boolean }) {
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs, faded && styles.faded]}>
      <Text style={styles.bubbleText}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  flex: { flex: 1 },
  status: { ...Type.footnote, color: Brand.textMuted, textAlign: 'center', paddingVertical: Space.xs },
  statusClosed: { color: Brand.error },
  list: { padding: Space.l, gap: Space.s },
  older: { marginVertical: Space.m },
  empty: { ...Type.subheadline, color: Brand.textMuted, textAlign: 'center', paddingBottom: Space.xxxl },
  bubble: { maxWidth: '80%', paddingVertical: Space.s, paddingHorizontal: Space.m, borderRadius: Radius.control },
  mine: { alignSelf: 'flex-end', backgroundColor: Brand.pink, borderBottomRightRadius: Space.xs },
  theirs: { alignSelf: 'flex-start', backgroundColor: Brand.surface, borderBottomLeftRadius: Space.xs },
  faded: { opacity: 0.6 },
  bubbleText: { ...Type.body, color: Brand.text },
  note: { ...Type.caption, color: Brand.textMuted, alignSelf: 'flex-end', marginTop: 2 },
  noteFailed: { color: Brand.error },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Space.s,
    padding: Space.m,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Brand.border,
  },
  input: {
    ...Type.body,
    flex: 1,
    maxHeight: 120,
    minHeight: MinTouch,
    color: Brand.text,
    backgroundColor: Brand.surface,
    borderRadius: Radius.control,
    borderWidth: 1,
    borderColor: Brand.controlBorder,
    paddingHorizontal: Space.m,
    paddingTop: Space.s + 2,
    paddingBottom: Space.s + 2,
  },
  send: {
    minHeight: MinTouch,
    paddingHorizontal: Space.l,
    borderRadius: Radius.pill,
    backgroundColor: Brand.pink,
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.4 },
  sendPressed: { backgroundColor: Brand.pinkPressed },
  sendText: { ...Type.headline, color: Brand.text },
  headerButton: { minWidth: MinTouch, minHeight: MinTouch, alignItems: 'center', justifyContent: 'center' },
  headerButtonText: { ...Type.headline, color: Brand.text, letterSpacing: 1 },
});
