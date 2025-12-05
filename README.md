# LivePolls Firebase Backend

Backend services for the LivePolls iOS application, providing real-time database, cloud functions, and hosting for universal links.

## Overview

This Firebase project powers the [LivePolls iOS app](/Users/kayzmann/Documents/swift-projects/LivePolls) with:
- **Firestore**: Real-time NoSQL database for polls and votes
- **Cloud Functions**: Serverless backend for push notifications and universal links
- **Hosting**: Static web hosting for poll landing pages and AASA files
- **APNs Integration**: Push notifications for Live Activities

## Project Information

- **Firebase Project ID**: `livepolls-65180`
- **iOS App**: `/Users/kayzmann/Documents/swift-projects/LivePolls`
- **Documentation**: See `DEEP_LINKING_SETUP.md` for detailed configuration

## Tech Stack

- **Runtime**: Node.js 18+
- **Language**: TypeScript
- **Framework**: Firebase Functions v2
- **Database**: Cloud Firestore
- **Hosting**: Firebase Hosting
- **Push Notifications**: APNs (Apple Push Notification service)

## Features

- **Automatic Poll Updates**: Listens for Firestore document changes and triggers notifications
- **Live Activities Support**: Real-time push notifications to iOS lock screen and Dynamic Island
- **Universal Links**: Deep linking support with Apple App Site Association (AASA)
- **Dynamic Landing Pages**: Beautiful HTML pages for shared polls
- **Push Token Management**: Secure storage and retrieval of device tokens
- **JWT Authentication**: Secure APNs authentication using Apple Developer credentials

## Project Structure

```
firebase_livepolls/
├── functions/
│   ├── src/
│   │   ├── index.ts                           # Cloud Functions
│   │   └── apple-app-site-association.json    # AASA file for universal links
│   ├── lib/                                   # Compiled JavaScript
│   ├── package.json                           # Dependencies
│   └── tsconfig.json                          # TypeScript config
├── public/
│   └── index.html                             # Landing page
├── firebase.json                              # Firebase configuration
├── firestore.rules                            # Security rules
├── firestore.indexes.json                     # Database indexes
├── .firebaserc                                # Project aliases
└── README.md                                  # This file
```

## Prerequisites

- Node.js 18 or later
- Firebase CLI: `npm install -g firebase-tools`
- Apple Developer account (for push notifications)
- APNs authentication key (.p8 file)

## Installation

1. **Install Firebase CLI globally**
   ```bash
   npm install -g firebase-tools
   ```

2. **Login to Firebase**
   ```bash
   firebase login
   ```

3. **Install function dependencies**
   ```bash
   cd functions
   npm install
   ```

## Configuration

### 1. APNs Authentication

Update the following in `functions/src/index.ts`:

```typescript
const teamId = "YOUR_TEAM_ID";      // Your Apple Developer Team ID (10 chars)
const keyId = "YOUR_KEY_ID";        // Your APNs key ID (e.g., V6BVXBV29G)
const p8FilePath = `../../AuthKey_${keyId}.p8`;  // Path to your .p8 file
const bundleId = "com.LivePolls.app";
```

**How to get these:**
1. Go to https://developer.apple.com/account
2. Navigate to Certificates, Identifiers & Profiles
3. Keys → Create a new key (or use existing)
4. Enable "Apple Push Notifications service (APNs)"
5. Download the .p8 file
6. Place it in the project root: `AuthKey_XXXXX.p8`

### 2. Universal Links (AASA)

Update `functions/src/apple-app-site-association.json`:

```json
{
  "applinks": {
    "apps": [],
    "details": [
      {
        "appID": "TEAM_ID.com.LivePolls.app",
        "paths": ["/poll/*", "/polls/*"]
      }
    ]
  }
}
```

Replace `TEAM_ID` with your Apple Developer Team ID.

## Cloud Functions

### 1. myFunction (Poll Update Handler)

**Trigger**: Firestore document update on `polls/{pollId}`

**Purpose**: Sends push notifications to Live Activities when poll results change

**Flow**:
```
Poll updated → Function triggered → Fetch push tokens → Send APNs push → Live Activity updates
```

**APNs Payload**:
```json
{
  "aps": {
    "timestamp": 1234567890,
    "event": "update",
    "relevance-score": 100.0,
    "stale-date": 1234567890,
    "content-state": {
      "id": "poll-id",
      "name": "Poll Name",
      "totalCount": 42,
      "option0": { "id": "...", "name": "Option 1", "count": 10 },
      "option1": { "id": "...", "name": "Option 2", "count": 32 }
    }
  }
}
```

### 2. appleAppSiteAssociation (AASA Server)

**Endpoint**: `GET /.well-known/apple-app-site-association`

