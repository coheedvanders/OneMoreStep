# Play Data safety form: draft answers

Drafted 2026-12-12 for version 3 (1.0) and entered in Play Console by the owner the same day (reported, not seen from here; whether it was sent for review is not confirmed). Sources: the live privacy policy (dated 2026-12-12), the code, and Google's pages on the [Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469), [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111) and the [AdMob SDK's data](https://developers.google.com/admob/android/privacy/play-data-disclosure).

## Collection and security

| Question | Answer |
|---|---|
| Does the app collect or share user data? | Yes |
| Is all of it encrypted in transit? | Yes |
| Account creation | Other (see "Account and deletion" below) |
| Can users ask for their data to be deleted? | Yes |
| Independent security review | No |
| "Committed to follow the Play Families Policy" badge | Optional; the owner's choice |

## Data types

AWS only processes data for the game, and what other players see is what the player expects to be seen, so neither counts as sharing. Google's ads do.

| Category > type | Shared | Ephemeral | Required | Why collected | Why shared | What it is |
|---|---|---|---|---|---|---|
| Location > Approximate location | Yes | No | Required | App functionality, Advertising, Analytics, Fraud prevention | Advertising, Analytics, Fraud prevention | Country; AdMob's use of the IP address |
| Personal info > Name | No | No | Required | App functionality, Account management, Fraud prevention | | Player name |
| Personal info > User IDs | No | No | Required | App functionality, Account management, Fraud prevention | | Player ID |
| App activity > App interactions | Yes | No | Required | App functionality, Advertising, Analytics, Fraud prevention | Advertising, Analytics, Fraud prevention | Climbs opened and pinned; AdMob's taps, launches, video views |
| App activity > In-app search history | No | Yes | Optional | App functionality | | Searching climbs and help requests |
| App activity > Other user-generated content | No | No | Optional | App functionality, Fraud prevention | | Messages, climbs and their names, issues and suggestions |
| App activity > Other actions | No | No | Required | App functionality, Fraud prevention | | Runs, treats, stars and reactions, help, reports |
| App info and performance > Crash logs | Yes | No | Required | Advertising, Analytics, Fraud prevention | Advertising, Analytics, Fraud prevention | AdMob |
| App info and performance > Diagnostics | Yes | No | Required | Advertising, Analytics, Fraud prevention | Advertising, Analytics, Fraud prevention | AdMob |
| Device or other IDs | Yes | No | Required | App functionality, Account management, Advertising, Analytics, Fraud prevention | Advertising, Analytics, Fraud prevention | The game's random device ID; AdMob's app set ID |

All rows are **collected**. Nothing else is: no email, phone, address, photos, precise location, contacts, files, audio, or payment or purchase data.

## Account and deletion (**Confirmed**, owner, 2026-12-12: the guest counts as an account)

- Account creation method: **Other**. Describe it as: "The game creates a guest account automatically; a recovery code moves it to another device."
- Deletion link: `https://migslab.com/onemorestep/privacy` (its "Deleting your data" wording is live since 2026-12-12).
- Deleting only some data without deleting the account: No.

### Answering an email request

The admin app deletes by player ID, so look the ID up first, in AWS under DynamoDB > Explore items:

1. Table `onemorestep-prod-auth`: `pk` = `USERNAME#` + the player name in lower case, `sk` = `CLAIM`. Copy `UserId`.
2. If they sent a treat code, table `onemorestep-prod-operation`: `pk` = `TREATCODE#` + the code, `sk` = `CLAIM`. Its `UserId` must be the same.
3. In the admin app on PROD, open the player screen, paste the ID and delete.

A player name is public, so without a matching treat code, decide whether the request is really from that player.
