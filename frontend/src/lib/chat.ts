// Live chat for one match: history over HTTP, new messages over the WebSocket.
//
// The rules that keep a chat correct (spec section 7):
// 1. On every (re)connect: remember the newest message we have, open the socket,
//    THEN fetch anything newer. Fetching first could miss a message sent in between.
// 2. Messages can arrive twice (live and in a fetch), so they are merged by id,
//    and sorted by id. UUIDv7 ids are time-ordered, so that is chronological.
// 3. Our own message comes back twice: an "ack" and a "message" frame, in either order.
//    Unconfirmed messages are kept by client id, confirmed ones by server id.
import { useCallback, useEffect, useRef, useState } from 'react';

import { DEMO_MODE } from '@/lib/demo-server';
import { ApiError, ChatMessage, chatSocketUrl, getMessages } from '@/lib/api';

export type PendingMessage = { clientId: string; body: string; failed: boolean };
export type ChatStatus = 'connecting' | 'live' | 'reconnecting' | 'closed' | 'unavailable';

const PAGE_SIZE = 100;
const MAX_BODY = 2000;

// ---- Pure helpers (no React), so they are easy to test ----

/** Add messages, dropping duplicates by id, oldest first. */
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  if (incoming.length === 0) return current;
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, { ...byId.get(m.id), ...m });
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Our own message arrived as a "message" frame before its ack: stop showing it as pending. */
export function dropEchoedPending(pending: PendingMessage[], body: string): PendingMessage[] {
  const index = pending.findIndex((p) => !p.failed && p.body === body);
  return index === -1 ? pending : pending.filter((_, i) => i !== index);
}

function newClientId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ---- The hook the screen uses ----

export function useChat(matchId: string, myUserId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>(DEMO_MODE ? 'unavailable' : 'connecting');
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const socket = useRef<WebSocket | null>(null);
  const newestId = useRef<string | null>(null); // newest message we KNOW we have everything up to
  const caughtUp = useRef(false); // false between a (re)connect and its catch-up fetch
  const retries = useRef(0);
  const ended = useRef(false); // chat closed, or screen left: never reconnect
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  const pendingRef = useRef<PendingMessage[]>([]);
  pendingRef.current = pending;

  const addMessages = useCallback((incoming: ChatMessage[]) => {
    setMessages((current) => mergeMessages(current, incoming));
  }, []);

  const closeChat = useCallback(() => {
    ended.current = true;
    setStatus('closed');
    socket.current?.close();
  }, []);

  // Rule 1: fetch everything after `since`, page by page.
  const catchUp = useCallback(
    async (since: string | null) => {
      try {
        if (since === null) {
          const newest = await getMessages(matchId);
          addMessages(newest);
          setHasOlder(newest.length === PAGE_SIZE);
          if (newest.length) newestId.current = newest[newest.length - 1].id;
        } else {
          let cursor = since;
          for (;;) {
            const page = await getMessages(matchId, { after: cursor });
            addMessages(page);
            if (page.length) cursor = page[page.length - 1].id;
            if (page.length < PAGE_SIZE) break;
          }
          newestId.current = cursor;
        }
        caughtUp.current = true;
      } catch (e) {
        // 404: not a member any more (unmatched or blocked while we were away).
        if (e instanceof ApiError && e.status === 404) closeChat();
      }
    },
    [matchId, addMessages, closeChat],
  );

  const connect = useCallback(() => {
    if (ended.current) return;
    const since = newestId.current; // captured BEFORE the socket opens (rule 1)
    caughtUp.current = false;

    const ws = new WebSocket(chatSocketUrl());
    socket.current = ws;

    ws.onopen = () => {
      retries.current = 0;
      setStatus('live');
      catchUp(since);
    };

    ws.onmessage = (event) => {
      let frame: any;
      try {
        frame = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (frame.match_id && frame.match_id !== matchId) return; // another chat's traffic

      if (frame.type === 'message') {
        addMessages([{ id: frame.id, sender_id: frame.sender_id, body: frame.body, read_at: null }]);
        if (frame.sender_id === myUserId) setPending((p) => dropEchoedPending(p, frame.body)); // rule 3
        // Only move our "newest" marker once the catch-up fetch is done,
        // otherwise a reconnect could skip messages we never fetched.
        if (caughtUp.current) newestId.current = frame.id;
      } else if (frame.type === 'ack') {
        // Rule 3: confirmed. If its "message" frame already arrived, the merge ignores the duplicate.
        const sent = pendingRef.current.find((m) => m.clientId === frame.client_msg_id);
        setPending((p) => p.filter((m) => m.clientId !== frame.client_msg_id));
        if (sent) addMessages([{ id: frame.id, sender_id: myUserId, body: sent.body, read_at: null }]);
      } else if (frame.type === 'chat_closed') {
        closeChat();
      } else if (frame.type === 'error') {
        if (frame.reason === 'invalid_match') closeChat();
        else if (frame.client_msg_id) {
          setPending((p) => p.map((m) => (m.clientId === frame.client_msg_id ? { ...m, failed: true } : m)));
        }
      }
    };

    ws.onclose = () => {
      if (socket.current !== ws || ended.current) return;
      setStatus('reconnecting');
      // Anything still "sending" will never be acknowledged on this connection.
      setPending((p) => p.map((m) => ({ ...m, failed: true })));
      const delay = Math.min(1000 * 2 ** retries.current, 10_000); // 1s, 2s, 4s, 8s, 10s...
      retries.current += 1;
      setTimeout(connect, delay);
    };
  }, [matchId, myUserId, addMessages, catchUp, closeChat]);

  useEffect(() => {
    if (DEMO_MODE) return;
    ended.current = false;
    connect();
    return () => {
      ended.current = true; // leaving the screen: close for good, no reconnect
      socket.current?.close();
      socket.current = null;
    };
  }, [connect]);

  const send = useCallback(
    (text: string, retryOf?: string) => {
      const body = text.trim();
      if (!body || body.length > MAX_BODY || status === 'closed') return false;
      const clientId = newClientId();
      setPending((p) => [...p.filter((m) => m.clientId !== retryOf), { clientId, body, failed: false }]);
      const ws = socket.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'send', match_id: matchId, body, client_msg_id: clientId }));
      } else {
        setPending((p) => p.map((m) => (m.clientId === clientId ? { ...m, failed: true } : m)));
      }
      return true;
    },
    [matchId, status],
  );

  const loadOlder = useCallback(async () => {
    const oldest = messagesRef.current[0];
    if (!hasOlder || loadingOlder || !oldest) return;
    setLoadingOlder(true);
    try {
      const page = await getMessages(matchId, { before: oldest.id });
      addMessages(page);
      setHasOlder(page.length === PAGE_SIZE);
    } catch {
      // Leave hasOlder as it is; scrolling up again will retry.
    } finally {
      setLoadingOlder(false);
    }
  }, [matchId, hasOlder, loadingOlder, addMessages]);

  return { messages, pending, status, hasOlder, loadingOlder, send, loadOlder };
}
