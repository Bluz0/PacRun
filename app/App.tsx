import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { HomeScreen } from './src/screens/HomeScreen';
import { ProfilScreen } from './src/screens/ProfilScreen';
import { ParametresScreen } from './src/screens/SettingScreen';
import { GameScreen } from './src/screens/GameScreen';
import { CourseSelectScreen } from './src/screens/CourseSelectScreen';

// Initialisation du Stack Navigator
const Stack = createNativeStackNavigator();

// Composant App principal
const App = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator 
        initialRouteName="Accueil"
        screenOptions={{
          headerStyle: { backgroundColor: '#1E1E24' },
          headerTintColor: '#FFF',
          headerTitleStyle: { fontWeight: 'bold' },
        }}
      >
        <Stack.Screen name="Accueil" component={HomeScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Game" component={GameScreen} options={{ title: 'Course en cours' }} />
        <Stack.Screen name="CourseSelect" component={CourseSelectScreen} options={{ title: 'Sélection du parcours' }} />
        <Stack.Screen name="Profil" component={ProfilScreen} options={{ title: 'Dossier Joueur' }} />
        <Stack.Screen name="Paramètres" component={ParametresScreen} options={{ title: 'Réglages' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default App;