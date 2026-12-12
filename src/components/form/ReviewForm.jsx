import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { User, Building2, BriefcaseMedical, Loader2, Send, Star, ShieldAlert } from 'lucide-react';
import { validateReview, LIMITS } from '../../../shared/validation.js';
import { TextField, TextArea, Checkbox, Honeypot, ServerError, FormSuccess, FieldError } from './Fields.jsx';
import useFormSubmit from './useFormSubmit.js';
import Button from '../ui/Button.jsx';

const initial = { name: '', practiceName: '', role: '', rating: 0, message: '', publishConsent: false, website: '' };
const ratingWords = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** Leave a Review page. Reviews are saved for approval; nothing is published automatically. */
export default function ReviewForm() {
  const f = useFormSubmit({ formType: 'review', initial, validate: validateReview, endpoint: '/api/reviews/submit' });
  const { data, set, blur, err, submitting } = f;
  const field = (name) => ({ name, value: data[name], onChange: set(name), onBlur: blur(name), error: err(name) });

  return (
    <div>
      <div ref={f.formRef} className="relative scroll-mt-28 overflow-hidden rounded-[2rem] border border-mist-200 bg-white shadow-lift">
        <div aria-hidden className="h-1.5 bg-gradient-to-r from-royal-700 via-royal-500 to-royal-300" />
        <AnimatePresence mode="wait" initial={false}>
          {f.status === 'success' ? (
            <FormSuccess
              key="ok"
              title="Thank you!"
              text="Your review will appear after approval."
              onReset={() => f.reset()}
              resetLabel="Leave another review"
            />
          ) : (
            <motion.form key="form" noValidate onSubmit={(e) => f.submit(e)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -10 }} className="p-6 sm:p-10" aria-busy={submitting}>
              <header className="mb-8">
                <h2 className="text-2xl font-bold sm:text-3xl">Leave a review</h2>
                <p className="mt-2 text-mist-500">Tell us about your experience working with Billwise LLC.</p>
              </header>

              <fieldset disabled={submitting} className="space-y-5">
                <TextField {...field('name')} label="Name" required icon={User} autoComplete="name" placeholder="Jane Smith" maxLength={LIMITS.fullName} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField {...field('practiceName')} label="Practice Name" icon={Building2} autoComplete="organization" placeholder="Practice, clinic or hospital" maxLength={LIMITS.company} />
                  <TextField {...field('role')} label="Role" icon={BriefcaseMedical} autoComplete="organization-title" placeholder="e.g. Practice Manager, Physician" maxLength={LIMITS.role} />
                </div>

                <StarRating value={data.rating} onChange={set('rating')} error={err('rating')} />

                <TextArea {...field('message')} required short label="Your Review" max={LIMITS.reviewMessage} placeholder={`What was it like working with us? (at least ${LIMITS.reviewMessageMin} characters)`} />

                <Honeypot value={data.website} onChange={set('website')} />

                <Checkbox name="publishConsent" checked={data.publishConsent} onChange={set('publishConsent')} error={err('publishConsent')}>
                  I agree my name and review may be published on this website.
                </Checkbox>

                <ServerError show={f.status === 'error'} message={f.serverError} />

                <div className="flex flex-col items-start justify-between gap-5 border-t border-mist-200 pt-6 sm:flex-row sm:items-center">
                  <p className="text-sm text-mist-500">
                    Need help with something? <Link to="/contact" className="font-semibold text-royal-700 underline underline-offset-4">Contact us</Link>
                  </p>
                  <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                    {submitting ? (<><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Sending…</>) : (<>Submit Review <Send className="h-4 w-4" aria-hidden /></>)}
                  </Button>
                </div>
                <p className="sr-only" aria-live="polite">{submitting ? 'Sending your review' : ''}</p>
              </fieldset>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
      <p className="mt-4 flex items-start gap-2 px-2 text-sm text-mist-500">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-royal-600" aria-hidden />
        Please don't include any patient names or health information.
      </p>
    </div>
  );
}

/** 1-5 star picker built on native radio buttons (arrow keys work). */
function StarRating({ value, onChange, error }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset data-invalid={!!error} tabIndex={-1} className="focus:outline-none">
      <legend className="mb-2 text-sm font-semibold text-navy-900">Rating<span className="ml-0.5 text-royal-600" aria-hidden> *</span></legend>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} onMouseEnter={() => setHover(n)} className="cursor-pointer rounded-lg p-1 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-royal-500">
              <input type="radio" name="rating" value={n} checked={value === n} onChange={() => onChange(n)} aria-describedby={error ? 'f-rating-err' : undefined} className="sr-only" />
              <span className="sr-only">{n} star{n > 1 ? 's' : ''}, {ratingWords[n]}</span>
              <Star aria-hidden className={`h-8 w-8 transition-all duration-150 ${n <= shown ? 'scale-105 fill-amber-400 text-amber-400' : error ? 'text-red-300' : 'text-mist-300'}`} />
            </label>
          ))}
        </div>
        <span className="text-sm font-medium text-mist-500" aria-hidden>{shown ? ratingWords[shown] : 'Choose a rating'}</span>
      </div>
      <FieldError id="f-rating-err" error={error} />
    </fieldset>
  );
}
