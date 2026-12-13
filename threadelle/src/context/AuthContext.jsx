import { createContext, useContext, useState } from 'react';
import * as api from '../services/api';

const AuthContext = createContext(null);

// Where each kind of user goes after signing in
// eslint-disable-next-line react-refresh/only-export-components
export const HOME_PATHS = { customer: '/customer', staff: '/staff', admin: '/admin' };

// Read the signed-in user that was saved in this browser tab
function readSavedUser() {
  try {
    const text = sessionStorage.getItem('user');
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSavedUser);

  async function login(email, password) {
    const { token, user: found } = await api.login(email, password);
    const signedIn = { ...found };

    if (!signedIn.name) {
      const fullName = [signedIn.first_name, signedIn.last_name].filter(Boolean).join(' ').trim();
      signedIn.name = fullName || signedIn.email || 'User';
    }
    if (!HOME_PATHS[signedIn.role]) throw new Error('Invalid user role.');

    sessionStorage.setItem('token', token);
    sessionStorage.setItem('user', JSON.stringify(signedIn));
    setUser(signedIn);
    return signedIn;
  }

  // after editing "My account": keep the new name, email and phone (same tab, same token)
  function updateUser(fields) {
    const next = { ...user, ...fields };
    sessionStorage.setItem('user', JSON.stringify(next));
    setUser(next);
  }

  function logout() {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, login, logout, updateUser }}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
