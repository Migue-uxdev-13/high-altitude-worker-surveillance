import { createBrowserRouter, Navigate } from 'react-router';
import { AboutPage } from '@/features/about/AboutPage';
import { PatientFormPage } from '@/features/patients/PatientFormPage';
import { PatientPage } from '@/features/patients/PatientPage';
import { PatientsPage } from '@/features/patients/PatientsPage';
import { AppShell } from './AppShell';

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <Navigate to="/patients" replace /> },
      { path: '/patients', element: <PatientsPage /> },
      { path: '/patients/new', element: <PatientFormPage mode="new" /> },
      { path: '/patients/:id', element: <PatientPage /> },
      { path: '/patients/:id/edit', element: <PatientFormPage mode="edit" /> },
      { path: '/about', element: <AboutPage /> },
      { path: '*', element: <Navigate to="/patients" replace /> },
    ],
  },
]);
