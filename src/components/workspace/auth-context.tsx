"use client";

import React, { createContext, useContext } from "react";
import type { PublicSessionInfo, PublicUser, SessionTransport } from "@/lib/auth";

export interface AuthContextValue {
  user: PublicUser;
  session: PublicSessionInfo;
  transport: SessionTransport;
  setUser: (user: PublicUser) => void;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  value,
  children,
}: {
  value: AuthContextValue;
  children: React.ReactNode;
}) {
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside WorkspaceShell");
  }
  return ctx;
}
