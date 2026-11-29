import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { HomeScreen } from './src/screens/HomeScreen';
import { ProfilScreen } from './src/screens/ProfilScreen';
import { ParametresScreen } from './src/screens/SettingScreen';
import { GameScreen } from './src/screens/GameScreen';
import { CourseSelectScreen } from './src/screens/CourseSelectScreen';
import { UsernameScreen } from './src/screens/UsernameScreen';
import { getUsername } from './src/services/player';
import { getCourses } from './src/services/courseService';
import { flushPendingRuns } from './src/services/runService';

// Initialisation du Stack Navigator
const Stack = createNativeStackNavigator();

// Composant App principal
const App = () => {
  // Premier écran : choix du pseudo si le joueur n'en a pas encore, sinon l'accueil.
  // null = on est en train de lire le stockage du téléphone.
  const [initialRoute, setInitialRoute] = useState<'Username' | 'Accueil' | null>(null);

  useEffect(() => {
    getUsername().then((name) => setInitialRoute(name ? 'Accueil' : 'Username'));
    // En arrière-plan, dès l'ouverture : télécharge les parcours et leurs tracés
    // (gardés sur le téléphone pour jouer hors ligne) et envoie les parties en attente.
    getCourses();
    flushPendingRuns(); // envoie les runs terminés mais pas encore synchronisés du mode hors ligne
  }, []);

  // Pendant la lecture (quelques millisecondes), écran vide aux couleurs de l'app
  if (!initialRoute) return <View style={styles.loading} />;

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerStyle: { backgroundColor: '#1E1E24' },
          headerTintColor: '#FFF',
          headerTitleStyle: { fontWeight: 'bold' },
        }}
      >
        <Stack.Screen name="Username" component={UsernameScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Accueil" component={HomeScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Game" component={GameScreen} options={{ title: 'Course en cours' }} />
        <Stack.Screen name="CourseSelect" component={CourseSelectScreen} options={{ title: 'Sélection du parcours' }} />
        <Stack.Screen name="Profil" component={ProfilScreen} options={{ title: 'Dossier Joueur' }} />
        <Stack.Screen name="Paramètres" component={ParametresScreen} options={{ title: 'Réglages' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: '#1E1E24' },
});

export default App;
