# Changelog

## [2026-01-02] - Optimization & Features

### Added
- **Reassignment Dashboard:** New "Adjust" tab (3.5) allowing manual override of assignments for both Round 1 (Activities) and Round 2 (Clubs).
- **Email Filtering:** New toolbar in "Notify" tab to filter recipients by Status, Activity, or Club.
- **Email Stability:**
  - **Circuit Breaker:** Automatically stops email queue after 5 consecutive failures.
  - **Enhanced Logging:** Detailed console logs for retries and circuit breaker status.
- **Email Rate Limiting:** Implemented strict 2-second delay between emails and exponential backoff for retries to improve delivery reliability.
- **Traditional Chinese Support:** Added `chineseName` field to all activities and clubs. Updated UI and Emails to prefer Chinese names.
- **Light Mode Email Template:** Completely redesigned email template to be professional, light-themed, and logo-free.

### Changed
- **CSV Parsing:**
  - Implemented dynamic column detection for "Result CSVs".
  - Now intelligently identifies Round 1 vs Round 2 columns regardless of order.
  - Added support for "圍棋.將棋" dot separator variant.
- **Email Template:**
  - Switched to "Microsoft JhengHei" font for assignment highlighting.
  - Added specific "Contact Discipline Section" footer.
  - Removed "Cards" layout in favor of a clean text summary.
- **Performance:**
  - Optimized `StudentList` with `React.memo`.
  - Refactored `sortingService` to use named constants for scoring weights.

### Fixed
- **Unassigned Bug:** Fixed issue where swapped CSV columns caused students to be marked as "Unassigned".
- **Naming Mismatch:** Fixed dashboard test user generation to use Chinese names in context.
- **Type Safety:** Restored missing exports in `emailService.ts` after accidental overwrite.
