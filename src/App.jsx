import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from './supabaseClient';
import Header from './components/Header';
import Footer from './components/Footer';
import LandingPage from './components/LandingPage';
const InvoiceGenerator = lazy(() => import('./components/InvoiceGenerator'));
import Contact from './components/Contact';
const DashboardLayout = lazy(() => import('./components/DashboardLayout'));
import Login from './components/Login';
import SignUp from './components/SignUp';
import ForgotPassword from './components/ForgotPassword';
const SharedInvoiceView = lazy(() => import('./components/SharedInvoiceView'));
const UserGuide = lazy(() => import('./components/UserGuide'));
import PricingPage from './components/PricingPage';

import ResetPassword from './components/ResetPassword';
import PublicPage from './components/PublicPage';
import { selectedPlan, signupDestination } from './planSelection';

// Protected route wrapper - defined OUTSIDE App to keep stable React identity
function ProtectedRoute({ user, authLoading, children }) {
  const choice = selectedPlan(useLocation().search);
  if (authLoading) return null;
  if (!user) return <Navigate to={'/login' + (choice?.query || '')} replace />;
  return children;
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const choice = selectedPlan(location.search);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('dayonetools_darkmode');
    return saved !== null ? JSON.parse(saved) : true;
  });

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const userIdRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('dayonetools_darkmode', JSON.stringify(darkMode));
  }, [darkMode]);

  // Listen for auth state changes — only update state on actual sign-in/sign-out
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const newUser = session?.user ?? null;
      userIdRef.current = newUser?.id || null;
      setUser(newUser);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Only react to real auth changes, not token refreshes
      if (event === 'PASSWORD_RECOVERY') {
        if (session?.user) sessionStorage.setItem('dayone_recovery_user', session.user.id);
        setUser(session?.user ?? null);
        userIdRef.current = session?.user?.id || null;
        setAuthLoading(false);
        navigate('/reset-password', { replace: true });
        return;
      }
      if (event === 'SIGNED_OUT') sessionStorage.removeItem('dayone_recovery_user');
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        const newUser = session?.user ?? null;
        const newId = newUser?.id || null;
        if (newId !== userIdRef.current) {
          userIdRef.current = newId;
          setUser(newUser);
        }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Previously issued Stripe sessions return to a hash route.
  if (location.pathname === '/' && /^#\/dashboard\/(subscription|pricing)(\?|$)/.test(location.hash)) {
    return <Navigate to={location.hash.slice(1)} replace />;
  }
  return (
    <Suspense fallback={<p role="status" style={{ padding: 24 }}>Loading…</p>}>
    <Routes>
      {/* Public share route - completely standalone, no header/footer/auth */}
      <Route path="/share/invoice/:token" element={<SharedInvoiceView />} />
      <Route path="*" element={
        <div style={{ 
          minHeight: '100vh', 
          display: 'flex', 
          flexDirection: 'column',
          background: darkMode ? '#1a1a2e' : '#f1f5f9' 
        }}>
          <Header darkMode={darkMode} user={user} supabase={supabase} />
          <div style={{ flex: 1 }}>
            <Routes>
              <Route path="/" element={<LandingPage darkMode={darkMode} />} />
              <Route path="/invoicegenerator" element={<InvoiceGenerator darkMode={darkMode} />} />
              <Route path="/contact" element={<Contact darkMode={darkMode} />} />
              <Route path="/docs" element={<UserGuide darkMode={darkMode} />} />
              <Route path="/industries/*" element={<Navigate to="/" replace />} />
              <Route path="/login" element={
                user ? <Navigate to={signupDestination(choice)} replace /> : <Login choice={choice} darkMode={darkMode} />
              } />
              <Route path="/invoicing/free-trial" element={<Navigate to="/signup" replace />} />
              <Route path="/signup" element={
                user ? <Navigate to={signupDestination(choice)} replace /> : <SignUp choice={choice} darkMode={darkMode} />
              } />
              <Route path="/pricing" element={
                user ? <Navigate to="/dashboard/pricing" replace /> : <PricingPage darkMode={darkMode} onSelectPlan={(plan, billing) => navigate(`/signup?plan=${plan}&billing=${billing}`)} />
              } />
              <Route path="/privacy" element={<PublicPage page="privacy" darkMode={darkMode} />} />
              <Route path="/terms" element={<PublicPage page="terms" darkMode={darkMode} />} />
              <Route path="/reset-password" element={<ResetPassword user={user} loading={authLoading} darkMode={darkMode} />} />
              <Route path="*" element={<PublicPage darkMode={darkMode} />} />
              <Route path="/forgot-password" element={<ForgotPassword darkMode={darkMode} />} />
              <Route path="/dashboard/*" element={
                <ProtectedRoute user={user} authLoading={authLoading}>
                  <DashboardLayout darkMode={darkMode} user={user} />
                </ProtectedRoute>
              } />
            </Routes>
          </div>
          <Footer darkMode={darkMode} setDarkMode={setDarkMode} />
        </div>
      } />
    </Routes>
    </Suspense>
  );
}
