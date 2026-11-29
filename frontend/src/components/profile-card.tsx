
import { View, Text, StyleSheet, Image } from 'react-native';

type ProfileCardProps = {
    name: string;
    age: number;
    bio: string;
    distanceKm: number;
};
export default function ProfileCard(
    { name, age, bio, distanceKm }: ProfileCardProps
) {
    return (
        <View style={styles.card}>
            {/* Temporary placeholder until profile photos are integrated. */}
            <Image
                source={require('@/assets/images/profile-placeholder.png')}
                style={styles.profileImage}
            />
            <Text style={styles.name}>{name}, {age}</Text>
            <Text style={styles.bio}>{bio}</Text>
            {/* Display distance rounded to the nearest km, with a special case for distances under 1 km. */}
            <Text style={styles.distanceText}>
                📍    {distanceKm < 1
                    ? 'Less than 1 km away'
                    : `${Math.round(distanceKm)} km away`}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 20,
        margin: 10,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    profileImage: {
        width: 100,
        height: 100,
        borderRadius: 50,
        marginBottom: 10,
    },
    name: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 5,
    },
    bio: {
        fontSize: 16,
        color: '#666',
    },
    distanceText: {
        fontSize: 14,
        color: '#6B7280',
        fontWeight: '500',
        marginTop: 8,
    }
});

