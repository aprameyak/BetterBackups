// Required env vars (set in .env or eas.json):
//   EXPO_PUBLIC_GOOGLE_CLIENT_ID — OAuth 2.0 client ID (type: iOS in Google Console)
//   Redirect URI is derived automatically as the reverse client ID scheme:
//   com.googleusercontent.apps.{CLIENT_ID}:/oauth2redirect
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as FileSystem from 'expo-file-system/legacy';

WebBrowser.maybeCompleteAuthSession();

const CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? '';

const discovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
};

// Scopes: drive.file lets us create files; appdata gives an isolated folder.
const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

export function useGoogleAuth() {
  // Google requires the reverse client ID scheme for native OAuth.
  // Create an "iOS" type client in Google Cloud Console — it auto-allowlists this URI.
  const redirectUri = AuthSession.makeRedirectUri({
    scheme: `com.googleusercontent.apps.${CLIENT_ID.split('.')[0]}`,
    path: 'oauth2redirect',
  });
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: CLIENT_ID,
      scopes: SCOPES,
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      extraParams: { access_type: 'offline', prompt: 'consent' },
    },
    discovery
  );
  return { request, response, promptAsync, redirectUri };
}

export async function exchangeGoogleCode(code, redirectUri) {
  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: CLIENT_ID,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }).toString(),
  });
  if (!resp.ok) throw Object.assign(new Error('Google token exchange failed'), { status: resp.status });
  return resp.json();
}

export async function refreshGoogleToken(accountId, refreshToken) {
  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: CLIENT_ID,
      grant_type: 'refresh_token',
    }).toString(),
  });
  if (!resp.ok) throw Object.assign(new Error('Google token refresh failed'), { status: resp.status });
  return resp.json();
}

export async function getGoogleProfile(accessToken) {
  const resp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!resp.ok) throw new Error('Failed to fetch Google profile');
  return resp.json(); // { id, email, ... }
}

export async function getGoogleDriveQuota(accessToken) {
  const resp = await fetch(
    'https://www.googleapis.com/drive/v3/about?fields=storageQuota',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!resp.ok) throw Object.assign(new Error('Failed to fetch Drive quota'), { status: resp.status });
  const data = await resp.json();
  return {
    usedBytes: parseInt(data.storageQuota?.usage ?? '0', 10),
    totalBytes: parseInt(data.storageQuota?.limit ?? String(15 * 1024 * 1024 * 1024), 10),
  };
}

// Uses expo-file-system uploadAsync for binary upload, then patches the filename + parent.
export async function uploadToGoogle(accessToken, uri, filename) {
  // Step 1: upload raw bytes.
  const uploadResp = await FileSystem.uploadAsync(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=media',
    uri,
    {
      httpMethod: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'image/jpeg',
      },
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    }
  );
  if (uploadResp.status >= 400) {
    throw Object.assign(new Error('Google upload failed: ' + uploadResp.status), { status: uploadResp.status });
  }
  const file = JSON.parse(uploadResp.body);

  // Step 2: patch the filename.
  const patchResp = await fetch(
    `https://www.googleapis.com/drive/v3/files/${file.id}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: filename }),
    }
  );
  if (!patchResp.ok) {
    // Non-fatal — file was uploaded, just not renamed.
    console.warn('Google rename failed', patchResp.status);
  }
  return file;
}
