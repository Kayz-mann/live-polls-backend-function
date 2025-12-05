/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import { onRequest } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";

// Start writing functions
// https://firebase.google.com/docs/functions/typescript

const fs = require("fs");
const jwt = require("jsonwebtoken");
const http2 = require("node:http2");

const { initializeApp } = require("firebase-admin/app");
const { onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { getFirestore } = require("firebase-admin/firestore");

const teamId = "YOUR_TEAM_ID";
const keyId = "YOUR_KEY_ID";
const p8FilePath = `../../AuthKey_${keyId}`;
const bundleId = "com.LivePolls.app";

initializeApp();
const db = getFirestore();
exports.myFunction = onDocumentUpdated("polls/{pollId}", async (event) => {
  const pollId = event.params.pollId;
  const updatedPoll = event.data.after.data();

  console.log(updatedPoll);
  const tokenQuerySnapshot = await db
    .collection(`polls/${pollId}/push_tokens`)
    .get();
  let tokens: string[] = [];

  tokenQuerySnapshot.forEach((doc: { id: string }) => {
    tokens.push(doc.id);
  });

  if (tokens.length > 0) {
    const date = new Date();
    const unixTimestamp = Math.floor(date.getTime() / 1000);
    const json = {
      aps: {
        timestamp: unixTimestamp,
        event: "update",
        "relevance-score": 100.0,
        "stale-date": unixTimestamp + 60 * 60 * 8,
        "content-state": {
          ...updatedPoll,
          createdAt: null,
          updatedAt: {
            seconds: updatedPoll.updatedAt.seconds,
            nanoseconds: updatedPoll.updatedAt.nanoseconds,
          },
        },
      },
    };
    publishToApns(tokens, json);
  }
});

function publishToApns(tokens: string[], json: any) {
  // Read the p8 private key file
  const p8 = fs.readFileSync(p8FilePath, "utf8");

  // Create JWT token for APNs authentication
  const jwtToken = jwt.sign(
    {
      iss: teamId,
      iat: Math.floor(Date.now() / 1000),
    },
    p8,
    {
      algorithm: "ES256",
      header: {
        alg: "ES256",
        kid: keyId,
      },
    }
  );

  // APNs production server
  const apnsHost = "api.push.apple.com";
  const apnsPort = 443;

  // Create HTTP/2 client
  const client = http2.connect(`https://${apnsHost}:${apnsPort}`);

  client.on("error", (err: any) => {
    console.error("HTTP/2 client error:", err);
  });

  // Send notification to each token
  tokens.forEach((token) => {
    const path = `/3/device/${token}`;

    const headers = {
      ":method": "POST",
      ":scheme": "https",
      ":path": path,
      authorization: `bearer ${jwtToken}`,
      "apns-push-type": "liveactivity",
      "apns-topic": `${bundleId}.push-type.liveactivity`,
      "apns-priority": "10",
    };

    const req = client.request(headers);

    req.on("response", (headers: any) => {
      const status = headers[":status"];
      console.log(`Push notification sent to ${token}: ${status}`);
    });

    req.on("error", (err: any) => {
      console.error(`Error sending to ${token}:`, err);
    });

    req.write(JSON.stringify(json));
    req.end();
  });

  // Close the client after all requests are sent
  setTimeout(() => {
    client.close();
  }, 5000);
}

export const helloWorld = onRequest(
  (request: any, response: { send: (arg0: string) => void }) => {
    logger.info("Hello logs!", { structuredData: true });
    response.send("Hello from Firebase!");
  }
);

// Serve Apple App Site Association file for universal links
export const appleAppSiteAssociation = onRequest((request, response) => {
  const aasa = require("./apple-app-site-association.json");
  response.setHeader("Content-Type", "application/json");
  response.status(200).send(aasa);
});

// Universal link redirect endpoint for sharing polls
export const poll = onRequest(async (request, response) => {
  const pollId = request.path.split("/").pop();

  if (!pollId) {
    response.status(400).send("Poll ID is required");
    return;
  }

  // Check if poll exists
  try {
    const pollDoc = await db.collection("polls").doc(pollId).get();

    if (!pollDoc.exists) {
      response.status(404).send("Poll not found");
      return;
    }

    const pollData = pollDoc.data();

    // Generate a simple HTML page with meta tags for sharing
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${pollData?.name || "Live Poll"}</title>
    <meta property="og:title" content="${pollData?.name || "Join this Live Poll"}" />
    <meta property="og:description" content="Vote now and see results in real-time!" />
    <meta property="og:type" content="website" />
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            margin: 0;
            padding: 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            text-align: center;
        }
        .container {
            max-width: 500px;
            background: rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(10px);
            border-radius: 20px;
            padding: 40px;
            box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.37);
        }
        h1 {
            font-size: 2em;
            margin-bottom: 20px;
        }
        .poll-id {
            font-family: 'Courier New', monospace;
            background: rgba(0, 0, 0, 0.2);
            padding: 10px 20px;
            border-radius: 10px;
            margin: 20px 0;
            font-size: 1.1em;
        }
        .btn {
            display: inline-block;
            background: white;
            color: #667eea;
            padding: 15px 30px;
            border-radius: 25px;
            text-decoration: none;
            font-weight: 600;
            margin-top: 20px;
            transition: transform 0.2s;
        }
        .btn:hover {
            transform: scale(1.05);
        }
        .info {
            margin-top: 20px;
            font-size: 0.9em;
            opacity: 0.9;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>📊 ${pollData?.name || "Live Poll"}</h1>
        <p>Join this poll and vote in real-time!</p>
        <div class="poll-id">Poll ID: ${pollId}</div>
        <p class="info">Total votes: ${pollData?.totalCount || 0}</p>
        <a href="livepolls://poll/${pollId}" class="btn">Open in LivePolls App</a>
        <p class="info" style="margin-top: 30px; font-size: 0.8em;">
            Don't have the app? Download LivePolls to participate!
        </p>
    </div>
</body>
</html>
    `;

    response.setHeader("Content-Type", "text/html");
    response.status(200).send(html);
  } catch (error) {
    logger.error("Error fetching poll:", error);
    response.status(500).send("Error loading poll");
  }
});
