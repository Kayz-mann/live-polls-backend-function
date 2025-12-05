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
