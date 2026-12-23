import { Component, ErrorInfo, ReactNode } from 'react';
import i18next from 'i18next';

interface AppErrorBoundaryProps {
    children: ReactNode;
}

interface AppErrorBoundaryState {
    hasError: boolean;
}

export default class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
    state: AppErrorBoundaryState = {
        hasError: false
    };

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Application render error:', error, info);
    }

    private reloadPage = () => {
        window.location.reload();
    };

    private goHome = () => {
        window.location.assign('/');
    };

    render() {
        if (!this.state.hasError) {
            return this.props.children;
        }

        return (
            <main className="empty min-h-dvh content-center">
                <h1 className="page-title">{i18next.t('error_boundary.title', { defaultValue: 'Something needs a refresh' })}</h1>
                <p>{i18next.t('error_boundary.description', { defaultValue: 'The interface hit an unexpected rendering problem. Your saved inventory data is not changed by this screen.' })}</p>
                <div className="empty-actions">
                    <button type="button" onClick={this.reloadPage} className="btn-primary">
                        {i18next.t('error_boundary.refresh_btn', { defaultValue: 'Refresh' })}
                    </button>
                    <button type="button" onClick={this.goHome} className="btn-secondary">
                        {i18next.t('error_boundary.home_btn', { defaultValue: 'Home' })}
                    </button>
                </div>
            </main>
        );
    }
}
