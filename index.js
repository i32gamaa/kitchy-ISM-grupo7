import 'react-native-url-polyfill/auto';
import { AppRegistry } from 'react-native';
import App from './App';
import { store } from './src/store';
import { setCurrentTab } from './src/store/hardwareSlice';
import { RadarNotifications } from './src/services/radarNotifications';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);

// Tocar el aviso del radar con la app en segundo plano abre la lista de la compra
RadarNotifications.registerBackgroundPress(() =>
  store.dispatch(setCurrentTab('list')),
);
