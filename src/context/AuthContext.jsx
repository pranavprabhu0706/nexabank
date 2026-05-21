// src/context/AuthContext.jsx
import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { privateAuth } from '../services/firebase.js';
import { getStaffProfile } from '../services/staffService.js';
import { getAccount, getRegistrationRequest } from '../services/accountService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [staffData, setStaffData] = useState(null);
  const [accountData, setAccountData] = useState(null);
  const [registrationData, setRegistrationData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userType, setUserType] = useState(null); // 'staff' | 'customer' | null

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(privateAuth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        // Determine if staff or customer
        try {
          const staff = await getStaffProfile(firebaseUser.uid);
          if (staff) {
            setStaffData(staff);
            setUserType('staff');
            setAccountData(null);
            setRegistrationData(null);
          } else {
            setStaffData(null);
            setUserType('customer');
            // Load customer data
            const [account, regReq] = await Promise.all([
              getAccount(firebaseUser.uid),
              getRegistrationRequest(firebaseUser.uid),
            ]);
            setAccountData(account);
            setRegistrationData(regReq);
          }
        } catch (err) {
          console.error('Auth resolution error:', err);
          setStaffData(null);
          setUserType('customer');
        }
      } else {
        setUser(null);
        setStaffData(null);
        setAccountData(null);
        setRegistrationData(null);
        setUserType(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const refreshAccountData = async () => {
    if (user && userType === 'customer') {
      const [account, regReq] = await Promise.all([
        getAccount(user.uid),
        getRegistrationRequest(user.uid),
      ]);
      setAccountData(account);
      setRegistrationData(regReq);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      staffData,
      accountData,
      registrationData,
      loading,
      userType,
      isStaff: userType === 'staff',
      isCustomer: userType === 'customer',
      isAdmin: staffData?.role === 'admin',
      isManager: staffData?.role === 'manager' || staffData?.role === 'admin',
      isTeller: staffData?.role === 'teller' || staffData?.role === 'manager' || staffData?.role === 'admin',
      refreshAccountData,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
