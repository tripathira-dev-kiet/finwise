import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

const isConfigured =
  firebaseConfig.apiKey &&
  !firebaseConfig.apiKey.startsWith('your_') &&
  firebaseConfig.projectId &&
  !firebaseConfig.projectId.startsWith('your_');

let app;
let auth;
let googleProvider;

if (isConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
  } catch (error) {
    console.error("Firebase initialization failed. Check your .env setup.", error);
  }
}

if (!auth) {
  if (!isConfigured) {
    console.warn("Firebase is not configured. Add your Firebase Web App credentials in finwiseai/.env");
  }
  auth = {
    onAuthStateChanged: (cb) => {
      cb(null);
      return () => {};
    },
    signInWithPopup: () =>
      Promise.reject(new Error("Firebase is not configured. Please add your Firebase config to finwiseai/.env.")),
    signOut: () => Promise.resolve(),
  };
  googleProvider = null;
}

export { auth, googleProvider };
export default app;
