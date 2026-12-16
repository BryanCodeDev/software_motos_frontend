import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from './useToast';

export const GoogleLoginButton = ({ onSuccess }) => {
  const { googleLogin } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const clientIdRef = useRef(import.meta.env.VITE_GOOGLE_CLIENT_ID || '');

  useEffect(() => {
    if (!window.google) return;

    window.google.accounts.id.initialize({
      client_id: clientIdRef.current,
      callback: async (response) => {
        if (!response.credential) return;
        setLoading(true);
        try {
          const data = await googleLogin(response.credential);
          toast.success('Sesión iniciada con Google');
          if (onSuccess) onSuccess(data);
        } catch (error) {
          toast.error(error?.response?.data?.error || 'No se pudo iniciar sesión con Google');
        } finally {
          setLoading(false);
        }
      },
    });

    window.google.accounts.id.renderButton(
      document.getElementById('google-button'),
      {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        logo_alignment: 'center',
      }
    );
  }, [googleLogin, toast, onSuccess]);

  return (
    <div id="google-button" />
  );
};
