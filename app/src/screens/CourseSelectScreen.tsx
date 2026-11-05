// src/screens/CourseSelectScreen.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Difficulty } from '../data/courses';
import { useCourses } from '../hooks/useCourses';
import { GAME_CONFIG } from '../game/config';

const DIFFICULTY_COLOR: Record<Difficulty, string> = {
  Facile: '#3DDC84',
  Moyen: '#FFB020',
  Difficile: '#E63946',
};

// Fantômes en même temps dans la partie (même calcul que maxGhosts() dans game/web/ghosts.ts)
const ghostCount = (maxActive: number) => Math.min(4, maxActive + GAME_CONFIG.GHOST_EXTRA_ACTIVE);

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
        {!courses && <ActivityIndicator color="#FFD700" size="large" style={styles.loader} />}

        {courses?.map((course) => (
          <TouchableOpacity
            key={course.id}
            style={styles.card}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Game', { course })}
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
              <Text style={styles.stat}>👻 x{ghostCount(course.ghostConfig.maxActive)}</Text>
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
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardName: { color: '#FFD700', fontSize: 20, fontWeight: '800' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeText: { color: '#111', fontSize: 12, fontWeight: '800' },
  cardDesc: { color: '#A0A0A0', fontSize: 14, marginTop: 8, lineHeight: 20 },
  cardStats: { flexDirection: 'row', gap: 18, marginTop: 14, flexWrap: 'wrap' },
  stat: { color: '#FFF', fontSize: 14, fontWeight: '600' },
});
