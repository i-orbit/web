import { createBrowserRouter } from 'react-router-dom';
import App from '@/App';
import Account from '@/pages/Account';
import BasicLayout from '@/layouts/BasicLayout';
import Dashboard from '@/pages/Dashboard';
import Login from '@/pages/Login';
import DictionaryCategories from '@/pages/system/DictionaryCategories';
import DictionaryItems from '@/pages/system/DictionaryItems';
import MenuManagement from '@/pages/system/MenuManagement';
import ModuleManagement from '@/pages/system/ModuleManagement';
import StandardMenuManagement from '@/pages/system/StandardMenuManagement';
import Tenants from '@/pages/system/Tenants';
import AuthGuard from '@/router/AuthGuard';

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/',
    element: <AuthGuard />,
    children: [
      {
        element: <App />,
        children: [
          {
            element: <BasicLayout />,
            children: [
              {
                index: true,
                element: <Dashboard />,
              },
              {
                path: 'account',
                element: <Account />,
              },
              {
                path: 'system/modules',
                element: <ModuleManagement />,
              },
              {
                path: 'system/modules/:moduleCode/standard-menus',
                element: <StandardMenuManagement />,
              },
              {
                path: 'system/menus',
                element: <MenuManagement />,
              },
              {
                path: 'system/dictionaries/categories',
                element: <DictionaryCategories />,
              },
              {
                path: 'system/dictionaries',
                element: <DictionaryItems />,
              },
              {
                path: 'system/tenants',
                element: <Tenants />,
              },
            ],
          },
        ],
      },
    ],
  },
]);
