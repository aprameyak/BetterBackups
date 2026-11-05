// Required env vars:
//   EXPO_PUBLIC_DROPBOX_APP_KEY — Dropbox app key (not secret; PKCE flow)
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as FileSystem from 'expo-file-system/legacy';

WebBrowser.maybeCompleteAuthSession();

const APP_KEY = process.env.EXPO_PUBLIC_DROPBOX_APP_KEY ?? '';

const discovery = {
  authorizationEndpoint: 'https://www.dropbox.com/oauth2/authorize',
  tokenEndpoint: 'https://api.dropboxapi.com/oauth2/token',
};

export function useDropboxAuth() {
  const redirectUri = AuthSession.makeRedirectUri({ scheme: 'freepack' });
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: APP_KEY,
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      extraParams: { token_access_type: 'offline' },
      usePKCE: true,
    },
    discovery
  );
  return { request, response, promptAsync, redirectUri };
}

export async function exchangeDropboxCode(code, redirectUri, codeVerifier) {
  const body = new URLSearchParams({
    code,
    client_id: APP_KEY,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
  });
  if (codeVerifier) body.append('code_verifier', codeVerifier);

  const resp = await fetch('https://api.dropboxapi.com/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!resp.ok) throw Object.assign(new Error('Dropbox token exchange failed'), { status: resp.status });
  return resp.json();
}

export async function getDropboxProfile(accessToken) {
  const resp = await fetch('https://api.dropboxapi.com/2/users/get_current_account', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });
  if (!resp.ok) throw new Error('Failed to fetch Dropbox profile');
  const data = await resp.json();
  return { email: data.email };
}

export async function getDropboxQuota(accessToken) {
  const resp = await fetch('https://api.dropboxapi.com/2/users/get_space_usage', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });
  if (!resp.ok) throw Object.assign(new Error('Failed to fetch Dropbox quota'), { status: resp.status });
  const data = await resp.json();
  return {
    usedBytes: data.used ?? 0,
    totalBytes: data.allocation?.allocated ?? 2 * 1024 * 1024 * 1024, // 2 GB free tier
  };
}

export async function uploadToDropbox(accessToken, uri, filename) {
  const resp = await FileSystem.uploadAsync(
    'https://content.dropboxapi.com/2/files/upload',
    uri,
    {
      httpMethod: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/octet-stream',
        'Dropbox-API-Arg': JSON.stringify({
          path: `/FreePack/${filename}`,
          mode: 'add',
          autorename: true,
        }),
      },
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    }
  );
  if (resp.status >= 400) {
    throw Object.assign(new Error('Dropbox upload failed: ' + resp.status), { status: resp.status });
  }
  return JSON.parse(resp.body);
}
