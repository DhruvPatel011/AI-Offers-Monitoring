"""Evidence gates, lifecycle and deterministic campaign adapters."""

from datetime import date, datetime, timedelta, timezone
import json
import re
from unicodedata import normalize
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

from source_reader import SourceReadError, clean, sha, valid_url

IST = timezone(timedelta(hours=5, minutes=30))
BASE_FIELDS = (
    'id', 'provider', 'title', 'kind', 'eligibility', 'price', 'payment',
    'renewal', 'start', 'expiry', 'claim', 'source', 'india',
)
DETAIL_FIELDS = (
    'plan', 'benefit', 'currency', 'region', 'cancellation', 'claimDeadline',
    'benefitExpiry', 'benefitDuration', 'availability',
)
KINDS = ('Free premium', 'Trial', 'Credits', 'Student/partner', 'Discount', 'Referral', 'Other')
REGIONS = ('Confirmed India', 'Global (supported markets)', 'Selected markets', 'Outside India', 'Region varies')
AVAILABILITY = ('public', 'account', 'existing', 'benefit', 'closed', 'unknown')
ACCESS = ('free', 'purchase', 'payment-trial', 'discount')
ACTIVE = 'Active (reviewed terms)'
UPCOMING = 'Upcoming'
ENDED = 'Ended'
XML_TYPES = ('application/rss+xml', 'application/atom+xml', 'application/xml', 'text/xml')
PROMOTION = re.compile(
    r'\b(?:offer|promotion|promo|discount|referral|trial|complimentary|student|redeem|'
    r'free (?:year|months?|credits?|access|subscription)|promotional credits?)\b', re.I,
)
OPENAI_FREE_REFERRAL = 'https://help.openai.com/en/articles/20001479-chatgpt-free-referral-campaign'
SAFE_STALE = {ENDED, 'Unknown'}


def offer_url(value):
    if not isinstance(value, str) or not valid_url(value.strip()):
        return None
    parts = urlsplit(value.strip())
    return parts._replace(netloc=parts.hostname, path=parts.path or '/').geturl()


def term(value):
    # Airtel renders ordinal suffixes in separate spans. Ignore typography at boundaries.
    value = normalize('NFKC', clean(value)).translate(str.maketrans('’‘“”–—', '\'\'""--'))
    return re.sub(r'(?<=\d)\s+(st|nd|rd|th)\b', r'\1', value, flags=re.I)


def offer_terms(record):
    if not isinstance(record, dict) or not isinstance(record.get('id'), str) or not re.fullmatch(r'[a-z0-9-]{1,80}', record['id']):
        return None
    extended = any(field in record for field in DETAIL_FIELDS)
    fields = BASE_FIELDS + DETAIL_FIELDS if extended else BASE_FIELDS
    if not all(isinstance(record.get(key), str) and 0 < len(clean(record[key])) <= 1500 for key in fields):
        return None
    terms = {key: normalize('NFC', clean(record[key])) for key in fields}
    for key in ('claim', 'source'):
        terms[key] = offer_url(terms[key])
    if not all(terms.values()) or terms['india'] not in REGIONS or terms['kind'] not in KINDS:
        return None
    if extended and (terms['availability'] not in AVAILABILITY or not re.fullmatch(r'[A-Z]{3}|Unknown|Multiple|None', terms['currency'])):
        return None
    if 'access' in record and record['access'] not in ACCESS:
        return None
    return terms


def offer_date(value):
    if value == 'Unknown':
        return None
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
        raise ValueError('Expected ISO date or Unknown')
    return date.fromisoformat(value)


def instant(value):
    if value == 'Unknown':
        return None
    when = datetime.fromisoformat(value)
    if not when.tzinfo or 'T' not in value:
        raise ValueError('Expected a timestamp with an offset')
    return when.astimezone(timezone.utc)


def boundary(value):
    if 'T' in value and value != 'Unknown':
        return instant(value)
    day = offer_date(value)
    return datetime.combine(day + timedelta(days=1), datetime.min.time(), IST) if day else None


def fingerprint(terms):
    return sha(json.dumps(terms, sort_keys=True, ensure_ascii=False))


