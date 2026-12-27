import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Unlink,
} from 'lucide-react';
import {
  OAuthIntegrationPref,
  OAuthProviderKey,
  PaymentProviderKey,
  PaymentProviderPref,
} from './orgSetup';
import { FoundationCard } from './ReusableCards';

interface ServerProviderStatus {
  id: OAuthProviderKey;
  name: string;
  configured: boolean;
  connected: boolean;
  connectedAt: string | null;
  callbackUrl: string;
  requiredEnvVars: string[];
}

interface IntegrationsPanelProps {
  oauthPrefs: Record<OAuthProviderKey, OAuthIntegrationPref>;
  paymentProviders: PaymentProviderPref[];
  onUpdateOAuthPref: (
    provider: OAuthProviderKey,
    patch: Partial<OAuthIntegrationPref>
  ) => void;
  onUpdatePaymentProvider: (
    providerId: PaymentProviderKey,
    patch: Partial<PaymentProviderPref>
  ) => void;
}

interface ProviderUiMeta {
  id: OAuthProviderKey;
  name: string;
  group: 'accounting' | 'communication';
  tagline: string;
  accentBg: string;
  accentText: string;
  badgeLabel: string;
  developerUrl: string;
}

const PROVIDER_META: ProviderUiMeta[] = [
  {
    id: 'xero',
    name: 'Xero Accounting',
    group: 'accounting',
    tagline: 'Sync monthly rent invoices, matched EFT receipts, and owner statements.',
    accentBg: 'bg-[#E6F7FD]',
    accentText: 'text-[#0B7DA8]',
    badgeLabel: 'Xero',
    developerUrl: 'https://developer.xero.com/app/manage',
  },
  {
    id: 'sage',
    name: 'Sage Accounting',
    group: 'accounting',
    tagline: 'Post ZAR rent ledgers, VAT schedules, and contractor bills to Sage Business Cloud.',
    accentBg: 'bg-[#E7F9EC]',
    accentText: 'text-[#0E7A2F]',
    badgeLabel: 'Sage',
    developerUrl: 'https://developer.sage.com/accounting/',
  },
  {
    id: 'microsoft',
    name: 'Microsoft 365',
    group: 'communication',
    tagline: 'Send lease notices from Outlook and sync apartment inspections to Calendar.',
    accentBg: 'bg-[#EEF4FF]',
    accentText: 'text-[#142B6F]',
    badgeLabel: 'M365',
    developerUrl: 'https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp Business',
    group: 'communication',
    tagline: 'Deliver instant rent reminders and maintenance progress updates via WhatsApp.',
    accentBg: 'bg-[#E8FAEF]',
    accentText: 'text-[#15803D]',
    badgeLabel: 'WA',
    developerUrl: 'https://developers.facebook.com/apps/',
  },
];

function ProviderMark({ id }: { id: OAuthProviderKey }) {
  if (id === 'xero') {
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#13B5EA] font-display text-[14px] font-extrabold tracking-tight text-white">
        xero
      </div>
    );
  }
  if (id === 'sage') {
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00A82D] font-display text-[13px] font-extrabold tracking-tight text-white">
        sage
      </div>
    );
  }
  if (id === 'microsoft') {
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3F6FA] border border-[#DCE1E8]">
        <div className="grid grid-cols-2 gap-[2px]">
          <span className="h-2.5 w-2.5 bg-[#F25022]" />
          <span className="h-2.5 w-2.5 bg-[#7FBA00]" />
          <span className="h-2.5 w-2.5 bg-[#00A4EF]" />
          <span className="h-2.5 w-2.5 bg-[#FFB900]" />
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-white">
      <MessageCircle className="h-5 w-5" strokeWidth={2} />
    </div>
  );
}

