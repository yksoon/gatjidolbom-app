# Privacy Policy — GatjiCare (English translation draft)

> Status: **draft, not reviewed by counsel. Not published.** Public page: `https://yksoon.github.io/gatjidolbom/privacy.html` (Korean original). Publication is handled by `web-docs-ops` after master approval.
> **The Korean text (`privacy.ko.md`) prevails in case of conflict.** Lines marked **[DOCS 5 addition]** are the 2026-12-16 changes (ad consent under UMP, device language on push tokens, space time zone).
> Effective date: **[to be entered at publication]**
> Legal review: required before publication (especially Section 4 legal basis for EEA/UK users).

---

## Privacy Policy

GatjiCare (Korean name: 같이돌봄, the "App") is developed and operated by an individual developer, YKSoon (the "Developer"). The Developer complies with applicable laws, including the Korean Personal Information Protection Act, and handles users' personal information with care. This policy explains what information the App handles and how. It applies only to GatjiCare; the ResetDay app has a separate policy.

**Summary:** GatjiCare may store information in the cloud (Supabase) so that members of a family space can share schedules and records. Baby name (nickname) and birth date (or due date) are optional; you can use all basic features without them. Ads are non-personalized banner ads from Google AdMob shown at the bottom of every main tab, and the App does not request App Tracking (ATT/IDFA) permission. Users in the European Economic Area (EEA) and the United Kingdom are shown a Google consent screen for ads. **[DOCS 5 addition]**

## Article 1 (Information we collect and purposes)

- **Sign-in information:** When you sign in with Apple, Google, Kakao, or Naver, or with email and password: the items below, to identify you and sign you in. Social sign-in information is provided by each provider (Apple, Kakao, NAVER, Google) with your consent.
  - Apple: Apple user identifier; email (real address or Apple "Hide My Email" relay address); name provided at first sign-in (optional)
  - Kakao: Kakao member number; Kakao account email (required consent); nickname (required consent). Profile photos are not collected or stored.
  - Naver: Naver unique ID (used to generate an internal placeholder email address); email; nickname/name. Profile photos are not collected or stored.
  - Google: Google account unique ID; email; name. Profile photos are not collected or stored.
  - Email sign-in: email and password. The password is encrypted (hashed) by our authentication provider, Supabase; the Developer cannot see plain-text passwords.
