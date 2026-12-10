import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initGa4, setAnalyticsConsent } from './ga4Runtime';

const originalPush = history.pushState;
const originalReplace = history.replaceState;
const events = () => (window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer
  .map(row => Array.from(row)).filter(row => row[0] === 'event');

function clickContact(href: string) {
  const link = document.createElement('a');
  link.href = href;
  link.textContent = 'Kontakta oss';
  link.addEventListener('click', event => event.preventDefault());
  document.body.append(link);
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  link.remove();
}

beforeAll(() => {
  initGa4({ measurementId: 'G-TEST123456', hosts: [location.hostname], excluded: ['/admin'], consentKey: 'ga-contact-test' });
});
beforeEach(() => {
  setAnalyticsConsent(false);
  history.replaceState({}, '', '/seo-byra-linkoping');
  (window as unknown as { dataLayer: unknown[] }).dataLayer = [];
});
afterAll(() => { setAnalyticsConsent(false); history.pushState = originalPush; history.replaceState = originalReplace; });

describe('public contact intent', () => {
  it('does not track contact clicks before consent or replay them later', () => {
    clickContact('mailto:private@example.com?subject=Customer%20brief');
    expect(events()).toEqual([]);
    setAnalyticsConsent(true);
    expect(events().map(row => row[1])).toEqual(['page_view']);
  });

  it('tracks only the contact method without exposing destinations or claiming a lead', () => {
    setAnalyticsConsent(true);
    clickContact('mailto:private@example.com?subject=Sensitive&body=Private%20customer%20brief');
    clickContact('tel:+46701234567');
    const contacts = events().filter(row => row[1] === 'contact_click');
    expect(contacts).toHaveLength(2);
    expect(contacts[0][2]).toMatchObject({ contact_method: 'email', page_location: location.origin + '/seo-byra-linkoping' });
    expect(contacts[1][2]).toMatchObject({ contact_method: 'telephone' });
    expect(JSON.stringify(events())).not.toMatch(/private@example|Sensitive|customer|46701234567/);
    expect(events().some(row => row[1] === 'lead_conversion')).toBe(false);
  });

  it('excludes private routes and stops tracking after consent withdrawal', () => {
    setAnalyticsConsent(true);
    history.pushState({}, '', '/admin/leads');
    clickContact('mailto:customer@example.com');
    history.pushState({}, '', '/seo-byra-linkoping');
    setAnalyticsConsent(false);
    clickContact('mailto:info@example.com');
    expect(events().filter(row => row[1] === 'contact_click')).toEqual([]);
  });
});
