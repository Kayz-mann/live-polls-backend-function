# Firebase Cloud Functions for LivePolls

Firebase Cloud Functions backend for the [LivePolls iOS application](https://github.com/Kayz-mann/live-polls). This project provides real-time push notification support for iOS Live Activities.

## Overview

This Firebase Functions extension enables real-time updates to iOS Live Activities when poll data changes. When users vote on a poll, all devices monitoring that poll receive instant push notifications, updating the Live Activity on their lock screen or Dynamic Island without needing to open the app.

## Features

- **Automatic Poll Update Detection**: Listens for Firestore document changes in the `polls` collection
- **Push Token Management**: Retrieves registered device tokens from Firestore subcollections
- **APNs Integration**: Sends push notifications using Apple Push Notification service (APNs) via HTTP/2
- **Live Activity Support**: Specifically targets iOS Live Activities with proper payload formatting
- **JWT Authentication**: Securely authenticates with APNs using your Apple Developer credentials

## How It Works

1. A user votes on a poll in the iOS app
2. The poll document in Firestore (`polls/{pollId}`) is updated
3. This Cloud Function automatically triggers
4. The function fetches all registered push tokens for that poll
5. Constructs an APNs payload with the updated poll data
6. Sends push notifications to all registered devices
7. Live Activities on users' devices update in real-time

## Setup

### Prerequisites

- Node.js and npm installed
- Firebase CLI installed (`npm install -g firebase-tools`)
- An active Firebase project
- Apple Developer account with:
  - Team ID
  - APNs Key ID
  - APNs Authentication Key (.p8 file)

### Installation

1. Clone this repository:
```bash
cd firebase_livepolls/functions
npm install
```

2. Configure your Apple Developer credentials in `src/index.ts`:
```typescript
const teamId = "YOUR_TEAM_ID";        // Replace with your Apple Team ID
const keyId = "YOUR_KEY_ID";          // Replace with your APNs Key ID
const bundleId = "com.LivePolls.app"; // Your app's bundle identifier
```

3. Place your APNs authentication key file:
- Download your `.p8` file from Apple Developer Portal
- Place it at the path specified in `p8FilePath` (default: `../../AuthKey_${keyId}.p8`)

4. Deploy to Firebase:
```bash
firebase deploy --only functions
```

## Cloud Function Details

### `myFunction` - Poll Update Trigger

**Trigger**: Firestore document update on `polls/{pollId}`

**Process**:
- Extracts the poll ID from the event
- Retrieves updated poll data
- Fetches all push tokens from `polls/{pollId}/push_tokens` subcollection
- Constructs APNs payload with:
  - Current timestamp
  - Update event type
  - Relevance score (100.0 for high priority)
  - Stale date (8 hours from update)
  - Complete poll data (vote counts, options, timestamps)
- Sends push notifications to all registered devices

### `publishToApns` - APNs Notification Handler

**Parameters**:
- `tokens`: Array of device push tokens
- `json`: APNs payload object

**Process**:
- Reads the P8 authentication key
- Generates JWT token for APNs authentication
- Establishes HTTP/2 connection to Apple's push server
- Sends individual push notifications to each token
- Handles responses and errors
- Closes connection after completion

## APNs Payload Structure

```json
{
  "aps": {
    "timestamp": 1234567890,
    "event": "update",
    "relevance-score": 100.0,
    "stale-date": 1234596690,
    "content-state": {
      "id": "poll-id",
      "name": "Poll Name",
      "totalCount": 42,
      "option0": { "id": "...", "name": "Option 1", "count": 10 },
      "option1": { "id": "...", "name": "Option 2", "count": 32 },
      "updatedAt": { "seconds": 1234567890, "nanoseconds": 0 }
    }
  }
}
```

## Related Projects

- **iOS App**: [LivePolls iOS Application](https://github.com/Kayz-mann/live-polls)
- The iOS app handles Live Activity creation, push token registration, and UI rendering

## Firestore Structure

```
polls/
  {pollId}/
    - name: string
    - totalCount: number
    - option0, option1, option2, option3: Option objects
    - createdAt, updatedAt: timestamps

    push_tokens/
      {activityId}/
        - token: string
        - activityId: string
        - pollId: string
        - updatedAt: timestamp
```

## Development

### Local Testing

```bash
cd functions
npm run build
firebase emulators:start
```

### Logs

View function logs:
```bash
firebase functions:log
```

## Security Considerations

- Keep your P8 authentication key secure and never commit it to version control
- Add `.p8` files to `.gitignore`
- Rotate your APNs keys periodically
- Use environment variables for sensitive configuration in production

## Environment

- **Production APNs**: `api.push.apple.com:443`
- **Sandbox APNs**: `api.sandbox.push.apple.com:443` (for development)

To use sandbox APNs for testing, change the `apnsHost` variable in the `publishToApns` function.

## License

This project is part of the LivePolls application ecosystem.

## Support

For issues related to:
- iOS app functionality: See the [main LivePolls repository](https://github.com/Kayz-mann/live-polls)
- Firebase Functions: Open an issue in this repository
- APNs integration: Check Apple's [Push Notification documentation](https://developer.apple.com/documentation/usernotifications)