export function IntegrationsPanel({
  oauthPrefs,
  paymentProviders,
  onUpdateOAuthPref,
  onUpdatePaymentProvider,
}: IntegrationsPanelProps) {
  const [serverStatus, setServerStatus] = useState<
    Partial<Record<OAuthProviderKey, ServerProviderStatus>>
  >({});
  const [connectingProvider, setConnectingProvider] = useState<OAuthProviderKey | null>(null);
  const [expandedConfig, setExpandedConfig] = useState<OAuthProviderKey | null>(null);
  const [setupNotice, setSetupNotice] = useState<{
    provider: OAuthProviderKey;
    message: string;
    callbackUrl: string;
    requiredEnvVars: string[];
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/integrations/status', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        providers?: Partial<Record<OAuthProviderKey, ServerProviderStatus>>;
      };
      if (data.providers) {
        setServerStatus(data.providers);
      }
    } catch {
      // Dev server or offline fallback handled gracefully
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        const provider = event.data.provider as OAuthProviderKey | undefined;
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        setSetupNotice(null);
        if (provider) {
          onUpdateOAuthPref(provider, { enabledInWorkspace: true });
        }
        fetchStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        const provider = (event.data.provider as OAuthProviderKey) || 'xero';
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        setSetupNotice({
          provider,
          message: String(event.data.error || 'Connection was cancelled or failed.'),
          callbackUrl: `${window.location.origin}/auth/callback/${provider}`,
          requiredEnvVars: serverStatus[provider]?.requiredEnvVars ?? [],
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [fetchStatus, onUpdateOAuthPref, serverStatus]);

  const handleConnectOAuth = async (provider: OAuthProviderKey) => {
    setConnectingProvider(provider);
    setSetupNotice(null);
    try {
      const res = await fetch(`/api/integrations/${provider}/url`, {
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error('Unable to start OAuth connection.');
      }
      const data = (await res.json()) as {
        configured?: boolean;
        url?: string;
        message?: string;
        callbackUrl?: string;
        requiredEnvVars?: string[];
      };

      if (!data.configured || !data.url) {
        setConnectingProvider(null);
        setExpandedConfig(provider);
        setSetupNotice({
          provider,
          message:
            data.message ||
            'Add this provider’s OAuth Client ID and Client Secret in Settings > Secrets to enable live OAuth sign-in.',
          callbackUrl:
            data.callbackUrl || `${window.location.origin}/auth/callback/${provider}`,
          requiredEnvVars: data.requiredEnvVars ?? [],
        });
        return;
      }

      if (!data.url.startsWith('https://')) {
        throw new Error('Invalid OAuth authorization URL.');
      }

      const popup = window.open(data.url, `lantenn_oauth_${provider}`, 'width=620,height=720');
      if (!popup) {
        setConnectingProvider(null);
        setSetupNotice({
          provider,
          message: 'Please allow popups for this site to complete sign-in.',
          callbackUrl: data.callbackUrl || `${window.location.origin}/auth/callback/${provider}`,
          requiredEnvVars: data.requiredEnvVars ?? [],
        });
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        await fetchStatus();
      }, 500);
    } catch (err) {
      setConnectingProvider(null);
      setSetupNotice({
        provider,
        message: err instanceof Error ? err.message : 'Unable to connect right now.',
        callbackUrl: `${window.location.origin}/auth/callback/${provider}`,
        requiredEnvVars: serverStatus[provider]?.requiredEnvVars ?? [],
      });
    }
  };

  const handleDisconnectOAuth = async (provider: OAuthProviderKey) => {
    try {
      await fetch(`/api/integrations/${provider}/disconnect`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
    } catch {
      // Ignore network errors
    }
    onUpdateOAuthPref(provider, { enabledInWorkspace: false });
    await fetchStatus();
  };

  const handleCopy = (id: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
  };

  const renderProviderCard = (meta: ProviderUiMeta) => {
    const status = serverStatus[meta.id];
    const pref = oauthPrefs[meta.id];
    const isLiveConnected = Boolean(status?.connected);
    const isReadyInWorkspace = isLiveConnected || pref.enabledInWorkspace;
    const isExpanded = expandedConfig === meta.id;
    const noticeForThis = setupNotice?.provider === meta.id ? setupNotice : null;
    const callbackUrl =
      status?.callbackUrl || `${window.location.origin}/auth/callback/${meta.id}`;

    return (
      <div
        key={meta.id}
        data-testid={`integration-card-${meta.id}`}
        className="rounded-2xl border border-[#DCE1E8] bg-white p-5 transition-colors hover:border-[#B6C4D8]"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <ProviderMark id={meta.id} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-display text-[15px] font-bold text-[#1D2533]">
                  {meta.name}
                </h4>
                {isLiveConnected ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#166534]">
                    <CheckCircle2 className="h-3 w-3" />
                    Connected (Live OAuth)
                  </span>
                ) : pref.enabledInWorkspace ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#142B6F]">
                    <Check className="h-3 w-3" />
                    Configured
                  </span>
                ) : (
                  <span className="rounded-full bg-[#F5F6F8] px-2.5 py-0.5 text-[11px] font-medium text-[#5B6777]">
                    Not connected
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-[#5B6777]">
                {meta.tagline}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setExpandedConfig(isExpanded ? null : meta.id)}
              className="rounded-full border border-[#DCE1E8] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#333F4F] hover:border-[#142B6F] hover:text-[#142B6F]"
            >
              {isExpanded ? 'Hide Options' : 'Configure'}
            </button>

            {isLiveConnected ? (
              <button
                type="button"
                onClick={() => handleDisconnectOAuth(meta.id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#FCA5A5] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#B42318] hover:bg-[#FEF2F2]"
              >
                <Unlink className="h-3.5 w-3.5" />
                Disconnect
              </button>
            ) : (
              <button
                type="button"
                data-testid={`connect-oauth-${meta.id}`}
                disabled={connectingProvider === meta.id}
                onClick={() => handleConnectOAuth(meta.id)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#142B6F] px-4 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0C1A4B] disabled:opacity-60"
              >
                {connectingProvider === meta.id ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    Connect
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* OAuth Secret Setup Notice (when client credentials aren't added yet) */}
        {noticeForThis && (
          <div
            data-testid={`oauth-notice-${meta.id}`}
            className="mt-4 rounded-xl border border-[#C8E0FF] bg-[#F5F9FF] p-4 text-[13px] text-[#1D2533]"
          >
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#142B6F]" />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="font-semibold text-[#142B6F]">
                  OAuth credentials required for live {meta.name} sign-in
                </p>
                <p className="text-[12.5px] text-[#333F4F]">{noticeForThis.message}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <code className="max-w-full truncate rounded-lg border border-[#DCE1E8] bg-white px-2.5 py-1 font-mono text-[11.5px] text-[#1D2533]">
                    {callbackUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(meta.id, callbackUrl)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DCE1E8] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#142B6F] hover:bg-[#EEF5FF]"
                  >
                    {copiedId === meta.id ? (
                      <>
                        <Check className="h-3 w-3" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy Callback URL
                      </>
                    )}
                  </button>
                  <a
                    href={meta.developerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#142B6F] hover:underline"
                  >
                    Developer Console <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Expandable In-App Sync Configuration */}
        {isExpanded && (
          <div className="mt-4 border-t border-[#E8ECF2] pt-4 space-y-3">
            {meta.group === 'accounting' ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#333F4F]">
                      Default Rental Income Account
                    </label>
                    <input
                      type="text"
                      value={pref.incomeAccountCode ?? ''}
                      onChange={(e) =>
                        onUpdateOAuthPref(meta.id, { incomeAccountCode: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-2">
                    <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#333F4F]">
                      <input
                        type="checkbox"
                        checked={Boolean(pref.autoSyncInvoices)}
                        onChange={(e) =>
                          onUpdateOAuthPref(meta.id, { autoSyncInvoices: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#142B6F]"
                      />
                      <span>Auto-sync monthly rent invoices</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#333F4F]">
                      <input
                        type="checkbox"
                        checked={Boolean(pref.autoSyncReceipts)}
                        onChange={(e) =>
                          onUpdateOAuthPref(meta.id, { autoSyncReceipts: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#142B6F]"
                      />
                      <span>Post matched bank receipts automatically</span>
                    </label>
                  </div>
                </div>
              </>
            ) : meta.id === 'microsoft' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12px] font-semibold text-[#333F4F]">
                    Sender Mailbox (Outlook / Exchange)
                  </label>
                  <input
                    type="email"
                    value={pref.senderAddress ?? ''}
                    onChange={(e) =>
                      onUpdateOAuthPref('microsoft', { senderAddress: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex flex-col justify-end gap-2">
                  <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#333F4F]">
                    <input
                      type="checkbox"
                      checked={Boolean(pref.autoRentReminders)}
                      onChange={(e) =>
                        onUpdateOAuthPref('microsoft', { autoRentReminders: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#142B6F]"
                    />
                    <span>Send monthly statements via Microsoft 365</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#333F4F]">
                    <input
                      type="checkbox"
                      checked={Boolean(pref.calendarSync)}
                      onChange={(e) =>
                        onUpdateOAuthPref('microsoft', { calendarSync: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#142B6F]"
                    />
                    <span>Sync inspections & lease expiries to Calendar</span>
                  </label>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-5">
                <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#333F4F]">
                  <input
                    type="checkbox"
                    checked={Boolean(pref.autoRentReminders)}
                    onChange={(e) =>
                      onUpdateOAuthPref('whatsapp', { autoRentReminders: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#142B6F]"
                  />
                  <span>Automated rent due & receipt WhatsApp messages</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#333F4F]">
                  <input
                    type="checkbox"
                    checked={Boolean(pref.maintenanceUpdates)}
                    onChange={(e) =>
                      onUpdateOAuthPref('whatsapp', { maintenanceUpdates: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#142B6F]"
                  />
                  <span>Live maintenance ticket updates to residents</span>
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {!noticeForThis ? (
                <span className="text-[12px] text-[#7C8798]">
                  Redirect URI: <span className="font-mono text-[#5B6777]">{callbackUrl}</span>
                </span>
              ) : (
                <span />
              )}
              {!isLiveConnected && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateOAuthPref(meta.id, {
                      enabledInWorkspace: !pref.enabledInWorkspace,
                    })
                  }
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                    isReadyInWorkspace
                      ? 'border border-[#DCE1E8] bg-white text-[#5B6777] hover:text-[#1D2533]'
                      : 'bg-[#EEF5FF] text-[#142B6F] hover:bg-[#DDF0FF]'
                  }`}
                >
                  {pref.enabledInWorkspace
                    ? 'Remove Workspace Selection'
                    : 'Save Workspace Preferences'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Accounting Integrations: Xero & Sage */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
              Accounting Software
            </h3>
            <p className="text-[13px] text-[#5B6777]">
              Connect Xero or Sage Accounting to sync ZAR rent ledgers and bank reconciliations.
            </p>
          </div>
        </div>
        <div className="space-y-3">
          {PROVIDER_META.filter((m) => m.group === 'accounting').map(renderProviderCard)}
        </div>
      </div>

      {/* Email & Messaging: Microsoft 365 & WhatsApp Business */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-[#142B6F]" />
          <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
            Email & Resident Messaging
          </h3>
        </div>
        <p className="-mt-2 text-[13px] text-[#5B6777]">
          Connect Microsoft 365 Outlook and WhatsApp Business for resident notices, rent reminders, and maintenance updates.
        </p>
        <div className="space-y-3">
          {PROVIDER_META.filter((m) => m.group === 'communication').map(renderProviderCard)}
        </div>
      </div>

      {/* Payment Providers */}
      <div className="space-y-3">
        <div>
          <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
            South African Payment Providers
          </h3>
          <p className="text-[13px] text-[#5B6777]">
            Choose how residents pay rent and how incoming EFT deposits match automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {paymentProviders.map((provider) => (
            <FoundationCard key={provider.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7C8798]">
                      {provider.category}
                    </div>
                    <h4 className="mt-0.5 font-display text-[15px] font-bold text-[#1D2533]">
                      {provider.name}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePaymentProvider(provider.id, { enabled: !provider.enabled })
                    }
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                      provider.enabled
                        ? 'bg-[#DCFCE7] text-[#166534]'
                        : 'border border-[#DCE1E8] bg-white text-[#5B6777] hover:border-[#142B6F] hover:text-[#142B6F]'
                    }`}
                  >
                    {provider.enabled ? 'Enabled' : 'Enable'}
                  </button>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-[#5B6777]">
                  {provider.description}
                </p>
              </div>

              {provider.enabled && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8ECF2] pt-3">
                  <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#333F4F]">
                    <input
                      type="checkbox"
                      checked={provider.autoMatchEft}
                      onChange={(e) =>
                        onUpdatePaymentProvider(provider.id, {
                          autoMatchEft: e.target.checked,
                        })
                      }
                      className="h-3.5 w-3.5 accent-[#142B6F]"
                    />
                    <span>Auto-match deposits</span>
                  </label>
                  <div className="flex items-center gap-1.5 text-[12px] text-[#5B6777]">
                    <span>Ref:</span>
                    <input
                      type="text"
                      value={provider.referencePrefix}
                      onChange={(e) =>
                        onUpdatePaymentProvider(provider.id, {
                          referencePrefix: e.target.value,
                        })
                      }
                      aria-label={`${provider.name} reference prefix`}
                      className="w-24 rounded-lg border border-[#DCE1E8] bg-[#F8F9FB] px-2 py-1 font-mono text-[11.5px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </FoundationCard>
          ))}
        </div>
      </div>
    </div>
  );
}
