import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Check, Loader2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { createSafeId, VALIDATION_RULES } from '../data/catalog';

export interface WaitlistRecord {
  id: string;
  uid: string;
  fullName: string;
  email: string;
  neighbourhood: string;
  roastPreference: 'Filter Light' | 'Balanced Medium' | 'South Indian Espresso' | 'Decaf & Botanical';
  grindStyle: 'Whole Bean' | 'Pour Over' | 'South Indian Filter' | 'Espresso';
  cadence: 'Weekly' | 'Fortnightly' | 'Monthly';
  notes: string;
  status: 'waitlisted' | 'invited' | 'cancelled';
}

interface WaitlistSectionProps {
  user: User | null;
  onRequireSignIn: () => Promise<User | null>;
  userWaitlist: WaitlistRecord[];
  onWaitlistCreated: (entry: WaitlistRecord) => void;
}

const ROAST_OPTIONS: WaitlistRecord['roastPreference'][] = [
  'Filter Light',
  'Balanced Medium',
  'South Indian Espresso',
  'Decaf & Botanical',
];

const GRIND_OPTIONS: WaitlistRecord['grindStyle'][] = [
  'Whole Bean',
  'Pour Over',
  'South Indian Filter',
  'Espresso',
];

const CADENCE_OPTIONS: WaitlistRecord['cadence'][] = [
  'Weekly',
  'Fortnightly',
  'Monthly',
];

