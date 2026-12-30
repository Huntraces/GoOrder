import React, { createContext, useContext, useState, useEffect } from 'react';
import { chefApi } from '../lib/chefApi';

const ChefContext = createContext();

export function ChefProvider({ children }) {
  const [owner, setOwner] = useState(null);
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [showMfaSetupModal, setShowMfaSetupModal] = useState(false);

  const checkSession = async () => {
    setIsLoading(true);
    const token = localStorage.getItem('chef_session_token');
    if (!token) {
      setOwner(null);
      setSession(null);
      setIsLoading(false);
      return;
    }
    try {
      const data = await chefApi.getSession();
      if (data?.success) {
        setOwner(data.owner);
        setSession(data.session);
      } else {
        setOwner(null);
        setSession(null);
      }
    } catch {
      setOwner(null);
      setSession(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkSession();
  }, []);

  const loginStep1 = async (email, password) => {
    return await chefApi.login(email, password);
  };

  const loginStep2 = async (email, code, backupCode, emailOtp) => {
    const data = await chefApi.verifyMfa(email, code, backupCode, emailOtp);
    if (data?.success) {
      setOwner(data.owner);
      await checkSession();
    }
    return data;
  };

  const logout = async () => {
    await chefApi.logout();
    setOwner(null);
    setSession(null);
  };

  return (
    <ChefContext.Provider value={{
      owner,
      session,
      isLoading,
      activeTab,
      setActiveTab,
      showMfaSetupModal,
      setShowMfaSetupModal,
      loginStep1,
      loginStep2,
      logout,
      refreshSession: checkSession,
    }}>
      {children}
    </ChefContext.Provider>
  );
}

export function useChef() {
  const context = useContext(ChefContext);
  if (!context) throw new Error('useChef must be used within ChefProvider');
  return context;
}
