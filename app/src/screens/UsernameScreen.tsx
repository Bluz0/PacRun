// src/screens/UsernameScreen.tsx
// Choix du pseudo. Deux usages :
//   - au premier lancement (App.tsx l'affiche à la place de l'accueil) → puis accueil
//   - depuis le Profil, pour changer de pseudo (paramètre edit: true) → puis retour au Profil

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { CustomButton } from '../components/CustomButton';
import { USERNAME_MAX, getUsername, setUsername, validateUsername } from '../services/player';

export const UsernameScreen = ({ navigation, route }: any) => {
  const isEdit = route?.params?.edit === true;

  // "Champ contrôlé" : le texte tapé est stocké dans l'état React (name),
  // et le TextInput affiche toujours cette valeur.
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  // En modification, on pré-remplit avec le pseudo actuel
  useEffect(() => {
    if (isEdit) {
      getUsername().then((current) => current && setName(current));
    }
  }, [isEdit]);

  const onSubmit = async () => {
    const problem = validateUsername(name);
    if (problem) {
      setError(problem);
      return;
    }
    await setUsername(name);
    if (isEdit) {
      navigation.goBack();
    } else {
      // replace (et non navigate) : impossible de revenir sur cet écran avec "retour"
      navigation.replace('Accueil');
    }
  };

  return (
    // Remonte le contenu quand le clavier s'ouvre (sinon il cache le champ)
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{isEdit ? 'Pseudo' : 'PacRun'}</Text>
        <Text style={styles.subtitle}>
          {isEdit ? 'Choisis ton nouveau pseudo.' : 'Bienvenue ! Choisis ton pseudo de coureur.'}
        </Text>
      </View>

      <View style={styles.form}>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(null); // on efface l'erreur dès que le joueur retape
          }}
          placeholder="Ton pseudo"
          placeholderTextColor="#666"
          maxLength={USERNAME_MAX}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={onSubmit} // touche "Entrée" du clavier
        />
        {error && <Text style={styles.error}>{error}</Text>}

        <CustomButton title={isEdit ? 'ENREGISTRER' : "C'EST PARTI"} onPress={onSubmit} />
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1E1E24',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  header: { alignItems: 'center', paddingHorizontal: 20 },
  title: { fontSize: 48, fontWeight: '900', color: '#FFD700', letterSpacing: 2 },
  subtitle: { fontSize: 16, color: '#A0A0A0', marginTop: 5, textAlign: 'center' },
  form: { width: '100%', paddingHorizontal: 40, gap: 16 },
  input: {
    backgroundColor: '#2A2A35',
    borderColor: '#3A3A46',
    borderWidth: 1,
    borderRadius: 12,
    color: '#FFF',
    fontSize: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  error: { color: '#E63946', fontSize: 14, marginTop: -8 },
});
