import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, QrCode, Smartphone } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { cleanErrorMessage } from '../../utils/errors';

interface QrAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
}

const POLL_INTERVAL_MS = 2000;

export const QrAuthModal: React.FC<QrAuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  title = 'Вход для камер',
  description = 'Отсканируйте QR-код приложением Яндекс или Яндекс.Ключ — это нужно один раз для доступа к видеопотоку.',
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setIsPolling(false);
  }, []);

  const handleClose = useCallback(() => {
    stopPolling();
    window.api?.cancelQrAuth();
    onClose();
  }, [onClose, stopPolling]);

  const pollOnce = useCallback(async () => {
    try {
      const result = await window.api.pollQrAuth();
      if (result.status === 'ok') {
        stopPolling();
        onSuccess();
        return;
      }
      if (result.status === 'error') {
        stopPolling();
        setError(result.message);
      }
    } catch (err) {
      stopPolling();
      setError(cleanErrorMessage(err));
    }
  }, [onSuccess, stopPolling]);

  const startAuth = useCallback(async () => {
    stopPolling();
    setIsStarting(true);
    setError(null);
    setQrDataUrl(null);
    setQrUrl(null);

    try {
      await window.api.cancelQrAuth();
      const { qrDataUrl: dataUrl, qrUrl: url } = await window.api.startQrAuth();
      setQrDataUrl(dataUrl);
      setQrUrl(url);
      setIsPolling(true);
      pollTimerRef.current = setInterval(() => {
        pollOnce();
      }, POLL_INTERVAL_MS);
      pollOnce();
    } catch (err) {
      setError(cleanErrorMessage(err));
    } finally {
      setIsStarting(false);
    }
  }, [pollOnce, stopPolling]);

  useEffect(() => {
    if (!isOpen) {
      stopPolling();
      return;
    }

    startAuth();

    return () => {
      stopPolling();
      window.api?.cancelQrAuth();
    };
  }, [isOpen, startAuth, stopPolling]);

  if (!isOpen) {
    return null;
  }

  return (
    <Sheet title={title} icon={<QrCode />} onClose={handleClose} width={440}>
      <p className="sheet-text sheet-text-center">{description}</p>

      <div className="qr-box">
        {isStarting && (
          <div className="qr-placeholder">
            <Loader2 className="animate-spin" />
          </div>
        )}

        {!isStarting && qrDataUrl && (
          <img src={qrDataUrl} alt="QR-код для входа в Яндекс" className="qr-image" />
        )}

        {isPolling && !error && (
          <div className="sheet-text qr-status">
            <Smartphone />
            <span>Ожидание подтверждения входа...</span>
          </div>
        )}
      </div>

      {error && (
        <div className="sheet-error-box">
          <p className="sheet-error">{error}</p>
          <button type="button" onClick={startAuth} className="btn btn-sm">
            Попробовать снова
          </button>
        </div>
      )}

      {qrUrl && (
        <p className="sheet-footnote">Если QR не сканируется, откройте ссылку на телефоне: {qrUrl}</p>
      )}
    </Sheet>
  );
};
