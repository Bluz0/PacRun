import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export const ParametresScreen = () => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Options</Text>
        <Text style={styles.subtitle}>Configure ton expérience de course.</Text>
      </View>

      <View style={styles.menu}>
        <TouchableOpacity style={[styles.button, styles.buttonSecondary]} activeOpacity={0.8}>
          <Text style={styles.buttonText}>🔊 Audio : Activé</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, styles.buttonSecondary]} activeOpacity={0.8}>
          <Text style={styles.buttonText}>📳 Vibrations : Activées</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, styles.buttonSecondary]} activeOpacity={0.8}>
          <Text style={styles.buttonText}>🔠 Taille du texte : Normale</Text>
        </TouchableOpacity>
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