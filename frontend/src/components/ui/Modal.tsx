import React from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-md',
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />

      {/* Content */}
      <div className={`relative bg-brand-card border border-brand-border rounded-xl shadow-2xl w-full ${maxWidth} max-h-[90vh] overflow-y-auto z-10 transition-transform transform scale-100`}>
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-brand-border">
          <h3 className="text-lg font-bold text-brand-text">{title}</h3>
          <button 
            onClick={onClose}
            className="text-brand-muted hover:text-brand-text transition-colors p-1 rounded-lg hover:bg-brand-border"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {children}
        </div>
      </div>
    </div>
  );
};
