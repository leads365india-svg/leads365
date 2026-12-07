/**
 * LEADS365.IN — 15-Day Free Trial Signup Handler
 * Handles client-side validation, honeypot inclusion, backend API submission,
 * error surfacing, and single-use handoff redirect to Leads365 CRM.
 */

const IS_LOCAL_TRIAL_ENV =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.protocol === 'file:';

const API_BASE_URL =
  (window.LEADS365_TRIAL_CONFIG && window.LEADS365_TRIAL_CONFIG.API_BASE_URL) ||
  (IS_LOCAL_TRIAL_ENV
    ? 'http://localhost:5000'
    : 'https://leadmanagementsystem-ji6g.onrender.com');

const CRM_APP_URL =
  (window.LEADS365_TRIAL_CONFIG && window.LEADS365_TRIAL_CONFIG.CRM_APP_URL) ||
  (IS_LOCAL_TRIAL_ENV ? 'http://localhost:3000' : 'https://crm.leads365.in');

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('leads365TrialForm');
  const errorBanner = document.getElementById('trialFormError');
  const successBanner = document.getElementById('trialFormSuccess');
  const submitBtn = document.getElementById('trialSubmitBtn');
  const passwordInput = document.getElementById('trial-password');
  const passwordToggleBtn = document.getElementById('trialPasswordToggle');
  const loginLink = document.getElementById('trialCrmLoginLink');

  if (loginLink) {
    loginLink.href = `${CRM_APP_URL.replace(/\/+$/, '')}/portal/login`;
  }

  if (passwordToggleBtn && passwordInput) {
    passwordToggleBtn.addEventListener('click', () => {
      const isCurrentlyHidden = passwordInput.type === 'password';
      passwordInput.type = isCurrentlyHidden ? 'text' : 'password';
      passwordToggleBtn.setAttribute('aria-pressed', isCurrentlyHidden ? 'true' : 'false');
      passwordToggleBtn.setAttribute(
        'aria-label',
        isCurrentlyHidden ? 'Hide password' : 'Show password'
      );
    });
  }

  if (!form) return;

  const fieldNames = ['name', 'companyName', 'phone', 'email', 'password'];
  const fields = {};
  fieldNames.forEach((fieldName) => {
    const input = form.querySelector(`[name="${fieldName}"]`);
    if (input) {
      fields[fieldName] = input;
      input.addEventListener('input', () => {
        input.classList.remove('is-invalid');
        hideBanner(errorBanner);
      });
    }
  });

  function showBanner(el, message) {
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
  }

  function hideBanner(el) {
    if (!el) return;
    el.textContent = '';
    el.classList.remove('is-visible');
  }

  function clearInvalidStates() {
    Object.values(fields).forEach((input) => input.classList.remove('is-invalid'));
  }

  function markFieldInvalid(fieldKey, message) {
    clearInvalidStates();
    const target = fields[fieldKey];
    if (target) {
      target.classList.add('is-invalid');
      target.focus();
    }
    showBanner(errorBanner, message);
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(email);
  }

  function extractPhoneDigits(phone) {
    const rawDigits = String(phone || '').replace(/\D/g, '');
    let canonicalDigits = rawDigits;
    if (canonicalDigits.startsWith('91') && canonicalDigits.length === 12) {
      canonicalDigits = canonicalDigits.slice(2);
    } else if (canonicalDigits.startsWith('0') && canonicalDigits.length > 10) {
      canonicalDigits = canonicalDigits.replace(/^0+/, '');
    }
    return { rawDigits, canonicalDigits };
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideBanner(errorBanner);
    hideBanner(successBanner);
    clearInvalidStates();

    const name = fields.name ? fields.name.value.trim() : '';
    const companyName = fields.companyName ? fields.companyName.value.trim() : '';
    const phone = fields.phone ? fields.phone.value.trim() : '';
    const email = fields.email ? fields.email.value.trim() : '';
    const password = fields.password ? fields.password.value : '';
    const honeypotInput = form.querySelector('[name="website"]');
    const website = honeypotInput ? honeypotInput.value : '';

    if (!name || name.length < 2) {
      markFieldInvalid('name', 'Please enter your full name (at least 2 characters).');
      return;
    }

    if (!companyName || companyName.length < 2) {
      markFieldInvalid(
        'companyName',
        'Please enter your company or business name (at least 2 characters).'
      );
      return;
    }

    const { rawDigits, canonicalDigits } = extractPhoneDigits(phone);
    if (!phone || canonicalDigits.length < 10 || rawDigits.length > 15) {
      markFieldInvalid(
        'phone',
        'Please enter a valid 10+ digit mobile number (with or without country code).'
      );
      return;
    }

    if (!email || !isValidEmail(email)) {
      markFieldInvalid('email', 'Please enter a valid work email address.');
      return;
    }

    if (!password || password.length < 8) {
      markFieldInvalid('password', 'Password must be at least 8 characters long.');
      return;
    }

    const originalButtonText = submitBtn ? submitBtn.textContent : 'Start 15-Day Free Trial';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.setAttribute('aria-busy', 'true');
      submitBtn.textContent = 'Creating your 15-day trial...';
    }

    try {
      const apiBase = API_BASE_URL.replace(/\/+$/, '');
      const response = await fetch(`${apiBase}/api/auth/trial-signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name,
          companyName,
          phone,
          email,
          password,
          website,
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok || !payload.success) {
        const errorCode = payload.code || '';
        const serverMessage =
          payload.error ||
          payload.message ||
          'Unable to create your free trial right now. Please review your details and try again.';

        if (errorCode === 'EMAIL_EXISTS') {
          markFieldInvalid('email', serverMessage);
        } else if (errorCode === 'PHONE_EXISTS') {
          markFieldInvalid('phone', serverMessage);
        } else if (errorCode === 'INVALID_NAME') {
          markFieldInvalid('name', serverMessage);
        } else if (errorCode === 'INVALID_COMPANY_NAME') {
          markFieldInvalid('companyName', serverMessage);
        } else if (errorCode === 'INVALID_PHONE') {
          markFieldInvalid('phone', serverMessage);
        } else if (errorCode === 'INVALID_EMAIL') {
          markFieldInvalid('email', serverMessage);
        } else if (errorCode === 'WEAK_PASSWORD') {
          markFieldInvalid('password', serverMessage);
        } else {
          showBanner(errorBanner, serverMessage);
        }

        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
          submitBtn.textContent = originalButtonText;
        }
        return;
      }

      const handoffCode = payload.data && payload.data.handoffCode ? payload.data.handoffCode : '';
      showBanner(
        successBanner,
        'Your 15-day trial workspace is ready! Redirecting you to Leads365 CRM...'
      );

      const appBase = CRM_APP_URL.replace(/\/+$/, '');
      const redirectUrl = handoffCode
        ? `${appBase}/trial-welcome?code=${encodeURIComponent(handoffCode)}`
        : `${appBase}/portal/login`;

      window.location.assign(redirectUrl);
    } catch (_networkErr) {
      showBanner(
        errorBanner,
        'Network error while connecting to Leads365 servers. Please check your internet connection and try again.'
      );
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.removeAttribute('aria-busy');
        submitBtn.textContent = originalButtonText;
      }
    }
  });
});
