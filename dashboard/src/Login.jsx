import { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from './firebase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setErrorText('');

    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) {
      const code = error?.code || '';
      const invalidCredential =
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email';

      setErrorText(invalidCredential ? 'Invalid credentials.' : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-shell">
      <style>{`
        .login-shell {
          min-height: 100vh;
          display: grid;
          place-items: center;
          padding: 1rem;
          background:
            radial-gradient(900px 420px at 95% -10%, rgba(34, 197, 94, 0.12), transparent),
            radial-gradient(760px 380px at -10% 110%, rgba(56, 189, 248, 0.12), transparent),
            linear-gradient(170deg, #050d16 0%, #0a1a2a 60%, #0b2234 100%);
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          color: #e7f1ff;
        }

        .login-card {
          width: min(420px, 100%);
          background: rgba(10, 23, 37, 0.9);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 16px;
          padding: 1.25rem 1.2rem;
          box-shadow: 0 18px 44px rgba(0, 0, 0, 0.38);
          backdrop-filter: blur(6px);
        }

        .login-title {
          margin: 0;
          font-size: 1.25rem;
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }

        .login-subtitle {
          margin: 0.45rem 0 1rem;
          color: #9eb5ce;
          font-size: 0.92rem;
        }

        .field-wrap {
          margin-bottom: 0.82rem;
        }

        .field-label {
          display: block;
          margin-bottom: 0.4rem;
          font-size: 0.78rem;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #a6bed8;
          font-weight: 700;
        }

        .field-input {
          width: 100%;
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 10px;
          background: rgba(6, 15, 25, 0.86);
          color: #f4f8ff;
          padding: 0.66rem 0.72rem;
          outline: none;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .field-input:focus {
          border-color: #38bdf8;
          box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.2);
        }

        .login-error {
          border: 1px solid rgba(239, 68, 68, 0.38);
          background: rgba(127, 29, 29, 0.26);
          border-radius: 10px;
          color: #fecaca;
          font-size: 0.84rem;
          padding: 0.62rem;
          margin-bottom: 0.75rem;
        }

        .login-button {
          width: 100%;
          border: 0;
          border-radius: 10px;
          padding: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.03em;
          color: #04101a;
          background: linear-gradient(90deg, #34d399, #22c55e);
          cursor: pointer;
          transition: transform 0.14s ease, filter 0.2s ease;
        }

        .login-button:hover:not(:disabled) {
          filter: brightness(1.05);
          transform: translateY(-1px);
        }

        .login-button:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
      `}</style>

      <form className="login-card" onSubmit={handleSubmit}>
        <h1 className="login-title">Sovereign Access</h1>
        <p className="login-subtitle">Authenticate to open the Sovereign Command Center.</p>

        <label className="field-wrap">
          <span className="field-label">Email</span>
          <input
            className="field-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>

        <label className="field-wrap">
          <span className="field-label">Password</span>
          <input
            className="field-input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>

        {errorText ? <div className="login-error">{errorText}</div> : null}

        <button className="login-button" type="submit" disabled={submitting}>
          {submitting ? 'Authenticating...' : 'Enter Command Center'}
        </button>
      </form>
    </main>
  );
}
