import { Component } from 'react';
import { ServerErrorPage } from '../../pages/public/ServerErrorPage';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected interface error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <ServerErrorPage
          message={this.state.errorMessage}
          onRetry={() => {
            this.setState({ hasError: false, errorMessage: '' });
            window.location.reload();
          }}
        />
      );
    }

    return this.props.children;
  }
}
