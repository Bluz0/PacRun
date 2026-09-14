import React from 'react';
import { SafeAreaView, Text, StyleSheet } from 'react-native';
import { UrlTile } from "react-native-maps";


const App = () => {
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.text}>Projet Initialisé ! 🏃‍♂️</Text>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  text: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
});

export default App;