import React, { useEffect, useRef, useState } from 'react';
import { CloudCheck, HardDrive, SignOut, UserCircle, X, ArrowsClockwise } from '@phosphor-icons/react';

export function ProfileModal({
  user,
  cloud,
  dbConnected,
  config,
  vaultCount,
  onClose,
  onAuth,
  onSyncVault,
  onUseLocalOnly,
}) {
  const dialogRef = useRef(null);
  const niches = config?.niches?.length
    ? config.niches
    : [
        { value: 'ai_ml', label: 'AI & Machine Learning' },
        { value: 'bio_compbio', label: 'Bio & Computational Medicine' },
        { value: 'systems_sec_robotics', label: 'Systems, Security & Robotics' },
        { value: 'general_stem', label: 'General STEM' },
      ];
  const venues = config?.venues?.length
    ? config.venues
    : [
        { value: 'neurips', label: 'NeurIPS' },
        { value: 'ieee', label: 'IEEE Conference' },
        { value: 'acm', label: 'ACM SIGCONF' },
        { value: 'nature_imrad', label: 'Nature (IMRaD)' },
      ];

  const [tab, setTab] = useState('login');
  const [email, setEmail] = useState(user?.email || '');
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [password, setPassword] = useState('');
  const [defaultNiche, setDefaultNiche] = useState(user?.default_niche || niches[0].value);
  const [defaultVenue, setDefaultVenue] = useState(user?.default_venue || venues[0].value);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dlg = dialogRef.current;
    document.body.classList.add('modal-open');
    if (dlg && !dlg.open) dlg.showModal();
    return () => {
      document.body.classList.remove('modal-open');
      if (dlg?.open) dlg.close();
    };
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (user) {
        await onAuth({
          action: 'profile',
          display_name: displayName,
          default_niche: defaultNiche,
          default_venue: defaultVenue,
        });
      } else {
        await onAuth({
          action: tab,
          email,
          password,
          display_name: displayName,
          default_niche: defaultNiche,
          default_venue: defaultVenue,
        });
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed');
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === dialogRef.current && onClose()}
      aria-labelledby="profile-dlg-title"
      className="hyer-dialog fade-group w-[calc(100%-2rem)] max-w-lg"
    >
      <div className="flex flex-col gap-5 p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="hyer-highlight rf-eyebrow">
              {dbConnected ? 'Neon Postgres Cloud · Free Tier' : cloud ? 'Browser Vault' : 'Local Disk + Profile'}
            </span>
            <h2 id="profile-dlg-title" className="font-display mt-3 text-2xl font-bold text-[var(--rf-ink)]">
              {user ? `Profile · ${user.display_name}` : 'Sign in or create a free profile'}
            </h2>
            <p className="mt-1 text-sm text-[var(--rf-muted)]">
              {dbConnected
                ? 'Save your research gaps, notes, checklists, run history, and LaTeX papers in Neon Postgres across any device.'
                : 'Save projects locally in your browser/disk profile without any cloud account.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--rf-ice)] text-[var(--rf-ink)] hover:bg-[var(--rf-sky-soft)]"
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        {!user && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('login')}
              className={tab === 'login' ? 'hyer-pill-dark' : 'hyer-pill-outline'}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setTab('register')}
              className={tab === 'register' ? 'hyer-pill-dark' : 'hyer-pill-outline'}
            >
              Create free account
            </button>
          </div>
        )}

        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {(user || tab === 'register') && (
            <div>
              <label htmlFor="prof-name" className="mb-1.5 block text-sm font-bold text-[var(--rf-ink)]">
                Display name
              </label>
              <input
                id="prof-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Vivek"
                className="rf-field"
              />
            </div>
          )}

          {!user && (
            <>
              <div>
                <label htmlFor="prof-email" className="mb-1.5 block text-sm font-bold text-[var(--rf-ink)]">
                  Email
                </label>
                <input
                  id="prof-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="rf-field"
                />
              </div>
              <div>
                <label htmlFor="prof-pw" className="mb-1.5 block text-sm font-bold text-[var(--rf-ink)]">
                  Password
                </label>
                <input
                  id="prof-pw"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="rf-field"
                />
              </div>
            </>
          )}

          {(user || tab === 'register') && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-niche" className="mb-1.5 block text-xs font-bold text-[var(--rf-ink)]">
                  Default STEM niche
                </label>
                <select
                  id="prof-niche"
                  value={defaultNiche}
                  onChange={(e) => setDefaultNiche(e.target.value)}
                  className="rf-field"
                >
                  {niches.map((n) => (
                    <option key={n.value} value={n.value}>
                      {n.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prof-venue" className="mb-1.5 block text-xs font-bold text-[var(--rf-ink)]">
                  Default venue
                </label>
                <select
                  id="prof-venue"
                  value={defaultVenue}
                  onChange={(e) => setDefaultVenue(e.target.value)}
                  className="rf-field"
                >
                  {venues.map((v) => (
                    <option key={v.value} value={v.value}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {error && <p className="text-sm font-bold text-[var(--rf-cobalt)]">Action needed: {error}</p>}

          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            {user ? (
              <div className="flex flex-wrap gap-2">
                {dbConnected && vaultCount > 0 && (
                  <button
                    type="button"
                    onClick={onSyncVault}
                    className="hyer-pill-outline"
                  >
                    <ArrowsClockwise size={15} weight="bold" />
                    <span>Sync local ({vaultCount})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await onAuth({ action: 'logout' });
                    onClose();
                  }}
                  className="hyer-pill-outline"
                >
                  <SignOut size={15} weight="bold" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onUseLocalOnly();
                  onClose();
                }}
                className="hyer-pill-outline"
              >
                <HardDrive size={15} weight="bold" />
                <span>Use browser storage</span>
              </button>
            )}

            <button type="submit" disabled={submitting} className="hyer-pill-dark hyer-pill-lg">
              {dbConnected ? <CloudCheck size={16} weight="bold" /> : <UserCircle size={16} weight="bold" />}
              <span>{submitting ? 'Saving…' : user ? 'Save profile' : tab === 'register' ? 'Create account' : 'Sign in'}</span>
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
