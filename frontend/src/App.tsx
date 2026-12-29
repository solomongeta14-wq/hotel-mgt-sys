import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ErrorState, LoadingState } from './components/StateViews';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  ActivitiesDetailPage,
  AlertsDetailPage,
  OperationsDetailPage,
  PaymentsDetailPage,
  RevenueDetailPage,
} from './pages/DrilldownPages';
import { CategoriesPricingPage } from './pages/CategoriesPricingPage';
import { LoginPage } from './pages/LoginPage';
import { MainDashboardPage } from './pages/MainDashboardPage';
import { RoomsManagementPage } from './pages/RoomsManagementPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <LoadingState label="Verifying session..." />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function PermissionGuard({
  permission,
  children,
}: {
  permission: string;
  children: React.ReactNode;
}) {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) {
    return (
      <ErrorState message={`Access denied: missing permission "${permission}" for your role.`} />
    );
  }
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<MainDashboardPage />} />
        <Route
          path="dashboard/rooms"
          element={
            <PermissionGuard permission="dashboard:rooms:view">
              <RoomsManagementPage />
            </PermissionGuard>
          }
        />
        <Route
          path="rooms"
          element={
            <PermissionGuard permission="dashboard:rooms:view">
              <RoomsManagementPage />
            </PermissionGuard>
          }
        />
        <Route
          path="dashboard/categories"
          element={
            <PermissionGuard permission="category:view">
              <CategoriesPricingPage />
            </PermissionGuard>
          }
        />
        <Route
          path="categories"
          element={
            <PermissionGuard permission="category:view">
              <CategoriesPricingPage />
            </PermissionGuard>
          }
        />
        <Route
          path="dashboard/operations"
          element={
            <PermissionGuard permission="dashboard:reservations:view">
              <OperationsDetailPage />
            </PermissionGuard>
          }
        />
        <Route
          path="dashboard/revenue"
          element={
            <PermissionGuard permission="dashboard:revenue:view">
              <RevenueDetailPage />
            </PermissionGuard>
          }
        />
        <Route
          path="dashboard/payments"
          element={
            <PermissionGuard permission="dashboard:payments:view">
              <PaymentsDetailPage />
            </PermissionGuard>
          }
        />
        <Route
          path="dashboard/activities"
          element={
            <PermissionGuard permission="dashboard:activities:view">
              <ActivitiesDetailPage />
            </PermissionGuard>
          }
        />
        <Route
          path="dashboard/alerts"
          element={
            <PermissionGuard permission="dashboard:alerts:view">
              <AlertsDetailPage />
            </PermissionGuard>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
