import { lazy, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { sendContactMessage } from '../lib/sendContactMessage';
import SceneDecoration from './SceneDecoration';
import styles from './NotebookSections.module.css';

const TimeRipplePortal = lazy(() => import('./TimeRipplePortal'));
const emptyDraft = { name: '', email: '', message: '' };
const subscribeToHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
const deliveryTimeoutMs = 15_000;
const notices = {
  sent: 'Thank you. I will get back to you as soon as possible',
  rejected: 'The email service declined your message. Your draft is here if you want to try again later.',
  unconfirmed: 'Delivery could not be confirmed. Your draft is here. Sending again may deliver a second copy.',
};

function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Name is required';
  if (!form.email.trim()) errors.email = 'Email is required';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Please enter a valid email';
  if (!form.message.trim()) errors.message = 'Message is required';
  return errors;
}

export default function Contact() {
  // Static HTML has no mail handler. Enable submission only once the client owns it.
  const hydrated = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);
  const [form, setForm] = useState(emptyDraft);
  const [errors, setErrors] = useState({});
  const [delivery, setDelivery] = useState('idle');
  const inFlight = useRef(null);
  const submitButton = useRef(null);
  const loading = delivery === 'sending';

  useEffect(() => () => {
    inFlight.current?.abort();
    inFlight.current = null;
  }, []);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((draft) => ({ ...draft, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: undefined }));
    if (delivery === 'sent') setDelivery('idle');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    const invalidFields = validate(form);
    setErrors(invalidFields);
    const [firstInvalid] = Object.keys(invalidFields);
    if (firstInvalid) {
      setDelivery('idle');
      event.currentTarget.elements.namedItem(firstInvalid)?.focus();
      return;
    }

    // Lock synchronously so two submit events cannot start two deliveries in one render.
    const request = new AbortController();
    inFlight.current = request;
    setDelivery('sending');
    const timeout = setTimeout(() => request.abort(), deliveryTimeoutMs);
    try {
      const result = await sendContactMessage(form, request.signal);
      if (inFlight.current !== request) return;
      if (result === 'sent') setForm(emptyDraft);
      setDelivery(result);
    } catch {
      // Aborting stops the browser's wait. The provider may already have accepted the message.
      if (inFlight.current === request) setDelivery('unconfirmed');
    } finally {
      clearTimeout(timeout);
      if (inFlight.current === request) inFlight.current = null;
    }
  }

  return (
    <section id="contact" aria-labelledby="contact-heading" className={styles.section}>
      <div className={styles.content}>
        <h2 id="contact-heading" className={styles.heading}>Get in touch</h2>
        <div className={styles.contactSpread}>
          <form className={styles.form} method="post" onSubmit={handleSubmit} noValidate aria-busy={loading}>
            <noscript>
              <p className={styles.copy}>
                Enable JavaScript to send a message through this form, or{' '}
                <a className={styles.textLink} href="https://www.linkedin.com/in/mohammed-shoaib-dev/">contact me on LinkedIn</a>.
              </p>
            </noscript>
            <div className={styles.fields}>
              <div className={styles.field}>
                <label htmlFor="contact-name">Your Name</label>
                <input
                  id="contact-name" name="name" autoComplete="name" placeholder="What is your name"
                  value={form.name} onChange={updateField} readOnly={loading} required
                  aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'name-error' : undefined}
                />
                {errors.name && <p id="name-error" className={styles.error}>{errors.name}</p>}
              </div>
              <div className={styles.field}>
                <label htmlFor="contact-email">Your Email</label>
                <input
                  id="contact-email" type="email" name="email" autoComplete="email" placeholder="What is your email"
                  value={form.email} onChange={updateField} readOnly={loading} required
                  aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined}
                />
                {errors.email && <p id="email-error" className={styles.error}>{errors.email}</p>}
              </div>
            </div>
            <div className={styles.field}>
              <label htmlFor="contact-message">Your Message</label>
              <textarea
                id="contact-message" name="message" rows={5} placeholder="What would you like to say"
                value={form.message} onChange={updateField} readOnly={loading} required
                aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'message-error' : undefined}
              />
              {errors.message && <p id="message-error" className={styles.error}>{errors.message}</p>}
            </div>
            <div className={styles.formActions}>
              <button ref={submitButton} type="submit" disabled={!hydrated || loading} className={styles.submit}>
                {loading ? 'Sending...' : 'Send Message'}
              </button>
            </div>
            {notices[delivery] && (
              <div className={styles.notice} data-type={delivery === 'sent' ? 'success' : 'error'}>
                <div>
                  <p role={delivery === 'sent' ? 'status' : 'alert'}>{notices[delivery]}</p>
                  {delivery !== 'sent' && (
                    <a className={styles.textLink} href="https://www.linkedin.com/in/mohammed-shoaib-dev/">Contact me on LinkedIn</a>
                  )}
                </div>
                <button type="button" aria-label="Dismiss message" onClick={() => {
                  setDelivery('idle');
                  submitButton.current.focus();
                }}>Dismiss</button>
              </div>
            )}
          </form>
          <SceneDecoration desktopOnly interactive className={`${styles.illustration} ${styles.portalIllustration}`}>
            <TimeRipplePortal className={styles.scene} />
          </SceneDecoration>
        </div>
      </div>
    </section>
  );
}
