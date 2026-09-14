import { createContext, useContext } from 'react';
import useDashboardData from '../hooks/useDashboardData';

const DashboardDataContext = createContext(null);

function DashboardDataProvider({ children }) {
  const dashboardData = useDashboardData();
  return <DashboardDataContext.Provider value={dashboardData}>{children}</DashboardDataContext.Provider>;
}

function useSharedDashboardData() {
  const value = useContext(DashboardDataContext);
  if (!value) throw new Error('Le fournisseur de données du Dashboard est absent.');
  return value;
}

export { DashboardDataProvider, useSharedDashboardData };
