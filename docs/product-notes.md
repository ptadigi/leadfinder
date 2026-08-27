# Product Notes

## Lead Scoring And Integration Direction

- Lead Hunter should not become a CRM. It should be a lead data engine, cleaner, scorer, exporter, and integration hub.
- Core product flow: scrape leads -> clean/normalize -> dedupe -> score -> export/sync to Google Sheets, webhook, or CRM.
- Lead scoring should start rule-based, then add premium Phone Intelligence later.

### Scoring Buckets

- Phone quality: valid Vietnam phone, normalized format, not duplicated, optional web verification.
- Industry fit: Google Maps category/name/search keyword matches the user's target industry.
- Entity match: name, address, category, phone, and optional external search results point to the same business.
- Contactability: phone, email, website, address, opening hours.
- Activity: rating, review count, thumbnail, signs the business is active.
- Uniqueness: not already in user's data/blacklist/CRM export history.

### Suggested Overall Weight

- Phone quality: 35%
- Industry fit: 25%
- Entity match: 15%
- Contactability: 10%
- Activity/reviews: 10%
- Freshness/uniqueness: 5%

### Labels

- 80-100: Hot lead
- 60-79: Good lead
- 40-59: Need review
- 0-39: Low quality

### Premium Phone Intelligence

- Normalize phone into variants and search the web for that phone.
- Score whether mentions match the same business, category, and location.
- Penalize phone numbers that appear across unrelated industries or spam/scam pages.
- Do not run for every lead by default; make it on-demand or tier-limited.

### Integration Focus

- Priority integrations: Google Sheets, generic webhook, HubSpot, Zoho CRM, Pipedrive, Bitrix24, Airtable/Notion, Salesforce later.
- Required integration primitives: field mapping, duplicate policy, sync logs, retry failed sync, auto-sync on job completion.
