import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import Dashboard from '@/pages/dashboard';

function renderWithRouter() {
    const router = createMemoryRouter(
        [
            {
                path: '/',
                element: <Dashboard />,
            },
        ],
        { initialEntries: ['/'] },
    );
    return render(<RouterProvider router={router} />);
}

describe('Dashboard', () => {
    it('renders Dashboard page', () => {
        renderWithRouter();
        expect(screen.getByText('当前身份')).toBeInTheDocument();
    });
});