export function WaitlistSection({
  user,
  onRequireSignIn,
  userWaitlist,
  onWaitlistCreated,
}: WaitlistSectionProps) {
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');

  useEffect(() => {
    if (user?.displayName) setFullName((prev) => prev || user.displayName || '');
    if (user?.email) setEmail((prev) => prev || user.email || '');
  }, [user?.displayName, user?.email]);
  const [neighbourhood, setNeighbourhood] = useState('');
  const [roastPreference, setRoastPreference] =
    useState<WaitlistRecord['roastPreference']>('Filter Light');
  const [grindStyle, setGrindStyle] = useState<WaitlistRecord['grindStyle']>('Whole Bean');
  const [cadence, setCadence] = useState<WaitlistRecord['cadence']>('Fortnightly');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmationId, setConfirmationId] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = (fullName || user?.displayName || '').trim().slice(0, VALIDATION_RULES.limits.fullNameMax);
    const cleanEmail = (email || user?.email || '').trim().slice(0, VALIDATION_RULES.limits.emailMax);
    const cleanNeighbourhood = neighbourhood.trim().slice(0, VALIDATION_RULES.limits.neighbourhoodMax);
    const cleanNotes = notes.trim().slice(0, VALIDATION_RULES.limits.notesMax);

    if (cleanName.length < VALIDATION_RULES.limits.fullNameMin) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!VALIDATION_RULES.emailPattern.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (cleanNeighbourhood.length < VALIDATION_RULES.limits.neighbourhoodMin) {
      setErrorMsg('Please share your neighbourhood or city (e.g., Indiranagar, Bengaluru).');
      return;
    }

    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await onRequireSignIn();
        if (!activeUser) {
          setErrorMsg('Google sign-in is required to save your waitlist spot securely.');
          setSubmitting(false);
          return;
        }
      }

      const entryId = createSafeId('wl');
      const payload = {
        uid: activeUser.uid,
        fullName: cleanName,
        email: cleanEmail,
        neighbourhood: cleanNeighbourhood,
        roastPreference,
        grindStyle,
        cadence,
        notes: cleanNotes,
        status: 'waitlisted' as const,
        createdAt: serverTimestamp(),
      };

      const entryRef = doc(collection(db, 'waitlist_entries'), entryId);
      try {
        await setDoc(entryRef, payload);
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.CREATE, `waitlist_entries/${entryId}`);
      }

      onWaitlistCreated({
        id: entryId,
        uid: activeUser.uid,
        fullName: cleanName,
        email: cleanEmail,
        neighbourhood: cleanNeighbourhood,
        roastPreference,
        grindStyle,
        cadence,
        notes: cleanNotes,
        status: 'waitlisted',
      });

      setConfirmationId(entryId);
      setNeighbourhood('');
      setNotes('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete waitlist signup.';
      setErrorMsg(msg.startsWith('{') ? 'Could not save waitlist signup due to a permission check.' : msg);
    } finally {
      setSubmitting(false);
    }
  };

  const activeEntry = userWaitlist.find((w) => w.status !== 'cancelled');

  return (
    <section id="waitlist" className="border-t border-[#e4e0d8] bg-[#f6f4ef]">
      <div className="max-w-[1200px] mx-auto px-6 py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 space-y-6">
          <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
            01. Founding Subscription Launch
          </p>
          <h2 className="font-display text-3xl lg:text-4xl font-medium tracking-tight text-[#121212] leading-tight">
            Small-batch roasts, delivered whilst still resting.
          </h2>
          <p className="text-[15px] text-[#4a443c] leading-relaxed">
            Our Indiranagar drum roaster opens its inaugural neighbourhood allocation in January.
            Founding members receive priority dispatch every Tuesday morning, custom grind calibration,
            and complimentary access to our bespoke sleeve studio.
          </p>

          <div className="pt-4 border-t border-[#e4e0d8] space-y-3 text-sm text-[#4a443c]">
            <div className="flex justify-between gap-4">
              <span>Inaugural Allocation</span>
              <span className="font-mono-tabular text-[#121212]">200 Households</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>Subscription Rate</span>
              <span className="font-mono-tabular text-[#121212]">From ₹1,499 / month</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>Dispatch Schedule</span>
              <span className="font-mono-tabular text-[#121212]">Tuesdays · Zero-plastic mailers</span>
            </div>
          </div>

          {activeEntry && (
            <div className="p-4 border border-[#d6d0c4] bg-[#fbfbfb] space-y-1.5">
              <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#3d4d3e]">
                Saved Waitlist Reservation
              </p>
              <p className="text-sm font-medium text-[#121212]">
                {activeEntry.fullName} · {activeEntry.neighbourhood}
              </p>
              <p className="text-xs text-[#5c5346]">
                {activeEntry.roastPreference} · {activeEntry.grindStyle} · {activeEntry.cadence}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-[#fbfbfb] border border-[#e4e0d8] p-8 lg:p-10">
          {confirmationId ? (
            <div className="py-6 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-wider text-[#3d4d3e]">
                <Check className="w-4 h-4" />
                <span>Reservation Recorded</span>
              </div>
              <h3 className="font-display text-2xl font-medium text-[#121212]">
                You are on the founding roastery waitlist.
              </h3>
              <p className="text-sm text-[#4a443c] leading-relaxed">
                Your allocation preferences have been saved under reference{' '}
                <span className="font-mono-tabular text-[#121212]">{confirmationId}</span>. We will notify
                you before your first Tuesday roast batch opens.
              </p>
              <button
                type="button"
                onClick={() => setConfirmationId(null)}
                className="px-5 py-2.5 border border-[#121212] text-xs font-medium text-[#121212] hover:bg-[#121212] hover:text-[#fbfbfb] transition-colors cursor-pointer"
              >
                Add Another Household Preference
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#ece8df]">
                <h3 className="font-display text-xl font-medium text-[#121212]">
                  Reserve Your Waitlist Allocation
                </h3>
                <span className="text-xs text-[#6e6559]">
                  {user ? `Signed in as ${user.email}` : 'Google sign-in requested on submit'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="wl-name" className="block text-xs font-medium text-[#3b3731] mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="wl-name"
                    type="text"
                    required
                    maxLength={VALIDATION_RULES.limits.fullNameMax}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ananya Rao"
                    className="w-full px-3.5 py-2.5 bg-[#fbfbfb] border border-[#d6d0c4] text-sm text-[#121212] placeholder:text-[#9c9488] focus:outline-none focus:border-[#121212]"
                  />
                </div>
                <div>
                  <label htmlFor="wl-email" className="block text-xs font-medium text-[#3b3731] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="wl-email"
                    type="email"
                    required
                    maxLength={VALIDATION_RULES.limits.emailMax}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ananya@example.in"
                    className="w-full px-3.5 py-2.5 bg-[#fbfbfb] border border-[#d6d0c4] text-sm text-[#121212] placeholder:text-[#9c9488] focus:outline-none focus:border-[#121212]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="wl-neighbourhood" className="block text-xs font-medium text-[#3b3731] mb-1.5">
                    Neighbourhood &amp; City
                  </label>
                  <input
                    id="wl-neighbourhood"
                    type="text"
                    required
                    maxLength={VALIDATION_RULES.limits.neighbourhoodMax}
                    value={neighbourhood}
                    onChange={(e) => setNeighbourhood(e.target.value)}
                    placeholder="Indiranagar, Bengaluru"
                    className="w-full px-3.5 py-2.5 bg-[#fbfbfb] border border-[#d6d0c4] text-sm text-[#121212] placeholder:text-[#9c9488] focus:outline-none focus:border-[#121212]"
                  />
                </div>
                <div>
                  <label htmlFor="wl-cadence" className="block text-xs font-medium text-[#3b3731] mb-1.5">
                    Delivery Cadence
                  </label>
                  <select
                    id="wl-cadence"
                    value={cadence}
                    onChange={(e) => setCadence(e.target.value as WaitlistRecord['cadence'])}
                    className="w-full px-3.5 py-2.5 bg-[#fbfbfb] border border-[#d6d0c4] text-sm text-[#121212] focus:outline-none focus:border-[#121212]"
                  >
                    {CADENCE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="wl-roast" className="block text-xs font-medium text-[#3b3731] mb-1.5">
                    Roast Flavour Profile
                  </label>
                  <select
                    id="wl-roast"
                    value={roastPreference}
                    onChange={(e) =>
                      setRoastPreference(e.target.value as WaitlistRecord['roastPreference'])
                    }
                    className="w-full px-3.5 py-2.5 bg-[#fbfbfb] border border-[#d6d0c4] text-sm text-[#121212] focus:outline-none focus:border-[#121212]"
                  >
                    {ROAST_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="wl-grind" className="block text-xs font-medium text-[#3b3731] mb-1.5">
                    Customised Grind Style
                  </label>
                  <select
                    id="wl-grind"
                    value={grindStyle}
                    onChange={(e) => setGrindStyle(e.target.value as WaitlistRecord['grindStyle'])}
                    className="w-full px-3.5 py-2.5 bg-[#fbfbfb] border border-[#d6d0c4] text-sm text-[#121212] focus:outline-none focus:border-[#121212]"
                  >
                    {GRIND_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="wl-notes" className="block text-xs font-medium text-[#3b3731] mb-1.5">
                  Brewing Notes (Optional)
                </label>
                <input
                  id="wl-notes"
                  type="text"
                  maxLength={VALIDATION_RULES.limits.notesMax}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="V60 paper filter, prefer washed estates with gentle acidity"
                  className="w-full px-3.5 py-2.5 bg-[#fbfbfb] border border-[#d6d0c4] text-sm text-[#121212] placeholder:text-[#9c9488] focus:outline-none focus:border-[#121212]"
                />
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs text-[#8f2d24] bg-[#fbf0ee] border border-[#e8c6c1] px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-7 py-3 bg-[#121212] text-[#fbfbfb] text-sm font-medium hover:bg-[#2c2a26] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{submitting ? 'Saving Reservation...' : 'Join Roastery Waitlist'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