def evidence_matches(evidence, clauses):
    return isinstance(evidence, str) and bool(clauses) and all(
        isinstance(value, str) and 16 <= len(term(value)) <= 300 and
        term(value).casefold() in evidence for value in clauses
    )


def validate_offer(record, evidence, today, now=None, source_content=None):
    terms = offer_terms(record)
    if terms is None or not isinstance(evidence, str):
        return None
    primary = record.get('evidence')
    checks = record.get('checks', [])
    if not isinstance(primary, str) or not isinstance(checks, list):
        return None
    clauses = [primary, *checks]
    evidence = term(evidence).casefold()
    if not evidence_matches(evidence, clauses):
        return None
    supporting = record.get('supportingEvidence', {})
    if not isinstance(supporting, dict) or len(supporting) > 4:
        return None
    for url, required in supporting.items():
        text = (source_content or {}).get(url)
        if not offer_url(url) or not isinstance(required, list) or not isinstance(text, str) or not evidence_matches(
            term(text).casefold(), required
        ):
            return None
    extended = 'availability' in terms
    if extended and (len({term(value).casefold() for value in clauses}) < 3 or any(
        terms[field] == 'Unknown' for field in ('title', 'plan', 'benefit', 'eligibility', 'region')
    )):
        return None
    # Live withdrawal wording in the same scoped document overrides older promotional copy.
    if extended and terms['availability'] in ('public', 'existing') and re.search(
        r'\b(?:this (?:offer|promotion) (?:has ended|is (?:now closed|no longer available))|'
        r'offer (?:has been withdrawn|is no longer available to claim|closed for new subscriptions))\b', evidence
    ):
        return None
    try:
        start = offer_date(terms['start'])
        legacy_end = offer_date(terms['expiry'])
        benefit_end = None
        deadline = boundary(terms['claimDeadline']) if extended else boundary(terms['expiry'])
        if extended:
            benefit_end = boundary(terms['benefitExpiry'])
            deadline_day = (deadline - timedelta(microseconds=1)).astimezone(IST).date() if deadline else None
            if (legacy_end and legacy_end != deadline_day) or (benefit_end and deadline and benefit_end < deadline):
                return None
        if start and deadline and datetime.combine(start, datetime.min.time(), IST) >= deadline:
            return None
    except (TypeError, ValueError, OverflowError):
        return None
    now = now or datetime.combine(today, datetime.min.time(), IST)
    today = now.astimezone(IST).date()
    availability = terms.get('availability', 'public')
    if availability == 'closed' or (deadline and now >= deadline) or (
        availability == 'benefit' and benefit_end and now >= benefit_end
    ):
        status = ENDED
    elif start and start > today and availability == 'public':
        status = UPCOMING
    elif availability in ('account', 'existing', 'benefit'):
        status = {'account': 'Account-specific', 'existing': 'Existing users only', 'benefit': 'Ongoing benefit'}[availability]
    elif availability == 'public' and deadline:
        status = ACTIVE
    else:
        status = 'Unknown'
    # Access labels describe existing terms and do not create a new alert version.
    access = {'access': record['access']} if 'access' in record else {}
    lifecycle = {'lifecycle': status} if extended else {}
    return {**terms, **access, **lifecycle, 'status': status, 'version': fingerprint(terms)}


def nearby(terms, evidence):
    """Return a bounded adapter record only when every independent claim is present."""
    text = term(evidence)
    return dict(terms, adapter=True) if all(term(clause).casefold() in text.casefold()
        for clause in [terms['evidence'], *terms['checks']]) else None


def airtel_adobe(evidence, template):
    heading = 'Airtel X Adobe'
    lines = evidence.splitlines()
    section_start = next((i for i, line in enumerate(lines) if line.startswith(heading) and '12-Month' in line), None)
    if section_start is None:
        return None
    section = '\n'.join(lines[section_start:section_start + 26])
    windows = re.findall(r'redemption period is from ([A-Z][a-z]+ \d{1,2}, \d{4}), to ([A-Z][a-z]+ \d{1,2}, \d{4})', term(section))
    if len(windows) != 1:
        return None
    try:
        start, end = (datetime.strptime(value, '%B %d, %Y').date().isoformat() for value in windows[0])
    except ValueError:
        return None
    if start != template['start']:
        return None  # A different start could represent a different campaign.
    result = nearby({**template, 'claimDeadline': end, 'expiry': end}, section)
    return (result, section) if result else None


