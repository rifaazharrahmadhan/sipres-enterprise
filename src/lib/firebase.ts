export {
  app,
  db,
  auth,
  storage,
  googleProvider,
  analytics,
  firebaseConfig,
  isFirebaseConfigured,
  testFirestoreConnection,
  loginWithGoogle,
  logoutUser,
  OperationType,
  handleFirestoreError,
  onAuthStateChanged,
} from '../firebase';
export type { FirestoreErrorInfo, FirebaseUser } from '../firebase';