**Purpose**: Serves Apple App Site Association file for universal links

**Response**: JSON file that tells iOS which URLs should open the app

### 3. poll (Poll Landing Page)

**Endpoint**: `GET /poll/{pollId}`

**Purpose**: Generates dynamic HTML page for shared polls

**Features**:
- Beautiful gradient design
- Shows poll name and vote count
- "Open in LivePolls App" button
- Fallback for users without app installed
- Open Graph meta tags for rich previews

### 4. helloWorld (Health Check)

**Endpoint**: `GET /helloWorld`

**Purpose**: Simple health check endpoint

## Database Schema

### Polls Collection

```typescript
polls/{pollId}
  id: string                    // Poll ID
  name: string                  // Poll question
  totalCount: number            // Total vote count
  option0: {                    // First option (required)
    id: string
    name: string
    count: number
  }
  option1: {                    // Second option (required)
    id: string
    name: string
    count: number
  }
  option2?: {                   // Third option (optional)
    id: string
    name: string
    count: number
  }
  option3?: {                   // Fourth option (optional)
    id: string
    name: string
    count: number
  }
  lastUpdatedOptionId: string   // Last voted option
  createdAt: timestamp
  updatedAt: timestamp
```

### Push Tokens Subcollection

```typescript
polls/{pollId}/push_tokens/{activityId}
  token: string                 // APNs device token (hex)
  activityId: string            // Live Activity ID
  pollId: string                // Parent poll ID
  updatedAt: timestamp
```

## Deployment

### Deploy Everything

```bash
firebase deploy
```

### Deploy Specific Services

```bash
# Functions only
firebase deploy --only functions

# Hosting only
firebase deploy --only hosting

# Firestore rules only
firebase deploy --only firestore:rules
```

## Local Development

### Start Emulators

```bash
firebase emulators:start
```

This starts:
- Functions emulator: `http://localhost:5001`
- Firestore emulator: `http://localhost:8080`
- Hosting emulator: `http://localhost:5000`
- Emulator UI: `http://localhost:4000`

### Connect iOS App to Emulators

The iOS app is already configured to use emulators (see `LivePollsApp.swift`):

```swift
settings.host = "127.0.0.1:8080"
settings.cacheSettings = MemoryCacheSettings()
```

To use production, comment out these lines.

## Testing

### Test AASA File

```bash
# Local
curl http://localhost:5000/.well-known/apple-app-site-association

# Production
curl https://livepolls-65180.web.app/.well-known/apple-app-site-association
```

### Test Poll Landing Page

```bash
# Local
curl http://localhost:5000/poll/your-poll-id

# Production
curl https://livepolls-65180.web.app/poll/your-poll-id
```

### Validate AASA File

Use Apple's validation tool:
```
https://search.developer.apple.com/appsearch-validation-tool/
```

## Security

### Firestore Rules

⚠️ Current rules allow public read/write (development only). For production, implement proper authentication in `firestore.rules`.

### APNs Key Security

- ⚠️ **NEVER** commit `.p8` files to Git (already in `.gitignore`)
- Store APNs keys securely
- Rotate keys periodically

## Monitoring

### View Logs

```bash
# Stream logs
firebase functions:log

# Filter by function
firebase functions:log --only myFunction
```

### Firebase Console

Monitor at: https://console.firebase.google.com/project/livepolls-65180

## Troubleshooting

### Functions Not Deploying

```bash
# Check TypeScript compilation
cd functions
npm run build

# Verify Node.js version
node --version  # Should be 18+
```

### Push Notifications Not Working

1. Verify APNs key is correct (.p8 file)
2. Check Team ID and Key ID match
3. Verify bundle ID matches iOS app
4. Check function logs for errors
5. Ensure push tokens are saved to Firestore

### Universal Links Not Working

1. Verify AASA file is accessible
2. Check Team ID in AASA file
3. Ensure Associated Domains configured in Xcode
4. Reinstall iOS app after AASA changes
5. Test on physical device only (not simulator)

## Additional Documentation

- **iOS Setup**: See `/Users/kayzmann/Documents/swift-projects/LivePolls/README.md`
- **Deep Linking Guide**: See `DEEP_LINKING_SETUP.md` in this directory
- **Firebase Docs**: https://firebase.google.com/docs

## Related Links

- [Firebase Console](https://console.firebase.google.com/project/livepolls-65180)
- [Cloud Functions Docs](https://firebase.google.com/docs/functions)
- [Firestore Docs](https://firebase.google.com/docs/firestore)
- [APNs Documentation](https://developer.apple.com/documentation/usernotifications)

---

**Last Updated**: December 2025
**Firebase Project**: livepolls-65180
**iOS Project**: `/Users/kayzmann/Documents/swift-projects/LivePolls`
