// Global test setup for Vitest
// Ensure expect exists before loading jest-dom
import { expect } from 'vitest';
(globalThis as any).expect = expect;
import '@testing-library/jest-dom';
