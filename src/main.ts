import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Register PWA service worker with manual prompt mode (prevents spontaneous app reloads)
registerSW({
  immediate: false,
  onNeedRefresh() {
    console.log('SchemaCraft update available in background (no auto-reload)');
  },
  onOfflineReady() {
    console.log('SchemaCraft is ready to work offline');
  },
});

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);

app.mount('#app');
