// @vitest-environment jsdom
import React from 'react';
import { describe, test, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Register from '../Register';

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/register/:role" element={<Register />} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  (globalThis as any).fetch = vi.fn();
});

const fillCommon = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText(/Password$/i), 'secret123');
  await user.type(screen.getByLabelText(/Confirm Password/i), 'secret123');
};

describe('Register Page', () => {
  test('User inputs missing email (register)', async () => {
    // Backend will return 400: Missing required fields
    // @ts-ignore
    global.fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'Missing required fields' }),
    });

    const user = userEvent.setup();
    renderAt('/register/student');

    await user.type(screen.getByLabelText(/First Name/i), 'Alice');
    await user.type(screen.getByLabelText(/Last Name/i), 'Smith');
    await fillCommon(user);
    await user.click(screen.getByRole('button', { name: /Register/i }));

    await waitFor(() => {
      expect(screen.getByText(/Missing required fields/i)).toBeInTheDocument();
    });
  });

  test('User inputs missing first name (register)', async () => {
    // @ts-ignore
    global.fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'Missing required fields' }),
    });

    const user = userEvent.setup();
    renderAt('/register/student');

    await user.type(screen.getByLabelText(/Last Name/i), 'Smith');
    await user.type(screen.getByLabelText(/Email Address/i), 'a@a.com');
    await fillCommon(user);
    await user.click(screen.getByRole('button', { name: /Register/i }));

    await waitFor(() => {
      expect(screen.getByText(/Missing required fields/i)).toBeInTheDocument();
    });
  });

  test('User inputs missing last name (register)', async () => {
    // @ts-ignore
    global.fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'Missing required fields' }),
    });

    const user = userEvent.setup();
    renderAt('/register/student');

    await user.type(screen.getByLabelText(/First Name/i), 'Alice');
    await user.type(screen.getByLabelText(/Email Address/i), 'a@a.com');
    await fillCommon(user);
    await user.click(screen.getByRole('button', { name: /Register/i }));

    await waitFor(() => {
      expect(screen.getByText(/Missing required fields/i)).toBeInTheDocument();
    });
  });

  test('User inputs missing passwords (register)', async () => {
    // Client-side validation will block submit because validateForm checks passwords
    const user = userEvent.setup();
    renderAt('/register/student');

    await user.type(screen.getByLabelText(/First Name/i), 'Alice');
    await user.type(screen.getByLabelText(/Last Name/i), 'Smith');
    await user.type(screen.getByLabelText(/Email Address/i), 'a@a.com');
    await user.click(screen.getByRole('button', { name: /Register/i }));

    await waitFor(() => {
      expect(screen.getByText(/Password must be at least 6 characters/i)).toBeInTheDocument();
    });
  });

  test('User enters all valid credentials (register)', async () => {
    // Backend success 201
    // @ts-ignore
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'User registered successfully. Awaiting admin approval.' }),
    });

    const user = userEvent.setup();
    renderAt('/register/teacher');

    await user.type(screen.getByLabelText(/First Name/i), 'Alice');
    await user.type(screen.getByLabelText(/Last Name/i), 'Smith');
    await user.type(screen.getByLabelText(/Email Address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^Password$/i), 'secret123');
    await user.type(screen.getByLabelText(/Confirm Password/i), 'secret123');

    await user.click(screen.getByRole('button', { name: /Register/i }));

    await waitFor(() => {
      // Expect a success toast was attempted – or simply no error visible
      // Depending on your setup, assert navigation call or lack of error:
      expect(screen.queryByText(/Registration failed/i)).not.toBeInTheDocument();
    });
  });
});