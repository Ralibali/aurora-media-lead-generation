import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContactModalProvider } from '@/components/ContactModal';
import { trackEvent } from '@/lib/analytics';
import SeoByraLinkoping from '@/pages/SeoByraLinkoping';
import GoogleAdsLinkoping from '@/pages/GoogleAdsLinkoping';
import ApputvecklingLinkoping from '@/pages/ApputvecklingLinkoping';
import AiAutomationLinkoping from '@/pages/AiAutomationLinkoping';
import DigitalMarknadsforingLinkoping from '@/pages/DigitalMarknadsforingLinkoping';

vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }));
vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('local service enquiries', () => {
  it.each([
    { Page: SeoByraLinkoping, slug: 'seo-byra-linkoping', paket: 'SEO', label: 'SEO-byrå i Linköping', pricing: '/tjanster/seo', example: '/arbete/solcellsofferter' },
    { Page: GoogleAdsLinkoping, slug: 'google-ads-linkoping', paket: 'Google Ads', label: 'Google Ads-byrå i Linköping', pricing: '/tjanster/google-ads', example: '/arbete/updro' },
    { Page: ApputvecklingLinkoping, slug: 'apputveckling-linkoping', paket: 'Mobilapp (iOS/Android)', label: 'Apputveckling i Linköping', pricing: '/tjanster/mobilapp', example: '/arbete/honsgarden' },
    { Page: AiAutomationLinkoping, slug: 'ai-automation-linkoping', paket: 'AI-automation', label: 'AI-automation i Linköping', pricing: '/ai-automation-foretag', example: '/arbete/bergs-slussar-stayboost' },
    { Page: DigitalMarknadsforingLinkoping, slug: 'digital-marknadsforing-linkoping', paket: 'Konsult', label: 'Digital marknadsföring i Linköping', pricing: '/tjanster/seo', example: '/arbete/solcellsofferter' },
  ])('keeps the service and visible source when contacting from $slug', async ({ Page, slug, paket, label, pricing, example }) => {
    render(<HelmetProvider><MemoryRouter initialEntries={['/' + slug]}><ContactModalProvider><Page /></ContactModalProvider></MemoryRouter></HelmetProvider>);
    const main = within(screen.getByRole('main'));
    expect(main.getAllByRole('link').some(link => link.getAttribute('href') === pricing)).toBe(true);
    expect(main.getAllByRole('link').some(link => link.getAttribute('href') === example)).toBe(true);
    fireEvent.click(main.getByRole('button', { name: /Boka kostnadsfri rådgivning/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Starta ett projekt' }));
    expect(dialog.getByText(`Sida: /${slug} · Tjänst: ${label}`)).toBeInTheDocument();
    expect(dialog.getByRole<HTMLTextAreaElement>('textbox', { name: /Beskriv projektet kort/ }).value).toContain('Hej! Jag är intresserad av');
    expect(trackEvent).toHaveBeenCalledWith('local_contact_click', { page: slug, placement: 'hero', service: paket });
    expect(trackEvent).toHaveBeenCalledWith('kontakt_open', { paket, has_context: true });
    expect(vi.mocked(trackEvent).mock.calls.some(([name]) => name === 'lead_conversion')).toBe(false);
  });
});
