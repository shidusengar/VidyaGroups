/**
 * SSG-safe Firebase loader.
 * Never imports firebase/* at module top level so vite-react-ssg builds cleanly in Node.js
 * and non-library pages avoid loading the Firebase SDK.
 */

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCKgLujnUNf2INQXrYEgLXNGu8AbI9ck6Y',
  authDomain: 'vidya-library01.firebaseapp.com',
  projectId: 'vidya-library01',
  storageBucket: 'vidya-library01.firebasestorage.app',
  messagingSenderId: '372562901838',
  appId: '1:372562901838:web:699d45999676389accfc1f',
};

let cachedServicesPromise = null;

export function getResolvedFirebaseConfig() {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || DEFAULT_FIREBASE_CONFIG.apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || DEFAULT_FIREBASE_CONFIG.authDomain,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_CONFIG.projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || DEFAULT_FIREBASE_CONFIG.storageBucket,
    messagingSenderId:
      import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || DEFAULT_FIREBASE_CONFIG.messagingSenderId,
    appId: import.meta.env.VITE_FIREBASE_APP_ID || DEFAULT_FIREBASE_CONFIG.appId,
  };
}

export function isFirebaseConfigured() {
  const cfg = getResolvedFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId);
}

export async function getFirebaseServices() {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) {
    return null;
  }

  if (!cachedServicesPromise) {
    cachedServicesPromise = (async () => {
      const [appMod, firestoreMod, authMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/firestore'),
        import('firebase/auth'),
      ]);

      const firebaseConfig = getResolvedFirebaseConfig();

      const app = appMod.getApps().length
        ? appMod.getApp()
        : appMod.initializeApp(firebaseConfig);

      const db = firestoreMod.getFirestore(app);
      const auth = authMod.getAuth(app);

      return {
        app,
        db,
        auth,
        firestoreModule: firestoreMod,
        authModule: authMod,
      };
    })().catch((err) => {
      cachedServicesPromise = null;
      throw err;
    });
  }

  return cachedServicesPromise;
}
