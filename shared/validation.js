/**
 * Validation rules shared by the browser forms and the /api/submit function,
 * so the server enforces exactly what the user sees.
 *
 * Two forms post to /api/submit, told apart by `formType`:
 *   'contact' – Contact page: brief details so our team can reach the person.
 *   'request' – Submit a Request page: billing details about the practice and the issue.
 * The Leave a Review form posts to /api/reviews/submit (validateReview below).
 */
export const LIMITS = {
  fullName: 100,
  company: 150,
  email: 254,
  phone: 30,
  subject: 150,
  description: 5000,
  descriptionMin: 20,
  message: 1000,
  specialty: 100,
  software: 100,
  payers: 300,
  role: 80,
  reviewMessage: 1000,
  reviewMessageMin: 20,
};

export const ATTACHMENT = {
  maxBytes: 3 * 1024 * 1024, // 3 MB (stays under Vercel's 4.5 MB request limit after base64)
  types: {
    'application/pdf': 'pdf',
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'text/csv': 'csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/vnd.ms-excel': 'xls',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/msword': 'doc',
  },
};
export const ATTACHMENT_ACCEPT = '.pdf,.png,.jpg,.jpeg,.csv,.xlsx,.xls,.docx,.doc';

export const FORM_TYPES = ['contact', 'request'];
export const CONTACT_METHODS = ['Email', 'Phone'];
export const URGENCY_LEVELS = ['Low', 'Medium', 'High'];
export const BEST_TIMES = ['Morning', 'Afternoon', 'Anytime'];
export const ORGANIZATION_TYPES = ['Doctor / physician practice', 'Hospital', 'Clinic', 'Other healthcare organization'];
export const PROVIDER_COUNTS = ['1', '2–5', '6–20', '21–50', 'More than 50'];
export const CLAIM_VOLUMES = ['Under 250', '250–1,000', '1,000–5,000', 'More than 5,000', 'Not sure'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+()\d\s.-]{7,30}$/;
const s = (v) => (typeof v === 'string' ? v.trim() : '');

/** Name, organization, email, phone and preferred contact method: used by both forms. */
function checkContactDetails(data, errors, { companyRequired }) {
  const fullName = s(data.fullName);
  if (!fullName) errors.fullName = 'Please enter your full name.';
  else if (fullName.length < 2) errors.fullName = 'Name looks too short.';
  else if (fullName.length > LIMITS.fullName) errors.fullName = `Please keep this under ${LIMITS.fullName} characters.`;

  const company = s(data.company);
  if (!company && companyRequired) errors.company = 'Please enter your practice, clinic or hospital name.';
  else if (company.length > LIMITS.company) errors.company = `Please keep this under ${LIMITS.company} characters.`;

  const email = s(data.email);
  if (!email) errors.email = 'Please enter your email address.';
  else if (email.length > LIMITS.email || !EMAIL_RE.test(email)) errors.email = 'Please enter a valid email address (e.g. name@company.com).';

  const phone = s(data.phone);
  const digits = phone.replace(/\D/g, '');
  if (!phone) errors.phone = 'Please enter your phone number.';
  else if (!PHONE_RE.test(phone) || digits.length < 7 || digits.length > 15) errors.phone = 'Please enter a valid phone number.';

  if (!CONTACT_METHODS.includes(data.contactMethod)) errors.contactMethod = 'Please choose a preferred contact method.';

  return { fullName, company, email, phone, contactMethod: data.contactMethod };
}

function optionalText(data, name, max, errors) {
  const v = s(data[name]);
  if (v.length > max) errors[name] = `Please keep this under ${max} characters.`;
  return v;
}

function optionalChoice(data, name, options, errors) {
  const v = s(data[name]);
  if (v && !options.includes(v)) errors[name] = 'Please choose an option from the list.';
  return v;
}

/** Contact page: brief details so we can get in touch. */
export function validateContact(data) {
  const errors = {};
  const contact = checkContactDetails(data, errors, { companyRequired: false });
  const bestTime = optionalChoice(data, 'bestTime', BEST_TIMES, errors);
  const message = optionalText(data, 'message', LIMITS.message, errors);
  if (!data.consent) errors.consent = 'Please confirm you agree to be contacted.';

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    clean: { formType: 'contact', ...contact, company: contact.company || 'Not specified', bestTime: bestTime || 'Anytime', message },
  };
}

