
import { useState } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { Brand, Radius, Space, Type } from '@/constants/theme';

type ProfileCardProps = {
    name: string;
    age: number;
    bio: string;
    distance: string;
    photos: string[];
    superLikedYou: boolean;
};

export default function ProfileCard({
    name,
    age,
    bio,
    distance,
    photos,
    superLikedYou,
}: ProfileCardProps) {
    const [imageFailed, setImageFailed] = useState(false);

    const imageSource = photos.length > 0 && !imageFailed
        ? { uri: photos[0] }
        : require('@/assets/images/profile-placeholder.png');

    return (
        <View style={styles.card}>
            <Image
                source={imageSource}
                style={styles.profileImage}
                onError={() => setImageFailed(true)}
                resizeMode="cover"
            />

            <View style={styles.details}>
                {superLikedYou && (
                    <Text style={styles.superLike}>
                        ★ Super Liked You
                    </Text>
                )}

                <Text style={styles.name}>
                    {name}, {age}
                </Text>

                <Text style={styles.distanceText}>
                    {distance}
                </Text>

                <Text style={styles.bio}>
                    {bio}
                </Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: Brand.surface,
        borderRadius: Radius.card,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: Brand.border,
    },
    profileImage: {
        width: '100%',
        height: 320,
        backgroundColor: Brand.surfaceRaised,
    },
    details: {
        padding: Space.xl,
        gap: Space.s,
    },
    name: {
        ...Type.title1,
        color: Brand.text,
    },
    bio: {
        ...Type.body,
        color: Brand.textMuted,
    },
    distanceText: {
        ...Type.subheadline,
        color: Brand.textMuted,
    },
    superLike: {
        ...Type.headline,
        color: Brand.yellow,
    },
});