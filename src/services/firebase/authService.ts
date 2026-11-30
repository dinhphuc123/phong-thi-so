import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from './config';

export interface TeacherProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

export function subscribeTeacherAuth(
  cb: (user: TeacherProfile | null) => void
): () => void {
  if (!isFirebaseConfigured || !auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (u: User | null) => {
    if (!u) {
      cb(null);
    } else {
      cb({
        uid: u.uid,
        displayName: u.displayName || 'Giáo viên',
        email: u.email || '',
        photoURL: u.photoURL || undefined,
      });
    }
  });
}

export async function loginTeacherGoogle(): Promise<TeacherProfile | null> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error(
      'Chưa cấu hình Firebase (.env). Vui lòng điền khóa Firebase để bật đăng nhập Google.'
    );
  }
  const provider = new GoogleAuthProvider();
  const res = await signInWithPopup(auth, provider);
  const u = res.user;
  return {
    uid: u.uid,
    displayName: u.displayName || 'Giáo viên',
    email: u.email || '',
    photoURL: u.photoURL || undefined,
  };
}

export async function logoutTeacher(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
  }
}
