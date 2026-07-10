import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "./authContextObject";

import {
  changePassword as changePasswordRequest,
  deleteMyData as deleteMyDataRequest,
  forgotPassword as forgotPasswordRequest,
  getCurrentUser,
  login as loginRequest,
  register as registerRequest,
  resetPassword as resetPasswordRequest,
  updateWorkspace as updateWorkspaceRequest,
} from "../services/authService";

const TOKEN_KEY = "prospector-auth-token";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    return localStorage.getItem(TOKEN_KEY);
  });

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(token));

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      if (!token) {
        setAuthLoading(false);
        setUser(null);
        return;
      }

      try {
        setAuthLoading(true);

        const currentUser = await getCurrentUser(token);

        if (!cancelled) {
          setUser(currentUser);
        }
      } catch (error) {
        console.error("Unable to restore auth session:", error.message);

        localStorage.removeItem(TOKEN_KEY);

        if (!cancelled) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const register = useCallback(async (credentials) => {
    const data = await registerRequest(credentials);

    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);

    return data.user;
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await loginRequest(credentials);

    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);

    return data.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
  const activeToken = token || localStorage.getItem(TOKEN_KEY);

  if (!activeToken) {
    throw new Error("You must be logged in to refresh your account.");
  }

  const currentUser = await getCurrentUser(activeToken);

  setUser(currentUser);

  return currentUser;
}, [token]);

const changePassword = useCallback(
  async (currentPassword, newPassword) => {
    const activeToken = token || localStorage.getItem(TOKEN_KEY);

    if (!activeToken) {
      throw new Error("You must be logged in to change your password");
    }

    return changePasswordRequest(activeToken, currentPassword, newPassword);
  },
  [token],
);

 const updateWorkspace = useCallback(
  async (workspaceName) => {
    if (!token) {
      throw new Error("You must be logged in to update your workspace");
    }

    await updateWorkspaceRequest(token, {
      name: workspaceName,
    });

    const currentUser = await getCurrentUser(token);

    setUser(currentUser);

    return currentUser;
  },
  [token],
);

  const forgotPassword = useCallback(async (email) => {
    return forgotPasswordRequest(email);
  }, []);

  const resetPassword = useCallback(async (resetToken, newPassword) => {
    return resetPasswordRequest(resetToken, newPassword);
  }, []);

  const deleteMyData = useCallback(async () => {
    if (!token) {
      throw new Error("You must be logged in to delete your account data");
    }

    const result = await deleteMyDataRequest(token);

    logout();

    return result;
  }, [token, logout]);

  const value = useMemo(
  () => ({
    token,
    user,
    authLoading,
    isAuthenticated: Boolean(user && token),

    register,
    login,
    logout,
    refreshUser,

    updateWorkspace,

    changePassword,
    forgotPassword,
    resetPassword,
    deleteMyData,
  }),
  [
    token,
    user,
    authLoading,
    register,
    login,
    logout,
    refreshUser,
    updateWorkspace,
    changePassword,
    forgotPassword,
    resetPassword,
    deleteMyData,
  ],
);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
