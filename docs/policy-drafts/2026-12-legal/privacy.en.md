# Privacy Policy

Effective date: December 16, 2026

*English translation of the Korean privacy policy (`privacy.ko.md`). The Korean text prevails in case of conflict.*

GatjiCare (Korean name: 같이돌봄, the "App") is developed and operated by an individual developer, YKSoon (the "Developer"). The Developer complies with applicable laws, including the Korean Personal Information Protection Act, and handles users' personal information with care. This policy explains what information the App handles and how. It applies only to GatjiCare; the ResetDay app has a separate policy.

**Summary:** GatjiCare stores information in the cloud (Supabase, Seoul region in the Republic of Korea) so that members of a family space can share schedules and records. Baby's name (nickname), and baby's date of birth or expected due date, are optional; you can use all core features without them. An expected due date is treated as health-related information and is saved only after you give separate consent. The App is intended for carers aged 18 or older. Ads are banner ads from Google AdMob shown at the bottom of every main tab, and Google may process advertising identifiers and device information to provide personalised ads (following your consent choice; see Article 6 for how to opt out). The App does not request App Tracking Transparency (ATT) permission, and baby information, schedules and records are not sent to ad SDKs. Users in the European Economic Area (EEA), the United Kingdom and Switzerland are subject to the additional notice in Article 11.

## Article 1 (Information we collect and purposes)

- **Sign-in information:** When you sign in with Apple, Google, Kakao or NAVER, or with email and password, the items below are used to identify you and sign you in. Social sign-in information is provided by each provider (Apple, Kakao, NAVER, Google) with your consent.
  - Apple: Apple user identifier; email (real address or Apple "Hide My Email" relay address); name provided at first sign-in (optional)
  - Kakao: Kakao member number; Kakao account email (required consent); nickname (required consent). Profile photos are not collected or stored.
  - NAVER: NAVER unique ID (used to generate an internal placeholder email address); email; nickname/name. Profile photos are not collected or stored.
  - Google: Google account unique ID; email; name. Profile photos are not collected or stored.
  - Email sign-in: email and password. The password is encrypted (hashed) by our authentication provider, Supabase; the Developer cannot see plain-text passwords.
- **Sign-in method record (user_profiles):** sign-in provider type (Apple/Google/Kakao/NAVER/email), list of linked providers, email, and whether Apple "Hide My Email" relay is used. Used to show how you signed in and to manage your account. Stored on the server, visible only to you, and deleted immediately when you delete your account.
- **Family space information:** space name, member display names and roles (parent / co-caregiver), invitation code (8 characters). Used to create and join spaces and to tell members apart.
- **Space time zone:** the space's reference time zone (e.g., Asia/Seoul). When a space is created, it is saved with the creator's device time zone; the space owner can change it in space settings. Used only to calculate schedule dates, check-in times and reminder times. The device's time zone is not continuously sent to the server.
- **Baby information (optional):** baby's name (nickname), and date of birth or expected due date. Used only to calculate and display "N days since we met" (the day of birth counts as day 1; date boundaries follow midnight in the space's time zone). Visible only to members of the same family space; not sent to third parties, including ad SDKs. We do not collect developmental or health records.
- **Expected due date (health-related information, explicit consent):** an expected due date is treated as health information relating to pregnancy. It is saved only through the following steps.
  - Before you enter it, a screen explains that the expected due date is treated as pregnancy-related health information and is visible only to members of the same family space, and asks for your explicit consent. This is the separate consent required for processing sensitive information under Article 23 of the Korean Personal Information Protection Act, and it is explicit consent under Article 9(2)(a) of the GDPR.
  - **Consent record:** we save the date and time of consent, the identifier of the user who consented, and the version of the consent text. This record is used only to demonstrate that consent was given.
  - **Existing values:** after an App update, the Today tab asks once for consent to the expected due date. If you do not consent, the saved expected due date is deleted.
  - **Server block:** requests to save an expected due date without a matching consent record are rejected by the server.
  - If you do not consent, you can still use all other features, including entering the baby's date of birth.
