import { BrowserRouter } from 'react-router-dom';
import AuthProvider from '../auth/AuthProvider';
import AppRoutes from './AppRoutes';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
