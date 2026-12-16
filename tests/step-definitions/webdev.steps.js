'use strict';

const { Given, Then, When } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');

/**
 * Run a step body and rethrow any failure as a tester-friendly error.
 */
async function attempt(body, message) {
  try {
    await body();
  } catch (err) {
    throw friendly(message, err);
  }
}

/**
 * Log in as a named test user defined in cucumber.js worldParameters.users.
 *
 * The Webmaster row is the site-install super-admin. Every other row is
 * provisioned by `Given I add testing users` (see below).
 *
 * Example #1: Given I am a logged in user with the "Webmaster" user
 * Example #2: Given I am a logged in user with the "Content editor" user
 * Example #3: Given I am a logged in user with the "Authenticated user" user
 */
Given(/^I am a logged in user with( the)*( username)* "([^"]*)?"( user)?$/, async function (theCase, usernameCase, key, userCase) {
  const users = this.parameters.users || {};
  if (!(key in users)) {
    throw new Error(`No user named "${key}" in cucumber.js worldParameters.users`);
  }
  const { username, password } = users[key];
  if (!username || !password) {
    throw new Error(`User "${key}" is missing username or password in worldParameters.users`);
  }
  await this.page.goto(`${this.parameters.launchUrl}/user/login`);
  await this.page.getByLabel('Username').fill(username);
  await this.page.getByLabel('Password').fill(password);
  await this.page.locator('input[value="Log in"]').click();
  await this.page.waitForLoadState('networkidle');
});

/**
 * Provision every non-admin user from cucumber.js worldParameters.users.
 *
 * Example #1: Given I add testing users
 * Example #2: And I add the testing users
 */
Given(/^(?:I |we )?add( the)? testing users$/, async function (theCase) {
  const users = this.parameters.users || {};
  for (const [key, info] of Object.entries(users)) {
    if (info.isAdmin) continue;
    await this.page.goto(`${this.parameters.launchUrl}/admin/people/create`);
    await this.page.locator('#edit-name').fill(info.username);
    await this.page.locator('#edit-mail').fill(info.email || `${info.username}@example.test`);
    await this.page.locator('#edit-pass-pass1').fill(info.password);
    await this.page.locator('#edit-pass-pass2').fill(info.password);
    for (const role of info.roles || []) {
      const cb = this.page.locator(`input[name="roles[${role}]"]`);
      if (await cb.count() > 0) await cb.check();
    }
    await this.page.locator('#edit-submit').click();
    await this.page.waitForLoadState('networkidle');
  }
});

/**
 * Resolve a form field locator by label.
 */
function fieldLocator(page, label) {
  return page
    .locator('label.form-item__label, label.form-required, label')
    .filter({ hasText: new RegExp(`^\\s*${label.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}(\\s|$)`, 'i') })
    .first();
}

/**
 * Assert that a form field with the given label is visible on the page.
 *
 * Example #1: Then I should see a "Title" field
 * Example #2: Then I should see a "Description" field
 */
Then(/^(?:I |we )?should see a "([^"]*)" field$/, async function (label) {
  await attempt(async () => {
    const locator = fieldLocator(this.page, label);
    await locator.waitFor({ state: 'visible', timeout: 10000 });
  }, `Expected to find a field labeled "${label}"`);
});

/**
 * Assert that a form field with the given label (with article "an") is visible.
 *
 * Example #1: Then I should see an "Image" field
 */
Then(/^(?:I |we )?should see an "([^"]*)" field$/, async function (label) {
  await attempt(async () => {
    const locator = fieldLocator(this.page, label);
    await locator.waitFor({ state: 'visible', timeout: 10000 });
  }, `Expected to find a field labeled "${label}"`);
});

/**
 * Assert that a button with the given text is visible on the page.
 *
 * Example #1: Then I should see the button "Save"
 */
Then(/^(?:I |we )?should see the button "([^"]*)"$/, async function (text) {
  await attempt(async () => {
    const locator = this.page.getByRole('button', { name: text, exact: false }).first();
    await locator.waitFor({ state: 'visible', timeout: 10000 });
  }, `Expected to find a button with text "${text}"`);
});

/**
 * Assert that the response of a path is the given HTTP status code.
 *
 * Example #1: Then the response status of "/node/add/article" should be 200
 * Example #2: Then the response status of "/admin/config/search/path" should be 200
 */
Then(/^the response status of "([^"]+)" should be (\d+)$/, async function (path, status) {
  await attempt(async () => {
    const url = `${this.parameters.launchUrl}${path}`;
    const response = await this.page.request.get(url, { failOnStatusCode: false });
    const actual = response.status();
    if (String(actual) !== String(status)) {
      throw new Error(`GET ${path} returned ${actual}, expected ${status}`);
    }
  }, `Unexpected HTTP status for "${path}"`);
});

/**
 * Assert that an HTML head meta tag with the given attribute key/value is present.
 *
 * Example #1: Then the page meta "name" "description" should exist
 * Example #2: Then the page meta "property" "og:title" should exist
 */
Then(/^the page meta "([^"]+)" "([^"]+)" should exist$/, async function (attr, value) {
  await attempt(async () => {
    const count = await this.page.locator(`head meta[${attr}="${value}"]`).count();
    if (count === 0) {
      throw new Error(`No meta tag with ${attr}="${value}" found in <head>`);
    }
  }, `Expected page <head> to contain meta[${attr}="${value}"]`);
});

/**
 * Assert that a link rel value is present in the HTML head.
 *
 * Example #1: Then the page link rel "canonical" should exist
 * Example #2: Then the page link rel "shortlink" should exist
 */
Then(/^the page link rel "([^"]+)" should exist$/, async function (rel) {
  await attempt(async () => {
    const count = await this.page.locator(`head link[rel="${rel}"]`).count();
    if (count === 0) {
      throw new Error(`No link with rel="${rel}" found in <head>`);
    }
  }, `Expected page <head> to contain link[rel="${rel}"]`);
});

/**
 * Fill a form field resolved by its label text.
 *
 * Example #1: When I fill in the "Title" field with "My article"
 */
When(/^(?:I |we )?fill in the "([^"]*)" field with "([^"]*)"$/, async function (label, value) {
  await attempt(async () => {
    await this.page.getByLabel(label, { exact: false }).first().fill(value);
  }, `Could not fill the "${label}" field`);
});

/**
 * Open the edit form or the revisions of the node on the current page.
 *
 * The node ID comes from the page's shortlink or its /node/N/edit link, so
 * the step works on an aliased page with any theme's local tasks.
 *
 * Example #1: When I open the edit form of the content I am viewing
 * Example #2: When I open the revisions of the content I am viewing
 */
When(/^(?:I |we )?open the (edit form|revisions) of the content I am viewing$/, async function (what) {
  await attempt(async () => {
    const nid = await this.page.evaluate(() => {
      const hrefs = [window.location.pathname];
      document.querySelectorAll('link[rel="shortlink"], a[href*="/node/"]').forEach((el) => hrefs.push(el.getAttribute('href') || ''));
      for (const href of hrefs) {
        const match = href.match(/\/node\/(\d+)(?:\/edit)?(?:[?#].*)?$/);
        if (match) {
          return match[1];
        }
      }
      return null;
    });
    if (!nid) {
      throw new Error(`No node ID found on ${this.page.url()}`);
    }
    const suffix = what === 'edit form' ? 'edit' : 'revisions';
    await this.page.goto(`${this.parameters.launchUrl}/node/${nid}/${suffix}`);
  }, `Could not open the ${what} of the content on this page`);
});
