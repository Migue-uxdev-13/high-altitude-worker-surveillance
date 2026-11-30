import { createBrowserRouter } from 'react-router';
import { VerificationPage } from '@/features/verification/VerificationPage';

export const router = createBrowserRouter([{ path: '/', element: <VerificationPage /> }]);
