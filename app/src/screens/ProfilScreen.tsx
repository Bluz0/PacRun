import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { usePlayerStats } from '../hooks/usePlayerStats';
import { getUsername } from '../services/player';

export const ProfilScreen = ({ navigation }: any) => {
  // Statistiques calculées par le serveur à partir des parties enregistrées (GET /runs/stats)
  const { loading, stats, online } = usePlayerStats();

  // useFocusEffect : relu à chaque fois que l'écran redevient visible,
  // donc aussi au retour de l'écran de modification du pseudo.
  const [username, setUsernameText] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      getUsername().then(setUsernameText);
    }, []),
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Profil</Text>
        <Text style={styles.subtitle}>Coureur : {username ?? '...'}</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Username', { edit: true })}>
          <Text style={styles.editLink}>✏️ Modifier le pseudo</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statsCard}>
        {loading ? (
          <ActivityIndicator color="#FFD700" size="large" />
        ) : !stats ? (
          <Text style={styles.statText}>Pas encore de statistiques : lance une partie !</Text>
        ) : (
          <>
            <Text style={styles.statText}>🏁 Parties : {stats.runs} ({stats.wins} gagnées)</Text>
            <Text style={styles.statText}>🏃‍♂️ Distance totale : {(stats.distanceM / 1000).toFixed(1)} km</Text>
            <Text style={styles.statText}>🪙 Pièces récoltées : {stats.pelletsEaten}</Text>
            <Text style={styles.statText}>👻 Fantômes esquivés : {stats.ghostsDodged}</Text>
            <Text style={styles.statText}>⚡ Fantômes mangés : {stats.ghostsEaten}</Text>
            <Text style={styles.statText}>🏆 Meilleur score : {stats.bestScore}</Text>
          </>
        )}
        {!loading && !online && (
          <Text style={styles.offline}>📡 Hors ligne : dernières stats connues</Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1E1E24',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: 20,
  },
  header: {
    alignItems: 'center',
    marginTop: 20,
  },
  selectorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '90%',
    marginTop: 10,
  },
  headerSelection: {
    alignItems: 'center',
    flex: 1,
  },
  arrowButton: {
    padding: 15,
    backgroundColor: '#2A2A35',
    borderRadius: 50,
  },
  arrowText: {
    color: '#FFD700',
    fontSize: 24,
  },
  title: {
    fontSize: 48,
    fontWeight: '900',
    color: '#FFD700',
    letterSpacing: 2,
  },
  subtitle: {
    fontSize: 16,
    color: '#A0A0A0',
    marginTop: 5,
  },
  menu: {
    width: '100%',
    paddingHorizontal: 40,
    gap: 20,
  },
  button: {
    backgroundColor: '#E63946',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 3,
    width: '90%',
    alignSelf: 'center',
  },
  buttonSecondary: {
    backgroundColor: '#457B9D',
  },
  buttonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  statsCard: {
    backgroundColor: '#2A2A35',
    padding: 30,
    borderRadius: 16,
    width: '85%',
    gap: 15,
  },
  statText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '500',
  },
  editLink: {
    color: '#FFD700',
    fontSize: 14,
    marginTop: 10,
  },
  offline: {
    color: '#FFB020',
    fontSize: 13,
    textAlign: 'center',
  },
  placeholderMap: {
    width: '90%',
    height: 350,
    backgroundColor: '#2A2A35',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#457B9D',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  mapText: {
    color: '#A0A0A0',
    fontSize: 16,
    fontStyle: 'italic',
  }
});