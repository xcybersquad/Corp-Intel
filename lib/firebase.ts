import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut 
} from 'firebase/auth';
import { 
  initializeFirestore,
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  query, 
  where, 
  getDocs, 
  serverTimestamp, 
  deleteDoc,
  updateDoc,
  increment,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfigImport from '../firebase-applet-config.json';

// Use environment variables if present (Vercel/Production), otherwise fallback to the local config file (AI Studio)
const firebaseConfig = {
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || firebaseConfigImport.projectId,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || firebaseConfigImport.appId,
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || firebaseConfigImport.apiKey,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || firebaseConfigImport.authDomain,
  firestoreDatabaseId: process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_DATABASE_ID || firebaseConfigImport.firestoreDatabaseId,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || firebaseConfigImport.storageBucket,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigImport.messagingSenderId,
};

// Force (default) database to ensure compatibility with standard rule deployments.
const dbId = undefined;

if (typeof window !== 'undefined') {
  console.log(`[FIREBASE] BOOTUP - Project: ${firebaseConfig.projectId}, Database ID: (FORCED DEFAULT)`);
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Use initializeFirestore with forced long polling for maximum reliability in iframe environments.
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
}, dbId || undefined);

const googleProvider = new GoogleAuthProvider();

// CRITICAL: Validate Connection to Firestore on boot
async function testConnection() {
  console.log(`[FIREBASE] Probing Stream: ${dbId}`);
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log("[FIREBASE] Stream established. Authentication nodes operational.");
  } catch (error: any) {
    if (error.code === 'unavailable') {
      console.warn("[FIREBASE] Stream unstable (UNAVAILABLE). Retrying in deep-polling mode...");
    } else if (error.code === 'permission-denied') {
      console.error("[FIREBASE] CRITICAL: Access denied on probe. Node misalignment suspected.", error);
    } else {
      console.error("[FIREBASE] Stream probe failed (CODE:", error.code, "):", error.message);
    }
  }
}
if (typeof window !== 'undefined') {
  testConnection();
}

export interface UserProfile {
  username: string; // This is the Company Name
  pin: string;
  role: 'admin' | 'user';
  scansRemaining: number;
  totalScans: number;
}

// Custom Auth Helpers
export async function getProfileByUsername(username: string): Promise<{ id: string; profile: UserProfile } | null> {
  try {
    const q = query(collection(db, 'users'), where('username', '==', username));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const docSnap = snapshot.docs[0];
    return { id: docSnap.id, profile: docSnap.data() as UserProfile };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
    return null;
  }
}

export async function requestOTP(companyName: string, phone: string) {
  try {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const verificationId = `v-${Date.now()}`;
    
    await setDoc(doc(db, 'verifications', verificationId), {
      companyName,
      otp,
      phone,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    });

    // MOCK SMS SEND
    console.log(`[SYSTEM] OTP ${otp} sent to Director of ${companyName} (${phone})`);
    return { verificationId, otp }; // Returning OTP for demo purposes, in real app it stays on server
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'verifications');
    return null;
  }
}

export async function verifyOTP(verificationId: string, userOtp: string) {
  const docRef = doc(db, 'verifications', verificationId);
  try {
    const snap = await getDoc(docRef);
    
    if (!snap.exists()) throw new Error("Verification record not found");
    const data = snap.data();
    
    if (data.otp === userOtp) {
      await deleteDoc(docRef);
      return data.companyName;
    }
    throw new Error("Invalid OTP");
  } catch (error) {
    if (error instanceof Error && error.message === "Invalid OTP") throw error;
    handleFirestoreError(error, OperationType.WRITE, `verifications/${verificationId}`);
    return null;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  let message = error instanceof Error ? error.message : String(error);
  
  if (message.includes('auth/admin-restricted-operation')) {
    message = "Anonymous Authentication is not enabled in the Firebase Console. Please go to Authentication > Sign-in method and enable 'Anonymous' to allow PIN-based registration.";
  }

  const errInfo: FirestoreErrorInfo = {
    error: message,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function completeSignup(uid: string, username: string, pin: string, role: 'admin' | 'user') {
  try {
    const profile: UserProfile = {
      username,
      pin,
      role: role,
      scansRemaining: role === 'admin' ? 999999 : 0,
      totalScans: 0,
    };

    await setDoc(doc(db, 'users', uid), profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'users');
    return undefined;
  }
}

export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    
    // Give Firestore a tick to recognize the new auth state before the first read
    await new Promise(resolve => setTimeout(resolve, 800));
    
    console.log(`[AUTH] Google login successful. UID: ${user.uid}. Checking profile...`);
    
    // Check if profile exists
    const docRef = doc(db, 'users', user.uid);
    let snap;
    try {
      // Use standard getDoc which is more resilient than getDocFromServer in some environments
      snap = await getDoc(docRef);
    } catch (e) {
      console.warn(`[AUTH] Profile check failed. Attempting server fallback...`, e);
      snap = await getDocFromServer(docRef);
    }
    
    if (snap.exists()) {
      console.log(`[AUTH] Profile found for user ${user.uid}`);
      return { user, profile: snap.data() as UserProfile, isNewUser: false };
    }
    
    console.log(`[AUTH] No profile found for user ${user.uid}. New user flow initiated.`);
    return { user, isNewUser: true };
  } catch (error) {
    if ((error as any).code === 'auth/popup-blocked') {
      throw new Error("Popup blocked. Please allow popups for registration.");
    }
    // Pass to standard error handler for detailed JSON report
    handleFirestoreError(error, OperationType.GET, `users/PROFILE_CHECK`);
    throw error;
  }
}

export async function loginWithPin(username: string, pin: string) {
  const data = await getProfileByUsername(username);
  if (!data) throw new Error("Company profile not found");
  
  if (data.profile.pin === pin) {
    // If PIN matches, we use the existing UID to "log in" via anonymous
    await signInAnonymously(auth);
    return { uid: data.id, profile: data.profile };
  }
  throw new Error("Invalid PIN");
}

export async function logout() {
  await signOut(auth);
}
