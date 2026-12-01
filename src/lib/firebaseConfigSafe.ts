import { firebaseConfig as baseFirebaseConfig } from './firebase';

export interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
}

/**
 * Safe Firebase Config object that provides guaranteed fallback configuration
 * without relying on external JSON files that could break the Vite build.
 */
export const safeFirebaseConfig: FirebaseAppletConfig = {
  projectId: baseFirebaseConfig.projectId || 'hadirku-app-5721c',
  appId: baseFirebaseConfig.appId || '1:587915782641:web:e18ce72f5aa478ea2a3c50',
  apiKey: baseFirebaseConfig.apiKey || 'AIzaSyBEtq_XM6_eKYIekWMGhh4oXdtyu81UaUg',
  authDomain: baseFirebaseConfig.authDomain || 'hadirku-app-5721c.firebaseapp.com',
  firestoreDatabaseId: '(default)',
  storageBucket: baseFirebaseConfig.storageBucket || 'hadirku-app-5721c.firebasestorage.app',
  messagingSenderId: baseFirebaseConfig.messagingSenderId || '587915782641',
  measurementId: baseFirebaseConfig.measurementId || 'G-YDL7P4R1E3',
};

export default safeFirebaseConfig;
