// Required env vars:
//   EXPO_PUBLIC_ONEDRIVE_CLIENT_ID — Azure app registration client ID
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as FileSystem from 'expo-file-system/legacy';

WebBrowser.maybeCompleteAuthSession();

const CLIENT_ID = process.env.EXPO_PUBLIC_ONEDRIVE_CLIENT_ID ?? '';

const discovery = {
  authorizationEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
  tokenEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
};

const SCOPES = ['Files.ReadWrite.AppFolder', 'offline_access', 'User.Read'];

export function useOneDriveAuth() {
  const redirectUri = AuthSession.makeRedirectUri({ scheme: 'freepack' });
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: CLIENT_ID,
      scopes: SCOPES,
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
    },
    discovery
  );
  return { request, response, promptAsync, redirectUri };
}

export async function exchangeOneDriveCode(code, redirectUri) {
  const resp = await fetch(
    'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: CLIENT_ID,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    }
  );
  if (!resp.ok) throw Object.assign(new Error('OneDrive token exchange failed'), { status: resp.status });
  return resp.json();
}

export async function refreshOneDriveToken(refreshToken) {
  const resp = await fetch(
    'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: CLIENT_ID,
        grant_type: 'refresh_token',
      }).toString(),
    }
  );
  if (!resp.ok) throw Object.assign(new Error('OneDrive token refresh failed'), { status: resp.status });
  return resp.json();
}

export async function getOneDriveProfile(accessToken) {
  const resp = await fetch(
    'https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!resp.ok) throw new Error('Failed to fetch OneDrive profile');
  const data = await resp.json();
  return { email: data.mail || data.userPrincipalName };
}

export async function getOneDriveQuota(accessToken) {
  const resp = await fetch(
    'https://graph.microsoft.com/v1.0/me/drive',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!resp.ok) throw Object.assign(new Error('Failed to fetch OneDrive quota'), { status: resp.status });
  const data = await resp.json();
  return {
    usedBytes: data.quota?.used ?? 0,
    totalBytes: data.quota?.total ?? 5 * 1024 * 1024 * 1024, // 5 GB free tier
  };
}

export async function uploadToOneDrive(accessToken, uri, filename) {
  const uploadUrl = `https://graph.microsoft.com/v1.0/me/drive/special/approot:/${encodeURIComponent(filename)}:/content`;
  const resp = await FileSystem.uploadAsync(uploadUrl, uri, {
    httpMethod: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'image/jpeg',
    },
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
  });
  if (resp.status >= 400) {
    throw Object.assign(new Error('OneDrive upload failed: ' + resp.status), { status: resp.status });
  }
  return JSON.parse(resp.body);
}
