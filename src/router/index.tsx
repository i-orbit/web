import OrganizationManagement from '@/pages/system/organization-management';
import { createBrowserRouter } from 'react-router-dom';
import Tasks from '@/pages/tasks';
import Inbox from '@/pages/inbox';
import Account from '@/pages/account';
import BasicLayout from '@/layouts/basic-layout';
import Dashboard from '@/pages/dashboard';
import Login from '@/pages/login';
import DictionaryCategories from '@/pages/system/dictionary-categories';
import DictionaryItems from '@/pages/system/dictionary-items';
import MenuManagement from '@/pages/system/menu-management';
import ModuleManagement from '@/pages/system/module-management';
import StandardMenuManagement from '@/pages/system/standard-menu-management';
import Tenants from '@/pages/system/tenants';
import UserGroupManagement from '@/pages/system/user-group-management';
import AreaManagement from '@/pages/system/area-management';
import PositionManagement from '@/pages/system/position-management';
import { RoleManagement, UserManagement } from '@/pages/system/basic-configuration-pages';
import AuthGuard from '@/router/auth-guard';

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
                element: <BasicLayout />,
                children: [
                    {
                        index: true,
                        element: <Dashboard />,
                    },
                    {
                        path: 'tasks',
                        element: <Tasks />,
                    },
                    {
                        path: 'inbox',
                        element: <Inbox />,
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
                        path: 'system/organizations',
                        element: <OrganizationManagement />,
                    },
                    {
                        path: 'system/areas',
                        element: <AreaManagement />,
                    },
                    {
                        path: 'system/positions',
                        element: <PositionManagement />,
                    },
                    {
                        path: 'system/users',
                        element: <UserManagement />,
                    },
                    {
                        path: 'system/user-groups',
                        element: <UserGroupManagement />,
                    },
                    {
                        path: 'system/roles',
                        element: <RoleManagement />,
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
]);
