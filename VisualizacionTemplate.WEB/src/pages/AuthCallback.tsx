import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { userManager } from '../auth/oidc';

export const AuthCallback = () => {
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    userManager
      .signinRedirectCallback()
      .then((data) => {
        if (!mounted) return;
        localStorage.removeItem('loggedOut');
        const state = data?.state as { returnUrl?: string } | undefined;
        const target = state?.returnUrl || '/';
        navigate(target, { replace: true });
      })
      .catch((e) => {
        console.error('OIDC callback error', e);
        navigate('/', { replace: true });
      });
    return () => {
      mounted = false;
    };
  }, [navigate]);

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-gray">Completando autenticación...</div>
    </div>
  );
};
