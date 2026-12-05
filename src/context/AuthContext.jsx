import { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  sendEmailVerification,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc, getDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";

const AuthContext = createContext(null);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [role,    setRole]    = useState(null);   
  const [roleError, setRoleError] = useState("");
  const [loading, setLoading] = useState(true);

  
  useEffect(() => {
    if (!auth) {
      // Firebase not configured (missing env vars) — skip auth watcher to avoid runtime errors.
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        setRoleError("");
        try {
          const userRef = doc(db, "users", firebaseUser.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            setRole(snap.data().role || "user");
          } else {
            const [name = "", ...surname] = (firebaseUser.displayName || "").split(" ");
            await setDoc(userRef, {
              name,
              surname: surname.join(" "),
              email: firebaseUser.email || "",
              role: "user",
              provider: firebaseUser.providerData[0]?.providerId === "google.com" ? "google" : "email",
              createdAt: serverTimestamp(),
            });
            setRole("user");
            setRoleError(`Se creó un perfil nuevo para esta sesión (UID: ${firebaseUser.uid}). Si esperabas Admin, comprueba que el documento admin tenga este mismo ID.`);
          }
        } catch (error) {
          setRole("user");
          setRoleError(`No se pudo leer el perfil de Firestore (${error?.code || error?.message || "error desconocido"}). UID de esta sesión: ${firebaseUser.uid}.`);
        }
      } else {
        setUser(null);
        setRole(null);
        setRoleError("");
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const login = (email, password) =>
    (!auth ? Promise.reject(new Error('Firebase no configurado')) : signInWithEmailAndPassword(auth, email, password));

  const logout = () => { signOut(auth); setRole(null); };

  const register = async ({ email, password, profile }) => {
    if (!auth) throw new Error('Firebase no configurado');
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, "users", credential.user.uid), {
      name: profile.name.trim(),
      surname: "",
      email: email.trim().toLowerCase(),
      role: "user",
      provider: "email",
      createdAt: serverTimestamp(),
    });
    await sendEmailVerification(credential.user);
    setRole("user");
    return credential;
  };

  const loginWithGoogle = async () => {
    if (!auth) throw new Error('Firebase no configurado');
    // onAuthStateChanged is the single place that loads or creates the Firestore profile.
    // Writing it here as well can race the auth observer: the second setDoc becomes an
    // update, which is denied by rules that only allow users to create their own profile.
    return signInWithPopup(auth, googleProvider);
  };

  const isAdmin = role === "admin";

  return (
    <AuthContext.Provider value={{ user, role, isAdmin, roleError, loading, login, logout, register, loginWithGoogle }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