- **Care schedules:** title, category (feeding, nap, medication, outing/school drop-off, hygiene, other), time, weekday and date. Used for shared scheduling and reminders.
- **Check-in records:** the person who did the care, time, time slot, one-line memo, reactions and applied weights. Used to share care records and calculate contributions.
- **Members who did care together (optional):** when care is completed together, the internal user IDs of up to 3 other members of the same family space. Used to show the care as recorded by all those members, reflect it in each member's contribution, and send notifications to those members. Created only when you choose "done together"; visible only to members of the same family space and not sent to third parties, including ad SDKs.
- **Contribution weight settings:** used to calculate contributions.
- **Push notification token:** Expo push token, device platform (iOS/Android) and last update time. Used to send scheduled-care reminders and partner check-in notifications. Not collected if you decline notification permission. Deleted immediately when you sign out or delete your account.
- **Device language for notifications:** when a push token is registered, your device's language setting (Korean, English, Japanese or Spanish; any other language is stored as English) is stored with the token. Used only to send notification text in your language. Deleted at the same time as the push token (sign-out or account deletion).
- **Notification settings:** schedule reminders on/off, at the scheduled time or 10 minutes before, and check-in notifications on/off. Deleted when you delete your account.
- **Notification delivery log:** schedule ID, user, occurrence date and notification type. Used to prevent duplicate notifications. Deleted 7 days after creation and immediately on account deletion.
- **One-time code for revoking Sign in with Apple:** when an Apple sign-in user deletes their account and completes Apple's confirmation, a one-time authorisation code is sent to Apple to revoke the link. No token is stored at sign-in, and this code is **not stored on our server**.
- **Information collected only for paid lifetime-licence purchases (if offered):** App Store transaction ID, original transaction ID, product ID, purchase date, and the usage tier of the purchasing user and family space. Used to confirm purchases, restore purchases, process refunds and apply paid benefits. Apple-signed transaction information is verified and stored by a server function (Supabase Edge Function). Payment instrument details such as card numbers are handled by Apple only; the App and the Developer do not collect or store them.
- **Ad consent information (users shown the consent screen, e.g., in the EEA or UK):** to display the ad consent screen and record the consent status, Google (UMP, User Messaging Platform) processes device information and IP address. Your choice is stored on your device as an IAB TCF consent string (IABTCF_* values) and an ad consent status. This information is not sent to the Developer's servers.
- Automatically collected advertising information: see Article 4.

The Developer does not ask for your phone number or resident registration number. Your name or nickname is stored as a profile item only when your social sign-in provider supplies it. Profile photos are not collected or stored with any sign-in method.

## Article 2 (Storage location, outsourcing and international transfers)

- Information is stored on your device's local storage or in a cloud database. **Cloud data is stored in the Seoul region of the Republic of Korea** (Supabase project region ap-northeast-2). For cloud storage, processing is outsourced to **Supabase** (Supabase, Inc.), which provides authentication, the database and server functions (Edge Functions). Authentication requests pass through Cloudflare, a CDN in front of Supabase. Row-level access control (RLS) ensures that only members of a family space can access that space's data.
- For social sign-in, Apple, Kakao, NAVER and Google provide the information in Article 1, limited to what you agreed to on their consent screens. Each provider's privacy policy also applies during sign-in.
- Push notifications are delivered through **Expo** (650 Industries, Inc., USA)'s Expo Push Service to Apple (APNs) or Google (FCM) and then to your device. The push token and notification content are passed to these providers. Expo is also used to deliver app updates (EAS Update).
- Outsourcing and international transfers:

| Recipient | Country | Data and purpose | Timing and method | Retention |
| --- | --- | --- | --- | --- |
| Supabase, Inc. | Storage: Republic of Korea (Seoul). Where the processor's personnel outside Korea access data, that country | Account, family space, space time zone, schedules, records, notification settings, push token (including notification language), notification log — authentication, database and server function operation | Network transfer during app use | Article 3 |
| Expo (650 Industries, Inc.) | USA | Relay of push notifications and delivery of app updates (EAS Update) — push token, notification content, device information | When notifications are sent and updates are checked | Token deleted at sign-out or account deletion; relay only after that |
| Google LLC | USA and other countries | AdMob ad display, ad consent screen (UMP), Android push delivery (FCM), authentication emails (Gmail) — device information, IP address, advertising identifier, ad consent decision data, push token, email address and email content | When ad requests, consent screens, notifications or emails are processed | As described in Google's policies |
| Apple Inc. | USA | iOS push delivery (APNs), revocation of Sign in with Apple, verification of in-app purchases — push token, one-time code on account deletion (not stored), purchase transaction data (payment instrument details are handled by Apple only) | On notification delivery, account deletion or purchase | As described in Apple's policies |
| Cloudflare, Inc. | USA and global data centres | CDN and security in front of Supabase — IP address and request information of authentication requests | When authentication requests are made | Per the provider's policies, for the minimum necessary period |
| Kakao Corp. and NAVER Corp. | Republic of Korea (not an international transfer) | Social sign-in authentication and provision of account information (information providers) | At sign-in | Article 3 |

