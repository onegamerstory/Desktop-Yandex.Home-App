import React from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface NotificationToastProps {
    notification: { message: string; type: 'error' | 'success' } | null;
    onClose: () => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = React.memo(({ notification, onClose }) => {
    if (!notification) return null;
    const isError = notification.type === 'error';
    return (
        <div className={`toast ${isError ? 'is-error' : 'is-success'}`} role={isError ? 'alert' : 'status'}>
            <span className="toast-icon">{isError ? <AlertCircle /> : <CheckCircle2 />}</span>
            <span className="toast-message">{notification.message}</span>
            <button type="button" onClick={onClose} className="toast-close" aria-label="Закрыть уведомление">
                <X />
            </button>
        </div>
    );
});
