import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erreur capturée :', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#dde2dd] rounded-2xl p-6 text-center bg-[#f5f7f5]">
            <img
              src="/logo-kouri-sm.png"
              alt="Logo ONG Kouri"
              className="w-20 h-20 object-contain mx-auto mb-4 rounded-xl bg-white p-1"
            />
            <h1 className="font-display text-xl font-bold text-[#141414]">
              Oups, une erreur est survenue
            </h1>
            <p className="mt-2 text-sm text-[#4b524c] leading-relaxed">
              L’application a rencontré un problème temporaire. Vos données
              enregistrées localement restent intactes.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full min-h-[48px] rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white font-semibold text-sm transition cursor-pointer"
            >
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