- **Safeguards for international transfers:** transfers listed above are made under our contract with each processor and under the safeguards applicable to them, such as standard contractual clauses (SCCs) under Article 46 of the GDPR, or an adequacy decision under Article 45, and the measures required by Article 28-8 of the Korean Personal Information Protection Act. A copy of the relevant safeguards is available on request via Article 9.
- Authentication emails are sent through Google LLC (Gmail) mail servers, including in the USA. The email address and content are transmitted when the email is sent. The transferred items and purposes are as in Article 1, and retention follows Article 3.
- If you do not want your information transferred internationally, you can stop using the App and request deletion under Article 6. Some features, such as social sign-in and ad display, cannot be provided without such transfers.
- The Developer does not sell your information or provide it to third parties, except as described above or as required by law.

## Article 3 (Retention and deletion)

- The one-time Apple revocation code is used immediately when sent to Apple at account deletion and is not stored on our server.
- Baby information (name, birth date or due date) can be deleted at any time in the App's settings and is deleted immediately when the family space is deleted (when the last member leaves).
- **Expected due date:** kept while consent remains in effect, for as long as the family space exists. Deleted immediately when consent is withdrawn or the space is deleted.
- The space time zone is kept with its family space and deleted when the space is deleted. The device language stored with the push token is deleted immediately at sign-out or account deletion.
- When a member deletes their account, records they created are deleted. If the member was listed as having done care together on a record created by another member, only that member's ID is removed from the list; the record itself is kept. If no members remain in a space, the space and its records are deleted.
- Push tokens are deleted immediately at sign-out or account deletion. Notification delivery logs are deleted 7 days after creation. Notification settings are deleted at account deletion.
- Deleted data may remain in database backups for recovery purposes, and backups are deleted when their retention cycle ends.
- Ad consent information (such as the UMP consent string) is stored on your device, and the Developer cannot delete it. Under Google UMP standards, it may remain on the device after sign-out or account deletion. You can choose your consent again in the ad privacy options shown on your device, or remove this information by clearing the App's data or deleting the App.
- If a lifetime-licence purchase is made, its transaction data (transaction ID, original transaction ID, product ID, purchase date) may be kept for **5 years** under the Korean Act on Consumer Protection in Electronic Commerce (records of payment and supply of goods and services). It is stored separately, used only for that purpose, and deleted without delay after the retention period.
- Other information is kept until you delete your account and is deleted immediately under Article 6.
- Information that must be kept under applicable law is retained separately only for the required period.

## Article 4 (Third-party service: Google AdMob ads and ad consent screen)

The App uses **Google AdMob** from Google LLC to show **banner ads** at the **bottom of every main tab**. If a lifetime licence is purchased, ads may be removed. When ads are requested and shown, the following information may be **automatically collected and used by Google**. The Developer does not collect or view it directly.

- Items: device advertising identifier (Android Advertising ID (AAID), or the advertising identifier on iOS where available), IP address, device information such as model, OS version and language, ad impression and click records, diagnostic data
- Purposes: ad delivery, including personalised ads, and performance measurement, prevention of invalid clicks and fraud, service improvement
- Controller: Google LLC. Retention: per Google's privacy policy
- Google privacy policy: https://policies.google.com/privacy
- How Google uses ad data: https://policies.google.com/technologies/partner-sites

The App requests ads with **personalised ads allowed**. Google may process the advertising identifier (Android Advertising ID), device information (model, OS, language and approximate location based on IP address), and ad impression and click records **to provide personalised ads**. Where a consent screen applies, Google UMP consent decides whether personalised ads are shown. The App does not request iOS App Tracking Transparency (ATT) permission and therefore does not access the IDFA on iOS; personalised ads on iOS may be limited in that case. Baby information, care schedules, check-in records and information about co-carers are **not sent to ad SDKs**. You can limit or reset the advertising identifier in device settings (iOS: Settings > Privacy & Security > Tracking; Android: Settings > Google > Ads). Information may be transferred to countries where Google data centres are located, including the USA, during AdMob use.

**Ad consent management (EEA, UK and similar regions)**

