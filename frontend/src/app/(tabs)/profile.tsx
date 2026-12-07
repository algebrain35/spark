// Profile tab: a big photo card with the user's name and age, links to edit
// each part of the profile, and sign out.
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { BottomTabInset, Brand, Radius, Space, Type } from '@/constants/theme';
import { GENDERS } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function ProfileScreen() {
  const { profile, photos, signOut } = useAuth();
  if (!profile) return null;

  const mainPhoto = photos[0] ?? profile.photos[0];
  const photoCount = photos.length || profile.photos.length;
  const prefs = profile.preferences;
  const showing =
    prefs.show_genders.length === GENDERS.length
      ? 'Everyone'
      : GENDERS.filter((g) => prefs.show_genders.includes(g.value))
          .map((g) => g.label)
          .join(', ');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: BottomTabInset + 40 }]}>
        <Text style={styles.pageTitle} accessibilityRole="header">
          Profile
        </Text>

        <View
          style={styles.card}
          accessible
          accessibilityLabel={`${profile.name}, ${profile.age}. ${profile.bio}`}>
          {mainPhoto ? <Image source={{ uri: mainPhoto }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          {/* Darkens the bottom of the photo so the white name stays readable. */}
          <LinearGradient colors={['transparent', 'rgba(0, 0, 0, 0.8)']} style={styles.fade} />
          <View style={styles.cardOutline} pointerEvents="none" />
          <View style={styles.cardText}>
            <Text style={styles.name}>
              {profile.name}, {profile.age}
            </Text>
            {profile.bio ? (
              <Text style={styles.bio} numberOfLines={2}>
                {profile.bio}
              </Text>
            ) : null}
          </View>
        </View>

        <Text style={styles.section}>Profile</Text>
        <Row title="Edit Profile" detail="Name, birthday, gender, bio" href="/edit/profile" />
        <Row title="Photos" detail={`${photoCount} of 6`} href="/edit/photos" />

        <Text style={styles.section}>Settings</Text>
        <Row
          title="Discovery Settings"
          detail={`${showing} · ${prefs.min_age}–${prefs.max_age} · up to ${prefs.max_distance_km} km`}
          href="/edit/preferences"
        />

        <View style={styles.signOut}>
          <PrimaryButton title="Sign Out" variant="secondary" onPress={signOut} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ title, detail, href }: { title: string; detail: string; href: Href }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}`}
      onPress={() => router.push(href)}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDetail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <View style={styles.arrow} importantForAccessibility="no-hide-descendants">
        <Text style={styles.arrowText}>›</Text>
      </View>
    </Pressable>
  );
}

const ARROW = 32; // the round › button on each row
const ROW_INSET = Space.m; // space around that button

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.background },
  content: { paddingHorizontal: Space.xl, paddingTop: Space.l, gap: Space.m },
  pageTitle: { ...Type.largeTitle, color: Brand.text, marginBottom: Space.s },
  card: {
    height: 420,
    borderRadius: Radius.card,
    overflow: 'hidden',
    backgroundColor: Brand.surface,
    justifyContent: 'flex-end',
  },
  // A thin, faint white edge so the photo doesn't bleed into the dark background.
  cardOutline: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Brand.photoOutline,
  },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, top: '45%' },
  cardText: { padding: Space.xl, gap: Space.xs },
  name: { ...Type.largeTitle, color: Brand.text },
  bio: { ...Type.subheadline, color: 'rgba(255, 255, 255, 0.85)' },
  section: {
    ...Type.caption,
    fontWeight: '600',
    color: Brand.textMuted,
    marginTop: Space.xl,
    letterSpacing: 0.6, // small capitals read better slightly spaced out
    textTransform: 'uppercase',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.m,
    backgroundColor: Brand.surface,
    // Concentric corners: the round button's radius plus the space around it.
    borderRadius: ARROW / 2 + ROW_INSET,
    paddingLeft: Space.l + 2,
    paddingRight: ROW_INSET,
    paddingVertical: ROW_INSET,
  },
  rowPressed: { backgroundColor: Brand.surfaceRaised, transform: [{ scale: 0.98 }] },
  rowText: { flex: 1 },
  rowTitle: { ...Type.headline, color: Brand.text },
  rowDetail: { ...Type.footnote, color: Brand.textMuted, marginTop: 2 },
  arrow: {
    width: ARROW,
    height: ARROW,
    borderRadius: ARROW / 2,
    backgroundColor: Brand.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: { ...Type.title3, color: Brand.text, lineHeight: 22 },
  signOut: { marginTop: Space.xxl },
});
