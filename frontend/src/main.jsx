import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AdminDashboard from "./admin/AdminDashboard";
import { Footer, Navbar, ToastStack } from "./components/Layout";
import { AppProvider, useApp } from "./context/AppContext";
import CustomerDashboard from "./customer/CustomerDashboard";
import DiscoveryPage from "./customer/DiscoveryPage";
import LandingPage from "./customer/LandingPage";
import "./index.css";
import AuthPage from "./pages/AuthPage";
import ProfessionalDashboard from "./professional/ProfessionalDashboard";

function ProtectedRoute({ allowedRoles, children }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/auth?mode=login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback = user.role === "admin" ? "/admin" : user.role === "professional" ? "/professional" : "/customer";
    return <Navigate to={fallback} replace />;
  }
  return children;
}

export function AppShell() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/discover" element={<DiscoveryPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route
            path="/customer"
            element={
              <ProtectedRoute allowedRoles={["customer", "admin"]}>
                <CustomerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/professional"
            element={
              <ProtectedRoute allowedRoles={["professional", "admin"]}>
                <ProfessionalDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <Footer />
      <ToastStack />
    </div>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <BrowserRouter>
        <AppProvider>
          <AppShell />
        </AppProvider>
      </BrowserRouter>
    </React.StrictMode>
  );
}
