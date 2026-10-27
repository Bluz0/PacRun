// src/screens/CourseSelectScreen.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Difficulty, QUARTER_COURSE } from '../data/courses';
import { useCourses } from '../hooks/useCourses';
import { GAME_CONFIG } from '../game/config';

const DIFFICULTY_COLOR: Record<Difficulty, string> = {
  Facile: '#3DDC84',
  Moyen: '#FFB020',
  Difficile: '#E63946',
};

export const CourseSelectScreen = ({ navigation }: any) => {
  // Parcours chargés depuis l'API (ou la copie hors ligne), null pendant le chargement
  const { courses, source } = useCourses();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Choisis ton parcours</Text>

      {source !== 'online' && (
        <Text style={styles.offline}>📡 Hors ligne : parcours enregistrés sur le téléphone</Text>
      )}

      <ScrollView contentContainerStyle={styles.list}>
        {/* Mode libre : pas de parcours, les pastilles sont sur toutes les rues autour de toi */}
        <TouchableOpacity
          style={[styles.card, styles.quarterCard]}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('Game', { course: QUARTER_COURSE, mode: 'quartier' })}
        >
          <View style={styles.cardTop}>
            <Text style={styles.cardName}>🗺️ {QUARTER_COURSE.name}</Text>
            <View style={[styles.badge, styles.quarterBadge]}>
              <Text style={styles.badgeText}>Libre</Text>
            </View>
          </View>
          <Text style={styles.cardDesc}>{QUARTER_COURSE.description}</Text>
          <View style={styles.cardStats}>
            <Text style={styles.stat}>📍 {GAME_CONFIG.QUARTER_RADIUS_M} m autour de toi</Text>
            <Text style={styles.stat}>⏱️ {QUARTER_COURSE.timeLimitMin} min</Text>
            <Text style={styles.stat}>👻 x{QUARTER_COURSE.ghostConfig.maxActive}</Text>
          </View>
        </TouchableOpacity>

        {!courses && <ActivityIndicator color="#FFD700" size="large" style={styles.loader} />}

        {courses?.map((course) => (
          <TouchableOpacity
            key={course.id}
            style={styles.card}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Game', { course, mode: 'course' })}
          >
            <View style={styles.cardTop}>
              <Text style={styles.cardName}>{course.name}</Text>
              <View style={[styles.badge, { backgroundColor: DIFFICULTY_COLOR[course.difficulty] }]}>
                <Text style={styles.badgeText}>{course.difficulty}</Text>
              </View>
            </View>

            <Text style={styles.cardDesc}>{course.description}</Text>

            <View style={styles.cardStats}>
              <Text style={styles.stat}>📏 {course.distanceKm} km</Text>
              <Text style={styles.stat}>⏱️ {course.timeLimitMin} min</Text>
              <Text style={styles.stat}>👻 x{course.ghostConfig.maxActive}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1E1E24' },
  title: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.5,
    textAlign: 'center',
    paddingTop: 20,
    paddingBottom: 6,
  },
  list: { padding: 20, gap: 16 },
  offline: { color: '#FFB020', fontSize: 13, textAlign: 'center', marginTop: 4 },
  loader: { marginTop: 20 },
  card: {
    backgroundColor: '#2A2A35',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#3A3A46',
  },
  quarterCard: { borderColor: '#3333ff' },
  quarterBadge: { backgroundColor: '#7DE3FF' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardName: { color: '#FFD700', fontSize: 20, fontWeight: '800' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeText: { color: '#111', fontSize: 12, fontWeight: '800' },
  cardDesc: { color: '#A0A0A0', fontSize: 14, marginTop: 8, lineHeight: 20 },
  cardStats: { flexDirection: 'row', gap: 18, marginTop: 14, flexWrap: 'wrap' },
  stat: { color: '#FFF', fontSize: 14, fontWeight: '600' },
});
