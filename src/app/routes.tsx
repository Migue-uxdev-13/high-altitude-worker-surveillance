import { createBrowserRouter, Navigate } from 'react-router';
import { AboutPage } from '@/features/about/AboutPage';
import { HomePage } from '@/features/home/HomePage';
import { PatientFormPage } from '@/features/patients/PatientFormPage';
import { PatientPage } from '@/features/patients/PatientPage';
import { PatientsPage } from '@/features/patients/PatientsPage';
import { OverviewTab } from '@/features/patients/OverviewTab';
import { EvaluationDetailPage } from '@/features/evaluations/EvaluationDetailPage';
import { EvaluationsTab } from '@/features/evaluations/EvaluationsTab';
import { SurveillanceTab } from '@/features/surveillance/SurveillanceTab';
import { AcclimatizationTab } from '@/features/acclimatization/AcclimatizationTab';
import { NewControlPage } from '@/features/acclimatization/NewControlPage';
import { EvaluationWizardPage } from '@/features/evaluations/wizard/EvaluationWizardPage';
import { WorksiteDetailPage } from '@/features/occupational/WorksiteDetailPage';
import { WorksitesPage } from '@/features/occupational/WorksitesPage';
import { AppShell } from './AppShell';

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/patients', element: <PatientsPage /> },
      { path: '/patients/new', element: <PatientFormPage mode="new" /> },
      {
        path: '/patients/:id',
        element: <PatientPage />,
        children: [
          { index: true, element: <OverviewTab /> },
          { path: 'surveillance', element: <SurveillanceTab /> },
          { path: 'acclimatization', element: <AcclimatizationTab /> },
          { path: 'evaluations', element: <EvaluationsTab /> },
        ],
      },
      { path: '/patients/:id/acclimatization/new', element: <NewControlPage /> },
      { path: '/patients/:id/evaluations/new', element: <Navigate to="type" replace /> },
      { path: '/patients/:id/evaluations/new/:step', element: <EvaluationWizardPage /> },
      { path: '/patients/:id/evaluations/:encId', element: <EvaluationDetailPage /> },
      { path: '/patients/:id/edit', element: <PatientFormPage mode="edit" /> },
      { path: '/worksites', element: <WorksitesPage /> },
      { path: '/worksites/:id', element: <WorksiteDetailPage /> },
      { path: '/about', element: <AboutPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