def google_student(evidence, template):
    """Read the campaign cutoff from the plan's own payment footnote."""
    for line in evidence.splitlines():
        text = term(line)
        if not re.search(r'will automatically charge \$[\d.]+/month', text):
            continue
        plan = template['plan']
        if (plan == 'Google AI Plus') != ('Google AI Plus will automatically charge' in text):
            continue
        if plan == 'Google AI Pro' and 'U.S. only' not in text:
            continue
        window = re.search(r'Redeem until ([A-Z][a-z]+ \d{1,2}, \d{4})', text)
        if not window:
            continue
        try:
            end = datetime.strptime(window[1], '%B %d, %Y').date().isoformat()
        except ValueError:
            return None
        revised = {**template, 'claimDeadline': end, 'expiry': end}
        revised['checks'] = [window[0] if check.startswith('Redeem until ') else check for check in template['checks']]
        result = nearby(revised, evidence)
        return (result, evidence) if result else None
    return None


def openai_free_referral(evidence):
    text = term(evidence)
    windows = re.findall(
        r'This ChatGPT Free referral campaign is available from ([A-Z][a-z]+ \d{1,2}, \d{4}) '
        r'to ([A-Z][a-z]+ \d{1,2}, \d{4}) for users on the ChatGPT Free plan in Mexico, India, and Indonesia', text
    )
    if len(windows) != 1:
        return None
    try:
        start, end = (datetime.strptime(value, '%B %d, %Y').date().isoformat() for value in windows[0])
    except ValueError:
        return None
    record = dict(
        id=f'chatgpt-free-referral-{start}', provider='OpenAI', title='ChatGPT Free referral rewards', kind='Referral',
        plan='ChatGPT Free', benefit='A qualifying referral doubles Free usage limits for seven days, up to three rewards.',
        price='No charge for the referral reward', currency='None', india='Confirmed India',
        region='India, Mexico and Indonesia', eligibility='Selected Free accounts in good standing. Invitees must be new and in the same eligible country.',
        payment='Free plan', renewal='No subscription renewal for the reward',
        cancellation='Upgrading to a paid plan forfeits active or upcoming rewards.',
        start=start, expiry=end, claimDeadline=end, benefitExpiry='Unknown',
        benefitDuration='Seven days per qualifying referral. Codes expire 30 days after creation.',
        availability='account', source=OPENAI_FREE_REFERRAL, claim=OPENAI_FREE_REFERRAL,
        evidence='doubles your ChatGPT Free usage limits for seven days',
        checks=['Referral codes expire 30 days after they are created', 'any active or upcoming referral rewards expire immediately'],
        announcedAt=start, adapter=True,
    )
    return (record, evidence) if nearby(record, evidence) else None


def parse_feed(body, url):
    if re.search(br'<!\s*(DOCTYPE|ENTITY)\b', body, re.I):
        raise SourceReadError('Unsupported XML declarations in feed')
    try:
        root = ElementTree.fromstring(body)
    except ElementTree.ParseError as error:
        raise SourceReadError('Unreadable offer feed') from error
    atom = '{http://www.w3.org/2005/Atom}'
    entries = root.findall(atom + 'entry') or root.findall('./channel/item')
    if not entries:
        raise SourceReadError('Offer feed contains no entries')
    links = {}
    for entry in entries[:60]:
        title = clean(entry.findtext(atom + 'title') or entry.findtext('title') or '')
        for link in entry.findall(atom + 'link') + entry.findall('link'):
            if link.get('rel', 'alternate') != 'alternate':
                continue
            try:
                target = offer_url(urljoin(url, link.get('href') or link.text or ''))
            except ValueError:
                continue
            if target and title and PROMOTION.search(title):
                links[target] = title[:200]
                break
    return links