- **Sign-in method record (user_profiles):** sign-in provider type (Apple/Google/Kakao/Naver/email), list of linked providers, email, and whether Apple "Hide My Email" relay is used. Used to show how you signed in and to manage your account. Stored on the server, visible only to you, and deleted immediately when you delete your account.
- **Family space information:** space name, member display names and roles (parent / co-caregiver), invitation code (8 characters). Used to create and join spaces and to tell members apart.
- **[DOCS 5 addition] Space time zone:** the space's reference time zone (e.g., Asia/Seoul). When a space is created, it is saved with the creator's device time zone; the space owner can change it in space settings. Used only to calculate schedule dates, check-in times, and reminder times. The device's time zone is not continuously sent to the server.
- **Baby information (optional):** baby name (nickname), birth date or expected due date. Used only to calculate and display "N days since we met" (day of birth counts as day 1; the day boundary is midnight in the space's reference time zone). Visible only to members of the same family space; not sent to third parties, including ad SDKs. No developmental or health records are collected.
- **Care schedules:** title, category (feeding, nap, medication, outing/school drop-off, hygiene, other), time, weekday, and date. Used for shared scheduling and reminders.
- **Check-in records:** the person who did the care, time, time slot, one-line memo, reactions, and applied weights. Used to share care records and calculate contributions.
- **Members who did care together (optional):** when care is completed together, the internal user IDs of up to 3 other members of the same family space. Used to show the care as recorded by all those members, reflect it in each member's contribution, and send notifications to those members. Created only when you choose "done together"; visible only to members of the same family space and not sent to third parties, including ad SDKs.
- **Contribution weight settings:** used to calculate contributions.
- **Push notification token:** Expo push token, device platform (iOS/Android), and last update time. Used to send scheduled-care reminders and partner check-in notifications. Not collected if you decline notification permission. Deleted immediately when you sign out or delete your account.
- **[DOCS 5 addition] Device language for notifications:** when a push token is registered, your device's language setting (Korean, English, Japanese, or Spanish; any other language is stored as English) is stored with the token. Used only to send notification text in your language. Deleted at the same time as the push token (sign-out or account deletion).
- **Notification settings:** schedule reminders on/off, at the scheduled time or 10 minutes before, check-in notifications on/off. Deleted when you delete your account.
- **Notification delivery log:** schedule ID, user, occurrence date, and notification type. Used to prevent duplicate notifications. Deleted 7 days after creation and immediately on account deletion.
- **One-time code for revoking Sign in with Apple:** when an Apple sign-in user deletes their account and completes Apple's confirmation, a one-time authorization code is sent to Apple to revoke the link. No token is stored at sign-in, and this code is **not stored on our server**.
- **Information collected only for paid lifetime-access purchases (if offered):** App Store transaction ID, original transaction ID, product ID, purchase date, and the usage tier of the purchasing user and family space. Used to confirm purchases, restore purchases, process refunds, and apply paid benefits. Apple-signed transaction information is verified by a server function (Supabase Edge Function) and stored. Payment instrument details such as card numbers are handled by Apple only; the App and the Developer do not collect or store them.
- **[DOCS 5 addition] Ad consent information (users shown the consent screen, e.g., in EEA/UK):** to display the ad consent screen and record the consent status, Google (UMP, User Messaging Platform) processes device information and IP address. Your choice is stored on your device as an IAB TCF consent string (IABTCF_* values) and an ad consent status. This information is not sent to the Developer's servers.
- Automatically collected advertising information: see Article 4.

The Developer does not ask for your phone number or resident registration number. Your name or nickname is stored as a profile item only when your social sign-in provider supplies it. Profile photos are not collected or stored with any sign-in method.

## Article 2 (Storage location and outsourcing)

- Information is stored on your device's local storage or in a cloud database. For cloud storage, processing is outsourced to **Supabase** (Supabase, Inc.), which provides authentication, the database, and server functions (Edge Functions). Authentication requests pass through Cloudflare, a CDN in front of Supabase. Access control (RLS) ensures that only members of a family space can access that space's data.
- For social sign-in, Apple, Kakao, NAVER, and Google provide the information in Article 1, limited to what you agreed to on their consent screens. Each provider's privacy policy also applies during sign-in.
- Push notifications are delivered through **Expo** (650 Industries, Inc., USA)'s Expo Push Service to Apple (APNs) or Google (FCM) and then to your device. The push token and notification content are passed to these providers. Expo is also used to deliver app updates (EAS Update).
- Outsourcing and cross-border transfer:
  - **Supabase, Inc.** (country where Supabase servers are located): authentication, database, server functions / account, family, space time zone, schedule, record, notification setting, push token (including notification language), and delivery log data from Article 1 / network transfer during app use / retention per Article 3
  - **Expo** (650 Industries, Inc., USA): push notification relay and app update delivery / push token, notification content, device information / network transfer when notifications are sent and updates are checked / token deleted at sign-out or account deletion, limited to relay purposes
  - **Google LLC** (USA): AdMob ad display, ad consent screen (UMP), Android push delivery (FCM) / device information (model, OS, IP address), ad consent decision information, push token / network transfer for ad requests, consent screen display, and notification delivery / per Google's policies
  - **Google LLC (Gmail)** (USA): sending account-related emails (sign-up confirmation, password reset, email change, sign-in links, invitations) / recipient email address and email content (sending account: gatjidolbom.app@gmail.com) / network transfer when emails are sent / per Google's policies
  - **Apple Inc.** (USA): iOS push delivery (APNs), revocation of Sign in with Apple links, in-app purchase (App Store) processing and transaction verification / push token, one-time code on account deletion (not stored), purchase transaction data (payment instrument details are handled by Apple only) / network transfer for notifications and account deletion / per Apple's policies
- Because Supabase and other servers are located outside Korea, information may be transferred abroad. When authentication emails are sent, the email address and content are transmitted to Google LLC (Gmail) mail servers, including in the USA. The transfer method is network transmission at the time of sending. The transferred items and purposes are as in Article 1, and retention follows Article 3. To refuse, stop using the App and request deletion under Article 6.
- The Developer does not sell your information or provide it to third parties, except as described above or as required by law.

## Article 3 (Retention and deletion)

- The one-time Apple revocation code is used immediately when sent to Apple at account deletion and is not stored on our server.
- Baby information (name, birth date or due date) can be deleted at any time in the App's settings and is deleted immediately when the family space is deleted (when the last member leaves).
- **[DOCS 5 addition]** The space time zone is kept with its family space and deleted when the space is deleted. The device language stored with the push token is deleted immediately at sign-out or account deletion.
- When a member deletes their account, records they created are deleted. If the member was listed as having done care together on a record created by another member, only that member's ID is removed from the list; the record itself is kept. If no members remain in a space, the space and its records are deleted.
- Push tokens are deleted immediately at sign-out or account deletion. Notification delivery logs are deleted 7 days after creation. Notification settings are deleted at account deletion.
- **[DOCS 5 addition]** Ad consent information (such as the UMP consent string) is stored on your device, and the Developer cannot delete it. Under Google UMP standards, it may remain on the device after sign-out or account deletion. You can choose your consent again from the App's ad privacy options (where shown on your device), or remove this information by clearing the App's data or deleting the App.
- If a paid lifetime-access purchase was made, its transaction data (transaction ID, original transaction ID, product ID, purchase date) may be kept for **5 years** under Korean e-commerce law (records of payment and supply of goods and services). It is stored separately and used only for that purpose, then deleted without delay after the retention period.
- Other information is kept until you delete your account and is deleted immediately under Article 6.
- Information that must be kept under applicable law is retained separately only for the required period.

## Article 4 (Third-party service: Google AdMob ads and ad consent screen)

The App uses **Google AdMob** from Google LLC to show **banner ads** at the **bottom of every main tab**. If a paid lifetime-access purchase is made, ads may be removed. When ads are requested and shown, the following information may be **automatically collected and used by Google**. The Developer does not collect or view it directly.

- Items: device advertising identifier (Android Advertising ID (AAID), or the advertising identifier on iOS where available), IP address, device information such as model, OS version, and language, ad impression and click records, diagnostic data
- Purposes: ad delivery and performance measurement, prevention of invalid clicks and fraud, service improvement
- Controller: Google LLC. Retention: per Google's privacy policy
- Google privacy policy: https://policies.google.com/privacy
- How Google uses ad data: https://policies.google.com/technologies/partner-sites

The App requests **only non-personalized ads**. It does not request iOS App Tracking Transparency (ATT) permission, so it does not access the IDFA on iOS. You can limit or reset the advertising identifier in device settings (iOS: Settings > Privacy & Security > Tracking; Android: Settings > Google > Ads). Information may be transferred to countries where Google data centers are located, including the USA, during AdMob use.

**[DOCS 5 addition] Ad consent management (EEA, UK, and similar regions)**

- Users in the European Economic Area (EEA), the United Kingdom, and similar regions see an **ad consent screen** provided by Google UMP before ads are requested. The wording of the consent screen is provided by Google, based on the messages the Developer configures in the AdMob console.
- To display the consent screen and determine consent status, Google processes device information and IP address. Your choice is stored on your device (see Articles 1 and 3). Ad request eligibility depends on the consent status, and ads are not requested before consent is given where consent is required.
- Regardless of consent, the App currently requests **only non-personalized ads**. Users in regions where the consent screen does not apply will not see it.
- Legal basis (to be reviewed): for EEA and UK users, processing of ad consent information is based on compliance with the legal obligation to manage ad consent under the GDPR and the Developer's legitimate interest in providing the service and managing ad revenue. You can change your consent choice at any time in the **ad privacy options** on the Settings tab (shown only in those regions).
- International transfer: consent decision information may be transferred by Google LLC to countries where Google data centers are located, including the USA.

## Article 5 (Children's information)

- The App is designed for parents and guardians (adults aged 14 or older). It is not intended for children under 14 to use or sign up for the App directly.
- Care schedules and check-in records may include care details about a child, such as feeding, medication, or naps. The App asks only for the child's name (nickname) and birth date (or due date) as optional items (Article 1) and does not request other personal information about children, such as photos. Users are encouraged not to enter information that can identify a child, or sensitive health information, in schedule titles or memos.
- Information about children under 14, including baby information, is entered directly by a legal guardian (such as a parent). The App does not collect information directly from children. When a user enters information about a child, it is deemed to be entered by the legal guardian. That information is shared only with members of the family space, as described in Articles 1–3, and is protected by this policy. The Developer does not use it for advertising or marketing.
- If the Developer learns that information about a child under 14 was collected without the legal guardian's consent, it will be deleted without delay. A legal guardian can request access, correction, or deletion using the method in Article 6. Baby information can also be deleted directly in the App's settings.

## Article 6 (Your rights and how to delete your account and data)

You can also find the account and data deletion instructions on the account deletion request page: https://yksoon.github.io/gatjidolbom/delete-account.html

- A member listed in a record of care done together can remove their own name from that record with "I'll skip this one." The record's author can edit the list of members who did the care together.
- You can view, edit, and delete schedules and records in the App. Baby information (name, birth date or due date) can be edited or deleted at any time in settings. Deleting it also removes the "N days since we met" display.
- **Account deletion:** go to Settings > Delete account in the App and confirm twice. Your account, your own check-in records, and any family space where you are the only remaining member (including its schedules and records) are deleted immediately. Transaction information that must be retained by law (Article 3) is stored separately and deleted when the retention period ends. If you purchased lifetime access, it belongs to your Apple account; deleting your account does not automatically refund it. Refunds must be requested from Apple. Users who signed in with Apple complete one more Apple confirmation during deletion. The one-time code received is sent to Apple to revoke the Sign in with Apple link and is not stored. Family spaces that still have other members (such as your partner) are kept, and only your membership information is deleted.
- If you cannot use the App, you can request deletion by email at ksyong1990@gmail.com. We may ask for the minimum information needed to verify your identity, such as the email address used to sign up. Requests are processed without delay after verification.
- Family space information is shared by its members. If all members leave and the space is deleted, all information in that space is deleted.
- You can turn off notifications at any time in the App's Settings tab or in your device settings. Turning them off or signing out deletes your push token.
- **[DOCS 5 addition] Ad privacy options:** users in the EEA, the UK, and similar regions can reopen the ad consent choice and change it in the **ad privacy options** on the Settings tab. The space time zone can be changed in space settings by the space owner.
- If a paid lifetime-access purchase was made: you can restore purchases from the same Apple account in Settings using "Restore Purchases." Refunds follow Apple's policies and procedures (for example, reportaproblem.apple.com). If a refund is confirmed, the paid benefits may be revoked.
- Only non-personalized ads are requested. Google's ad policies are available at https://policies.google.com/technologies/ads

## Article 7 (App permissions)

- Notifications (optional): used to deliver schedule and record reminders. You can use the App without allowing notifications, except for notifications themselves.
- Internet: used for cloud sync and ad display.

## Article 8 (Security measures)

- Data in transit is encrypted (HTTPS). Access is controlled per family space (RLS).
- The Developer accesses data only as necessary to operate the service.

## Article 9 (Privacy officer and contact)

- Privacy officer: YKSoon
- Email: ksyong1990@gmail.com

To report privacy incidents or seek advice: Personal Information Infringement Report Center (KISA, dial 118 without an area code) / https://privacy.kisa.or.kr; Personal Information Dispute Mediation Committee (1833-6972) / https://www.kopico.go.kr; Cybercrime Investigation Division, Supreme Prosecutors' Office (1301); Cyber Investigation Bureau, National Police Agency (182).

## Article 10 (Changes to this policy)

If content is added, deleted, or changed, we will notify you through an app update or this document at least 7 days before it takes effect. Important changes to your rights will be announced at least 30 days in advance.

- Effective date: **[to be entered at publication]**
- Revision history (summary):
  - 2026-12-07: per-provider sign-in information and sign-in method record (user_profiles)
  - 2026-12-07: push notification data (tokens, settings, delivery logs), AdMob ad data, outsourcing and transfers to Expo, Google, Apple
  - 2026-12-08: ad placement corrected (bottom of every main tab); Sign in with Apple revocation on account deletion; paid lifetime-access purchase data (if offered)
  - 2026-12-09: Gmail SMTP authentication email processing by Google LLC; baby information items and handling
  - 2026-12-12: members who did care together (optional), skip option
  - 2026-12-13: link to the web account deletion page
  - **[DOCS 5 addition] 2026-12-16 (planned): ad consent management under Google UMP (EEA/UK legal basis, rights, transfers); device language stored with push tokens; space time zone added. Outsourced providers are unchanged; Google LLC entry updated for ad consent decision information. Collected items changed.**
