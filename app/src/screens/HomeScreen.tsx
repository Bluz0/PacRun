import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CustomButton } from '../components/CustomButton';

export const HomeScreen = ({ navigation }: any) => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>PacRun</Text>
        <Text style={styles.subtitle}>Échappe aux fantômes, valide ton parcours.</Text>
      </View>

      <View style={styles.menu}>
        {/* On passe d'abord par le choix du parcours avant la carte */}
        <CustomButton title="JOUER" onPress={() => navigation.navigate('CourseSelect')} />

        <CustomButton title="PROFIL" onPress={() => navigation.navigate('Profil')} isSecondary={true} />

        <CustomButton title="PARAMÈTRES" onPress={() => navigation.navigate('Paramètres')} isSecondary={true} />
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
});