- Users in the European Economic Area (EEA), the United Kingdom and similar regions see an **ad consent screen** provided by Google UMP before ads are requested. The wording is provided by Google, based on the messages the Developer configures in the AdMob console.
- To display the consent screen and determine consent status, Google processes device information and IP address. Your choice is stored on your device (see Articles 1 and 3). Where consent is required, ads are not requested before consent is given.
- The App requests ads with personalised ads allowed; whether and how personalised ads are shown follows your consent status (where a consent screen applies) and your device settings. Users in regions where the consent screen does not apply will not see it.
- Legal basis: for EEA and UK users, processing of ad consent information is based on the legal obligation to manage ad consent under the GDPR and the Developer's legitimate interest in providing the service and managing ad revenue. You can change your consent choice at any time in the **ad privacy options** on the Settings tab (shown only in those regions).
- International transfer: consent decision information may be transferred by Google LLC to countries where Google data centres are located, including the USA.

## Article 5 (Children's information)

- The App is designed for carers **aged 18 or older** (or the age of majority in their country of residence). It is not directed at, and may not be used by, anyone under 18.
- Care schedules and check-in records may include care details about a child, such as feeding, medication or naps. The App asks only for the child's name (nickname) and birth date (or due date) as optional items (Article 1), and does not request other personal information about children, such as photos. Users are encouraged not to enter information that can identify a child, or sensitive health information, in schedule titles or memos.
- Under the Korean Personal Information Protection Act, which has its own rules for children under 14, baby information is treated as entered directly by a legal guardian (such as a parent). The App does not collect information directly from children. When a user enters information about a child, it is deemed to be entered by the legal guardian. That information is shared only with members of the family space, as described in Articles 1 to 3, and is protected by this policy. The Developer does not use it for advertising or marketing.
- An expected due date is processed only with the explicit consent described in Article 1.
- If the Developer learns that information about a child was collected without the legal guardian's consent, it will be deleted without delay. A legal guardian can request access, correction or deletion using the method in Article 6. Baby information can also be deleted directly in the App's settings.

## Article 6 (Your rights and how to delete your account and data)

You can also find the account and data deletion instructions on the account deletion request page: https://yksoon.github.io/gatjidolbom/delete-account.html

- A member listed in a record of care done together can remove their own name from that record with "I'll skip this one." The record's author can edit the list of members who did the care together.
- You can view, edit and delete schedules and records in the App. Baby information (name, birth date or due date) can be edited or deleted at any time in settings. Deleting it also removes the "N days since we met" display.
- **Access, correction, deletion and restriction:** you may request these under Articles 35, 36 and 37 of the Korean Personal Information Protection Act. You can do this in the App or by email to the address in Article 9.
- **Data portability:** if you email **ksyong1990@gmail.com**, we will provide your information in **JSON format within one month**. We may ask for minimal information to verify your identity.
- **Withdrawal of consent:** processing based on consent, including the expected due date, can be withdrawn in the Settings tab. On withdrawal, the information is deleted immediately.
- **Account deletion:** go to Settings > Delete account in the App and confirm twice. Your account, your own check-in records, and any family space where you are the only remaining member (including its schedules and records) are deleted immediately. Transaction information that must be retained by law (Article 3) is stored separately and deleted when the retention period ends. If you purchased a lifetime licence, it belongs to your Apple account; deleting your account does not automatically refund it, and refunds must be requested from Apple. Users who signed in with Apple complete one more Apple confirmation during deletion; the one-time code received is sent to Apple to revoke the Sign in with Apple link and is not stored. Family spaces that still have other members (such as your partner) are kept, and only your membership information is deleted.
- If you cannot use the App, you can request deletion by email at ksyong1990@gmail.com. We may ask for the minimum information needed to verify your identity, such as the email address used to sign up. Requests are processed without delay after verification.
- Family space information is shared by its members. If all members leave and the space is deleted, all information in that space is deleted.
- You can turn off notifications at any time in the App's Settings tab or in your device settings. Turning them off or signing out deletes your push token.
- **Ad privacy options:** users in the EEA, the UK and similar regions can reopen the ad consent choice in the **ad privacy options** on the Settings tab. The space time zone can be changed in space settings by the space owner.
- If a lifetime-licence purchase was made, you can restore purchases from the same Apple account using "Restore Purchases" in Settings. Refunds follow Apple's policies and procedures (for example, reportaproblem.apple.com). If a refund is confirmed, the paid benefits may be withdrawn.
- Ads are requested with personalised ads allowed. If you do not want personalised ads, you can opt out as described below. Google's ad policies are available at https://policies.google.com/technologies/ads
- **How to opt out of personalised ads:**
  - Android: Settings > Google > Ads > turn off ads personalisation or delete the advertising ID (menu names may vary by device and OS version)
  - iOS: Settings > Privacy & Security > Tracking > turn off "Allow Apps to Request to Track", and turn off personalised ads in the Apple advertising setting (menu names may vary by OS version)
  - Google Ads Settings: https://adssettings.google.com
  - EEA, the UK and similar regions: change your ad consent choice under "Ad privacy options" in the Settings tab
  - Core features of the App remain available if you opt out of personalised ads.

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

