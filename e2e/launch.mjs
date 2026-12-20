import {chromium} from 'playwright-core';

export async function launchBrowser() {
  const executablePath = process.env.SLEEVE_TEST_BROWSER;
  const options = {args: ['--disable-gpu', '--enable-unsafe-swiftshader']};
  if (executablePath) return chromium.launch({...options, executablePath});
  try {
    return await chromium.launch({...options, channel: 'chrome'});
  } catch {
    return chromium.launch(options);
  }
}
