import { createContext, useContext, useEffect, useMemo, useState } from "react";
import api from "../api/axios.js";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const storedUser = localStorage.getItem("mindmerge_user");
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      localStorage.removeItem("mindmerge_user");
      return null;
    }
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      localStorage.setItem("mindmerge_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("mindmerge_user");
    }
  }, [user]);

  const login = async (payload) => {
    const { data } = await api.post("/auth/login", payload);
    localStorage.setItem("mindmerge_token", data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    if (data.token && !data.pendingApproval && data.user?.status === "approved") {
      localStorage.setItem("mindmerge_token", data.token);
      setUser(data.user);
    } else {
      localStorage.removeItem("mindmerge_token");
      localStorage.removeItem("mindmerge_user");
      setUser(null);
    }
    return data.user;
  };

  const logout = async () => {
    setLoading(true);
    try {
      await api.post("/auth/logout");
    } catch {
      // Client-side logout should continue even if the token is already invalid.
    } finally {
      localStorage.removeItem("mindmerge_token");
      localStorage.removeItem("mindmerge_user");
      setUser(null);
      setLoading(false);
    }
  };

  const updateProfile = async (payload) => {
    const { data } = await api.put("/auth/update-profile", payload);
    setUser(data.user);
    return data.user;
  };

  const uploadProfilePhoto = async (payload) => {
    const { data } = await api.put("/auth/profile-photo", payload, { headers: { "Content-Type": "multipart/form-data" } });
    setUser(data.user);
    return data.user;
  };

  const changePassword = async (payload) => {
    const { data } = await api.put("/auth/change-password", payload);
    return data;
  };

  const value = useMemo(
    () => ({ user, loading, login, register, logout, updateProfile, uploadProfilePhoto, changePassword, isAuthenticated: Boolean(user) }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
};

