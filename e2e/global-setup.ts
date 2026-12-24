import { chromium } from '@playwright/test';
import { makeFixtures } from './fixtures';

/** Builds the test images once, before any test runs. */
export default async function globalSetup() {
  const browser = await chromium.launch();
  try {
    await makeFixtures(await browser.newPage());
  } finally {
    await browser.close();
  }
}
