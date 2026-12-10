// Unmatch / Block / Report menu for the chat screen (SAF-1 to SAF-3).
// A Modal, not ActionSheetIOS or Alert, so it works the same on iPhone, Android and the web.
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { Brand, MinTouch, Radius, Space, Type } from '@/constants/theme';
import { ApiError, blockUser, REPORT_REASONS, ReportReason, reportUser, unmatch } from '@/lib/api';

type Step = 'menu' | 'confirm-unmatch' | 'confirm-block' | 'report' | 'reported';

type Props = {
  visible: boolean;
  name: string;
  matchId: string;
  /** The other person; needed for block and report. */
  userId: string | null;
  onClose: () => void;
  /** Called after unmatch or block succeeds: the chat is over. */
  onEnded: () => void;
};

const REASON_LABEL: Record<ReportReason, string> = {
  spam: 'Spam',
  harassment: 'Harassment',
  'fake profile': 'Fake profile',
  'inappropriate message': 'Inappropriate message',
  other: 'Something else',
};

export function SafetyMenu({ visible, name, matchId, userId, onClose, onEnded }: Props) {
  const [step, setStep] = useState<Step>('menu');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setStep('menu');
    setError(null);
    onClose();
  }

  async function run(action: () => Promise<unknown>, after: () => void) {
    setBusy(true);
    setError(null);
    try {
      await action();
      after();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const doUnmatch = () => run(() => unmatch(matchId), () => { close(); onEnded(); });
  const doBlock = () => run(() => blockUser(userId!), () => { close(); onEnded(); });
  const doReport = (reason: ReportReason) => run(() => reportUser(userId!, reason), () => setStep('reported'));

  let body;
  if (step === 'menu') {
    body = (
      <>
        <Text style={styles.title}>{name}</Text>
        <Option label="Unmatch" onPress={() => setStep('confirm-unmatch')} />
        <Option label="Block" danger disabled={!userId} onPress={() => setStep('confirm-block')} />
        <Option label="Report" danger disabled={!userId} onPress={() => setStep('report')} />
        <PrimaryButton title="Cancel" variant="secondary" onPress={close} />
      </>
    );
  } else if (step === 'confirm-unmatch') {
    body = (
      <>
        <Text style={styles.title}>Unmatch {name}?</Text>
        <Text style={styles.detail}>The chat ends for both of you and they leave your matches.</Text>
        <PrimaryButton title="Unmatch" loading={busy} onPress={doUnmatch} />
        <PrimaryButton title="Cancel" variant="secondary" onPress={close} />
      </>
    );
  } else if (step === 'confirm-block') {
    body = (
      <>
        <Text style={styles.title}>Block {name}?</Text>
        <Text style={styles.detail}>
          You won't see each other in Discover again, and this chat ends for both of you. They aren't told.
        </Text>
        <PrimaryButton title="Block" loading={busy} onPress={doBlock} />
        <PrimaryButton title="Cancel" variant="secondary" onPress={close} />
      </>
    );
  } else if (step === 'report') {
    body = (
      <>
        <Text style={styles.title}>Why are you reporting {name}?</Text>
        <Text style={styles.detail}>Reports are private. {name} isn't told.</Text>
        {REPORT_REASONS.map((reason) => (
          <Option key={reason} label={REASON_LABEL[reason]} disabled={busy} onPress={() => doReport(reason)} />
        ))}
        <PrimaryButton title="Cancel" variant="secondary" onPress={close} />
      </>
    );
  } else {
    body = (
      <>
        <Text style={styles.title}>Thanks for telling us</Text>
        <Text style={styles.detail}>We'll review it. You can also block {name} so you never see each other again.</Text>
        <PrimaryButton title={`Block ${name}`} loading={busy} onPress={doBlock} />
        <PrimaryButton title="Done" variant="secondary" onPress={close} />
      </>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close menu">
        {/* Pressable with no onPress stops taps on the sheet from closing it. */}
        <Pressable style={styles.sheet} accessibilityViewIsModal>
          {body}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Option({ label, onPress, danger, disabled }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.optionPressed, disabled && styles.faded]}>
      <Text style={[styles.optionText, danger && styles.danger]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Brand.surface,
    borderTopLeftRadius: Radius.card,
    borderTopRightRadius: Radius.card,
    padding: Space.xxl,
    paddingBottom: Space.xxxl,
    gap: Space.m,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  title: { ...Type.title3, color: Brand.text, textAlign: 'center', marginBottom: Space.xs },
  detail: { ...Type.subheadline, color: Brand.textMuted, textAlign: 'center', marginBottom: Space.s },
  option: {
    minHeight: MinTouch + 6,
    borderRadius: Radius.control,
    backgroundColor: Brand.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionPressed: { backgroundColor: Brand.border },
  optionText: { ...Type.headline, color: Brand.text },
  danger: { color: Brand.error },
  faded: { opacity: 0.4 },
  error: { ...Type.subheadline, color: Brand.error, textAlign: 'center' },
});