// Links are the usual sign of review spam.
const LINK_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|xyz|top|ru|info|biz|io|co|ly|me|shop|site|online)\b)/i;

/** Leave a Review page: name, optional practice and role, 1-5 stars, message and publishing consent. */
export function validateReview(data) {
  const errors = {};

  const name = s(data.name);
  if (!name) errors.name = 'Please enter your name.';
  else if (name.length < 2) errors.name = 'Name looks too short.';
  else if (name.length > LIMITS.fullName) errors.name = `Please keep this under ${LIMITS.fullName} characters.`;
  else if (LINK_RE.test(name)) errors.name = 'Please enter your name only.';

  const practiceName = optionalText(data, 'practiceName', LIMITS.company, errors);
  const role = optionalText(data, 'role', LIMITS.role, errors);

  const rating = Number(data.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'Please choose a star rating from 1 to 5.';

  const message = s(data.message);
  if (!message) errors.message = 'Please write your review.';
  else if (message.length < LIMITS.reviewMessageMin) errors.message = `Please add a little more detail (at least ${LIMITS.reviewMessageMin} characters).`;
  else if (message.length > LIMITS.reviewMessage) errors.message = `Please keep this under ${LIMITS.reviewMessage} characters.`;
  else if (LINK_RE.test(message)) errors.message = 'Please remove links from your review.';

  if (!data.publishConsent) errors.publishConsent = 'Please confirm we may publish your name and review.';

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    clean: { name, practiceName, role, rating, message },
  };
}

/** Submit a Request page: billing information about the practice and the issue. */
export function validateSubmission(data, serviceOptions = []) {
  const errors = {};

  const organizationType = s(data.organizationType);
  if (!organizationType) errors.organizationType = 'Please select your organization type.';
  else if (!ORGANIZATION_TYPES.includes(organizationType)) errors.organizationType = 'Please choose an option from the list.';

  const specialty = optionalText(data, 'specialty', LIMITS.specialty, errors);
  const providerCount = optionalChoice(data, 'providerCount', PROVIDER_COUNTS, errors);
  const claimVolume = optionalChoice(data, 'claimVolume', CLAIM_VOLUMES, errors);
  const software = optionalText(data, 'software', LIMITS.software, errors);
  const payers = optionalText(data, 'payers', LIMITS.payers, errors);

  const serviceType = s(data.serviceType);
  if (!serviceType) errors.serviceType = 'Please select the type of billing service.';
  else if (serviceOptions.length && !serviceOptions.includes(serviceType)) errors.serviceType = 'Please choose an option from the list.';

  const subject = s(data.subject);
  if (!subject) errors.subject = 'Please add a short subject or issue title.';
  else if (subject.length > LIMITS.subject) errors.subject = `Please keep this under ${LIMITS.subject} characters.`;

  const description = s(data.description);
  if (!description) errors.description = 'Please describe your billing requirements or concern.';
  else if (description.length < LIMITS.descriptionMin) errors.description = `Please add a little more detail (at least ${LIMITS.descriptionMin} characters).`;
  else if (description.length > LIMITS.description) errors.description = `Please keep this under ${LIMITS.description} characters.`;

  if (!URGENCY_LEVELS.includes(data.urgency)) errors.urgency = 'Please choose an urgency level.';

  const contact = checkContactDetails(data, errors, { companyRequired: true });

  if (!data.noPhi) errors.noPhi = 'Please confirm your message contains no patient health information.';
  if (!data.consent) errors.consent = 'Please confirm you agree to be contacted about this request.';

  const orNone = (v) => v || 'Not specified';
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    clean: {
      formType: 'request',
      ...contact,
      organizationType,
      specialty: orNone(specialty),
      providerCount: orNone(providerCount),
      claimVolume: orNone(claimVolume),
      software: orNone(software),
      payers: orNone(payers),
      serviceType,
      subject,
      description,
      urgency: data.urgency,
    },
  };
}

export function validateAttachment(file) {
  if (!file) return null;
  if (!ATTACHMENT.types[file.type]) return 'Unsupported file type. Please upload a PDF, image, spreadsheet, or Word document.';
  if (file.size > ATTACHMENT.maxBytes) return 'File is too large. Maximum size is 3 MB.';
  return null;
}