If content is added, deleted or changed, we will notify you through an app update or this document at least 7 days before it takes effect. Important changes to your rights will be announced at least 30 days in advance.

- Effective date: December 16, 2026
- Revision history (summary):
  - 2026-12-07: per-provider sign-in information and sign-in method record (user_profiles)
  - 2026-12-07: push notification data, AdMob ad data, outsourcing and transfers to Expo, Google and Apple
  - 2026-12-08: ad placement corrected (bottom of every main tab); Sign in with Apple revocation on account deletion; lifetime-licence purchase data (if offered)
  - 2026-12-09: Gmail SMTP authentication email processing by Google LLC; baby information items and handling
  - 2026-12-12: members who did care together (optional), skip option
  - 2026-12-13: link to the web account deletion page
  - 2026-12-16: ad consent management under Google UMP (EEA/UK legal basis, rights, transfers); device language stored with push tokens; space time zone added
  - 2026-12-16: expected due date defined as health-related sensitive information with separate consent, consent record, withdrawal and handling of existing values; processor and international transfer table updated (Seoul storage, safeguards); minimum age unified at 18; data portability (JSON) and rights added; additional notice for EEA, UK and Switzerland added (Article 11)
  - 2026-12-16: ad personalisation setting changed (personalised ads allowed, following Google UMP consent; no ATT; baby information not sent to ad SDKs) and opt-out methods added

## Article 11 (Additional notice for users in the EEA, UK and Switzerland)

**Current status:** GatjiCare is currently not distributed in the European Economic Area (EEA), the United Kingdom or Switzerland. The notice below is prepared in advance for the case where distribution in those regions resumes, and this Article applies from that point.

**11.1 Controller and representative.** The controller of GatjiCare is an individual developer, YKSoon, in the Republic of Korea. Contact details are in Article 9. An EU and UK representative will be appointed and stated in this Article when distribution in those regions resumes.

**11.2 Legal basis by purpose.**

| Purpose | Data | Legal basis (GDPR) |
| --- | --- | --- |
| Sign-up, sign-in, operating family spaces, sharing schedules and records | Account, space, schedule and check-in data | Performance of a contract (Art. 6(1)(b)) |
| Sending authentication emails | Email address, email content | Performance of a contract (Art. 6(1)(b)) |
| Sending notifications and preventing duplicates; security and abuse prevention; service stability | Push token, notification log, access information | Legitimate interests (Art. 6(1)(f)) |
| Processing of expected due date | Due date, consent record | Explicit consent (Art. 6(1)(a) and Art. 9(2)(a)) |
| Display of ads (including personalised ads) and storage/access on the device | Advertising identifier, device information, ad interaction data | Consent (Art. 5(3) ePrivacy Directive; IAB TCF consent) (Art. 6(1)(a)) |
| Recording of ad-consent status | Ad-consent status (TCF string) | Legal obligation (Art. 6(1)(c)) and legitimate interests (Art. 6(1)(f)) |
| Retention of purchase records (if a paid licence is offered) | Transaction ID, product ID, purchase date | Legal obligation (Art. 6(1)(c)) |

**11.3 Advertising provider.** Google LLC processes information in providing ads as an independent controller. Storage and access on your device and display of ads (including personalised ads) follow the choice you make on the consent screen. Ads are not requested before consent is given.

**11.4 Your rights.** You may request access, rectification, erasure, restriction of processing, object to processing, data portability (JSON, Article 6), and withdraw consent (for processing based on consent). Withdrawal does not affect the lawfulness of processing before withdrawal. Requests can be made by email (Article 9) or in the App settings.

**11.5 Complaints.** You may lodge a complaint with the supervisory authority of your country of habitual residence, place of work or place of the alleged infringement. UK users may contact the Information Commissioner's Office (ICO); Swiss users may contact the FDPIC.

**11.6 Automated decision-making and profiling.** We do not carry out automated decision-making or profiling with legal or similarly significant effects. The contribution (share) figures are reference summaries of check-ins and agreed weights that you enter, and are not used for decisions with legal or similarly significant effects.

**11.7 International transfers and safeguards.** Transfer countries and bases are listed in the Article 2 table. The Republic of Korea is covered by the European Commission's adequacy decision (Commission Implementing Decision (EU) 2022/254). Transfers to countries without an adequacy decision are made under the safeguards described in Article 2. A copy is available on request via Article 9.
