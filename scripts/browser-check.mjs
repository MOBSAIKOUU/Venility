// Local-only browser verification. Never seeds a real Firebase project.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { logsDirectory } from './logs.mjs';
import { chromium } from '@playwright/test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, Timestamp } from 'firebase/firestore';

function reportBrowserResult(message) {
  mkdirSync(logsDirectory, { recursive: true });
  writeFileSync(join(logsDirectory, 'browser-output.log'), `${message}\n`);
  console.log(message);
}

const baseURL = process.env.VENILITY_PREVIEW_URL || 'http://127.0.0.1:5174';
const environment = await initializeTestEnvironment({
  projectId: 'demo-venility',
  firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync('firestore.rules', 'utf8') },
});
await environment.clearFirestore();
const password = 'campus-demo-123';
const users = {};
for (const role of ['admin', 'officer', 'student']) {
  const email = `${role}-${Date.now()}@example.com`;
  const response = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const account = await response.json();
  if (!account.localId) throw new Error(JSON.stringify(account));
  users[role] = { email, uid: account.localId };
  await environment.withSecurityRulesDisabled((context) =>
    setDoc(doc(context.firestore(), 'users', account.localId), {
      fullName: `${role[0].toUpperCase()}${role.slice(1)} Demo`,
      email,
      role,
      organizationId: null,
      createdAt: Timestamp.now(),
    }),
  );
}
mkdirSync('.screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('dialog', (dialog) => dialog.accept('Verified in local demo'));
async function login(role) {
  await page.goto(`${baseURL}/login`);
  await page.evaluate(() => document.fonts.ready);
  await page.getByLabel('Email address', { exact: true }).fill(users[role].email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page
    .getByRole('heading', { name: `Hello, ${role[0].toUpperCase()}${role.slice(1)}.` })
    .waitFor();
}
const section = async (name) =>
  page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
const logout = async () => {
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor();
};
try {
  await page.goto(`${baseURL}/login`);
  await page.screenshot({ path: '.screenshots/login-desktop.png', fullPage: true });
  await login('officer');
  await page.getByText('No upcoming events', { exact: true }).waitFor();
  if (await page.getByRole('alert').count()) throw new Error('Unassigned officer overview failed.');
  await section('Organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  await page.getByLabel('Organization name', { exact: true }).fill('Campus Computing Society');
  await page.getByLabel('Acronym', { exact: true }).fill('CCS');
  await page.getByLabel('Adviser name', { exact: true }).fill('Prof. Santos');
  await page.getByRole('button', { name: 'Save organization' }).click();
  await page.getByText('Campus Computing Society', { exact: true }).waitFor();
  await logout();
  await login('admin');
  await section('Rooms & facilities');
  await page.getByRole('button', { name: 'Add room' }).click();
  await page.getByLabel('Room name', { exact: true }).fill('Innovation Laboratory');
  await page.getByLabel('Building / location', { exact: true }).fill('IT Building');
  await page.getByLabel('Capacity', { exact: true }).fill('40');
  await page.getByRole('button', { name: 'Save room' }).click();
  await page.getByText('Innovation Laboratory', { exact: true }).waitFor();
  await logout();
  await login('officer');
  await section('Events');
  await page.getByRole('button', { name: 'Create event', exact: true }).click();
  await page.getByLabel('Event title', { exact: true }).fill('React Campus Workshop');
  await page
    .getByLabel('Room / venue', { exact: true })
    .selectOption({ label: 'Innovation Laboratory · 40 people' });
  await page.getByLabel('Expected participants', { exact: true }).fill('30');
  await page.getByLabel('Start (Philippine time)', { exact: true }).fill('2030-06-01T09:00');
  await page.getByLabel('End (Philippine time)', { exact: true }).fill('2030-06-01T12:00');
  await page
    .getByLabel('Description', { exact: true })
    .fill('Build your first component and meet your campus community.');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await page.getByText('Event marked pending.', { exact: true }).waitFor();
  await page.getByRole('heading', { name: 'React Campus Workshop', exact: true }).waitFor();
  await page.screenshot({ path: '.screenshots/officer-desktop.png', fullPage: true });
  await logout();
  await login('admin');
  await section('Reservations');
  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  await page.getByText('Reservation rejected.', { exact: true }).waitFor();
  await logout();
  await login('officer');
  await section('Events');
  await page.getByText('Room request rejected', { exact: true }).waitFor();
  await page.getByText('Verified in local demo', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Start (Philippine time)', { exact: true }).fill('2030-06-01T10:00');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await page.getByText('Event marked pending.', { exact: true }).waitFor();
  await logout();
  await login('admin');
  await section('Events');
  await page.getByRole('button', { name: 'Approve room', exact: true }).waitFor();
  if (await page.getByRole('button', { name: 'Approve event', exact: true }).count())
    throw new Error('Event approval offered before room approval.');
  await page.getByRole('button', { name: 'Approve room', exact: true }).click();
  await page.getByRole('button', { name: 'Approve event', exact: true }).click();
  await page.getByText('Event marked approved.', { exact: true }).waitFor();
  await section('Overview');
  await page.getByText('Upcoming events', { exact: true }).waitFor();
  await page.screenshot({ path: '.screenshots/admin-desktop.png', fullPage: true });
  await logout();
  await login('student');
  await section('Events');
  await page.getByRole('button', { name: 'Register for event' }).click();
  await page.getByText(/You’re registered/).waitFor();
  await section('My registrations');
  await page.getByText('React Campus Workshop', { exact: true }).waitFor();
  await logout();
  await login('officer');
  await section('Participants & attendance');
  await page.getByRole('button', { name: 'Present', exact: true }).click();
  await page.getByText('Attendance recorded as present.', { exact: true }).waitFor();
  await logout();
  await login('student');
  await section('My registrations');
  await page.getByText('present', { exact: true }).waitFor();
  await section('Overview');
  await page.getByText('Upcoming events', { exact: true }).waitFor();
  await page.screenshot({ path: '.screenshots/student-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '.screenshots/student-mobile.png', fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  if (overflow) throw new Error('Mobile page overflows horizontally.');
  if (errors.length) throw new Error(errors.join('\n'));
  reportBrowserResult(
    'PASS: officer organization → admin room → event proposal → reservation approval → event approval → student registration → officer attendance → student history. Desktop and mobile screenshots saved. No page errors or mobile overflow.',
  );
} catch (error) {
  await page.screenshot({ path: '.screenshots/failure.png', fullPage: true });
  reportBrowserResult(`FAIL: ${error.stack || error.message}\nCurrent page:\n${await page.locator('body').innerText()}`);
  throw error;
} finally {
  await browser.close();
  await environment.cleanup();
}
