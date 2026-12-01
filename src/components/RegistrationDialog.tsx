import { useRef, useState, type FormEvent } from 'react';
import { submitManualRegistration } from '@/api/http';
import { useTranslations } from '@/lib/useTranslations';
import { fastRegistrationUrl, identityVerificationUrl } from '@/lib/identityVerification';
import { useAuth } from '@/state/AuthContext';
import { Icon } from './Icon';
import './RegistrationDialog.css';

const fields = [
  ['UNAME', 'Username', 'text', 'username'],
  ['UEMAIL', 'Email', 'email', 'email'],
  ['upass', 'Password', 'password', 'new-password'],
  ['R_Name', 'First name', 'text', 'given-name'],
  ['R_SName', 'Last name', 'text', 'family-name'],
  ['R_DBIRTH', 'Date of birth', 'date', 'bday'],
  ['R_ADDR1', 'Street', 'text', 'address-line1'],
  ['UBUILDINGNO', 'Building number', 'text', 'off'],
  ['R_ADDR2', 'City or area', 'text', 'address-level2'],
  ['R_PCODE', 'Postal code', 'text', 'postal-code'],
  ['R_MPHONE', 'Mobile number', 'tel', 'tel'],
  ['R_PHONE', 'Landline (optional)', 'tel', 'off'],
  ['UIDENTITY', 'Identity document number', 'text', 'off'],
  ['UPROMCODE', 'Promo code (optional)', 'text', 'off'],
] as const;

function httpsUrl(value: string | undefined) {
  try {
    const url = new URL(value ?? '');
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* Missing deployment configuration. */ }
}

const helpUrl = httpsUrl(import.meta.env.VITE_REGISTRATION_HELP_URL);

export function RegistrationDialog() {
  const { openAuth, player, restoring } = useAuth();
  const { t } = useTranslations();
  const [view, setView] = useState<'picker' | 'manual' | 'complete'>('picker');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState<{ message: string; translation?: string }>();
  const close = () => { if (!pending.current) openAuth(null); };

  async function startFastRegistration() {
    if (pending.current || restoring) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      window.location.assign(await identityVerificationUrl(fastRegistrationUrl, player?.id));
    } catch (err) {
      setError({ message: err instanceof Error ? err.message : 'Could not start fast registration.' });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const values = new FormData(event.currentTarget);
    const data = Object.fromEntries([...values].map(([key, value]) => [key, String(value)]));
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const result = await submitManualRegistration({
        ...data,
        UIDENTITY_TYPE: Number(data.UIDENTITY_TYPE),
        USENDMAIL: values.has('USENDMAIL') ? 1 : 0,
      });
      if (result.created) setView('complete');
      else setError(result);
    } catch (err) {
      setError({ message: err instanceof Error && 'status' in err ? err.message : 'Could not confirm the registration result.' });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="backdrop center" onClick={close}>
      <section className={view === 'manual' ? 'sheet registration-sheet registration-wide' : 'sheet registration-sheet'}
        role="dialog" aria-modal="true" aria-labelledby="registration-title" onClick={event => event.stopPropagation()}>
        <div className="modal-body">
          <button type="button" className="icon-btn registration-close" disabled={busy} onClick={close} aria-label="Close"><Icon name="close" /></button>
          {view === 'picker' && <>
            <header><h2 id="registration-title">Registration Method</h2><p>Choose how you would like to register.</p></header>
            <div className="registration-fast">
              <div className="registration-fast-heading"><h3>Play with Fast Registration and Verification</h3><span>1 minute</span></div>
              <p>For fast play with registration in seconds</p>
              <span className="registration-art verification-art" role="img" aria-label="Verification, viva.com by gov.gr" />
              <button type="button" className="btn registration-fast-button" disabled={busy || restoring} onClick={startFastRegistration}>
                <span className="registration-art gov-art" />Fast Registration
              </button>
              {error && <div className="alert" role="alert">{error.message}</div>}
            </div>
            <button type="button" className="btn registration-google" disabled><span className="registration-art google-art" />Continue with Google</button>
            <button type="button" className="btn registration-manual" disabled={busy} onClick={() => { setError(undefined); setView('manual'); }}><span className="registration-art envelope-art" />Manual Registration</button>
            <div className="divider">Or</div>
            <div className="registration-login"><strong>Already have an account?</strong><button className="link" onClick={() => openAuth('login')}>Log in</button></div>
            <footer className="registration-footer">
              <span className="registration-art pci-art" role="img" aria-label="PCI DSS" />
              <span><i className="registration-art shield-art" />100% Secure</span>
              <a className="link" href={helpUrl} aria-disabled={!helpUrl}>Need Help?<i className="registration-art help-art" /></a>
            </footer>
          </>}
          {view === 'manual' && <form className="registration-form" onSubmit={submit}>
            <h2 id="registration-title">Manual Registration</h2>
            <fieldset disabled={busy}>
              <div className="registration-fields">
                {fields.map(([name, label, type, autoComplete]) =>
                  <label className="field" key={name}>{label}<input className="input" name={name} type={type}
                    autoComplete={autoComplete} required={name !== 'R_PHONE' && name !== 'UPROMCODE'}
                    maxLength={type === 'password' ? 1024 : 254} /></label>)}
                <label className="field">Gender<select className="input" name="r_gender" defaultValue="" required>
                  <option value="" disabled>Select gender</option><option value="M">Male</option><option value="F">Female</option>
                </select></label>
                <label className="field">Identity document type<select className="input" name="UIDENTITY_TYPE" defaultValue="1">
                  <option value="1">ID card</option><option value="2">Passport</option><option value="3">Other local document</option>
                </select></label>
                <label className="field">Main account currency<select className="input" name="CACC_CURRENCY_CODE" defaultValue="EUR">
                  {['EUR', 'USD', 'BTC', 'ETH'].map(currency => <option key={currency}>{currency}</option>)}
                </select></label>
              </div>
              <label className="registration-consent"><input type="checkbox" name="USENDMAIL" /> Receive my results by email (optional)</label>
              {error && <div className="alert" role="alert">{t(error.translation ?? '', error.message)}</div>}
              <div className="row-actions">
                <button className="btn btn-ghost" type="button" onClick={() => { setError(undefined); setView('picker'); }}>Back</button>
                <button className="btn btn-primary">{busy ? 'Creating account…' : 'Create account'}</button>
              </div>
            </fieldset>
          </form>}
          {view === 'complete' && <div className="registration-form">
            <h2 id="registration-title">Account created</h2>
            <p role="status">Your account is ready. You can now log in.</p>
            <button className="btn btn-primary" onClick={() => openAuth('login')}>Log in</button>
          </div>}
        </div>
      </section>
    </div>
  );
}
