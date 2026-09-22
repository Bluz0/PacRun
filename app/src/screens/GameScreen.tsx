import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import Geolocation from 'react-native-geolocation-service';

export const GameScreen = () => {
  const [location, setLocation] = useState<any>(null);

  useEffect(() => {
    setLocation({ latitude: 45.6482, longitude: 5.8596 });
  }, []);

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
        <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
        <style>
          * { margin: 0; padding: 0; }
          html, body, #map { height: 100%; width: 100%; }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          const map = L.map('map').setView([${location?.latitude || 45.6482}, ${location?.longitude || 5.8596}], 15);
          
          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
          }).addTo(map);

          L.circleMarker([${location?.latitude || 45.6482}, ${location?.longitude || 5.8596}], {
            radius: 8,
            fillColor: '#0066ff',
            color: '#fff',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.8
          }).addTo(map).bindPopup('Moi');
        </script>
      </body>
    </html>
  `;

  return (
    <View style={styles.container}>
      {location ? (
        <WebView
          source={{ html: htmlContent }}
          style={styles.map}
        />
      ) : (
        <Text style={styles.text}>Chargement de la carte...</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  text: { color: '#FFF', fontSize: 16, textAlign: 'center', marginTop: 50 },
});