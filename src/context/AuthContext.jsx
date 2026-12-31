import { clearSelection } from "../lib/dashboardSession";
import { useCallback, useEffect, useMemo, useState } from "react";
import { analytics as heyCatch } from "@heycatch/sdk";

import { AuthContext } from "./authContextObject";
import { analyticsAllowed, analyticsEnvironmentAllowed, setAnalyticsAccount, CONSENT_KEY } from "../lib/analytics";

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
  const [authError, setAuthError] = useState("");

  const heyCatchUserId = user?.id ?? user?._id;

  useEffect(() => {
    if (!token || typeof heyCatchUserId !== "string" || !heyCatchUserId) {
      return;
    }

    function syncHeyCatchIdentity() {
      if (analyticsAllowed()) {
        heyCatch.setIdentity(heyCatchUserId);
      }
    }

    function handleConsentStorageChange(event) {
      if (event.key === CONSENT_KEY || event.key === null) {
        syncHeyCatchIdentity();
      }
    }

    syncHeyCatchIdentity();
    window.addEventListener("prospector-consent-changed", syncHeyCatchIdentity);
    window.addEventListener("storage", handleConsentStorageChange);

    return () => {
      window.removeEventListener(
        "prospector-consent-changed",
        syncHeyCatchIdentity,
      );
      window.removeEventListener("storage", handleConsentStorageChange);
    };
  }, [token, heyCatchUserId]);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      if (!token) {
        if (!cancelled) {
          setAnalyticsAccount(null, null);
          setUser(null);
          setAuthError("");
          setAuthLoading(false);
        }

        return;
      }

      try {
        setAuthLoading(true);
        setAuthError("");

        const currentUser = await getCurrentUser(token);

        if (!cancelled) {
          setAnalyticsAccount(token, currentUser);
          setUser(currentUser);
        }
      } catch (error) {
        console.error("Unable to restore auth session:", {
          message: error.message,
          status: error.status,
        });

        if (!cancelled) {
          if (error.status === 401 || error.status === 403) {
            clearSelection();
            localStorage.removeItem(TOKEN_KEY);
            setAnalyticsAccount(null, null);
            setToken(null);
            setUser(null);
            setAuthError("");
            if (analyticsEnvironmentAllowed()) heyCatch.resetIdentity();
          } else {
            setAnalyticsAccount(token, null);
            setUser(null);
            setAuthError(
              "The Prospector server could not restore your session. Please try again.",
            );
          }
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
    setAnalyticsAccount(data.token, data.user);
    setToken(data.token);
    setUser(data.user);
    setAuthError("");

    return data.user;
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await loginRequest(credentials);

    localStorage.setItem(TOKEN_KEY, data.token);
    setAnalyticsAccount(data.token, data.user);
    setToken(data.token);
    setUser(data.user);
    setAuthError("");

    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearSelection();
    localStorage.removeItem(TOKEN_KEY);
    setAnalyticsAccount(null, null);
    setToken(null);
    setUser(null);
    setAuthError("");
    if (analyticsEnvironmentAllowed()) heyCatch.resetIdentity();
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = token || localStorage.getItem(TOKEN_KEY);

    if (!activeToken) {
      throw new Error("You must be logged in to refresh your account.");
    }

    const currentUser = await getCurrentUser(activeToken);

    setAnalyticsAccount(activeToken, currentUser);
    setUser(currentUser);
    setAuthError("");

    return currentUser;
  }, [token]);

  const changePassword = useCallback(
    async (currentPassword, newPassword) => {
      const activeToken = token || localStorage.getItem(TOKEN_KEY);

      if (!activeToken) {
        throw new Error("You must be logged in to change your password");
      }

      return changePasswordRequest(
        activeToken,
        currentPassword,
        newPassword,
      );
    },
    [token],
  );

  const updateWorkspace = useCallback(
    async (workspaceUpdates) => {
      const activeToken = token || localStorage.getItem(TOKEN_KEY);

      if (!activeToken) {
        throw new Error("You must be logged in to update your workspace");
      }

      await updateWorkspaceRequest(activeToken, workspaceUpdates);

      const currentUser = await getCurrentUser(activeToken);

      setAnalyticsAccount(activeToken, currentUser);
      setUser(currentUser);
      setAuthError("");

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
    const activeToken = token || localStorage.getItem(TOKEN_KEY);

    if (!activeToken) {
      throw new Error("You must be logged in to delete your account data");
    }

    const result = await deleteMyDataRequest(activeToken);

    logout();

    return result;
  }, [token, logout]);

  const value = useMemo(
    () => ({
      token,
      user,
      authLoading,
      authError,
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
      authError,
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

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}