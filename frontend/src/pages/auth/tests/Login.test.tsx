// @vitest-environment jsdom
import React from 'react';
import { describe, test, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Login from '../Login';

const renderWithRouter = (ui: React.ReactElement) =>
  render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => {
  // Reset fetch and storage between tests
  (globalThis as any).fetch = vi.fn();
  localStorage.clear();
  vi.spyOn(Storage.prototype, 'setItem');
});

describe('Login Page', () => {
  test('User attempts login without account', async () => {
    // Mock API: user not found
    (globalThis as any).fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'User not found' }),
    });
    

    const user = userEvent.setup();
    renderWithRouter(<Login />);
    await user.type(screen.getByLabelText(/ID Number or Email/i), 'nouser@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'anypass');
    await user.click(screen.getByRole('button', { name: /Log In/i }));

    await waitFor(() => {
      expect(screen.getByText(/User not found/i)).toBeInTheDocument();
    });
  });

  test('User enters valid credentials (login success)', async () => {
    // Mock API success
    const fakeResponse = {
      token: 'jwt-token',
      user: { id: 1, email: 't@t.com', firstName: 'T', lastName: 'E', role: 'Student' },
    };
    (globalThis as any).fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => fakeResponse,
    });

    const user = userEvent.setup();
    renderWithRouter(<Login />);
    await user.type(screen.getByLabelText(/ID Number or Email/i), 't@t.com');
    await user.type(screen.getByLabelText(/Password/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /Log In/i }));

    await waitFor(() => {
      expect(localStorage.setItem).toHaveBeenCalledWith('token', 'jwt-token');
      expect(localStorage.setItem).toHaveBeenCalledWith('user', JSON.stringify(fakeResponse.user));
    });
  });
});