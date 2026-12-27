/**
 * The few Firebase calls that Kaloop needs, over its REST API. Has no React
 * Native imports, so it can be tested against the Firebase emulators.
 */
export interface FirebaseConfig {
  apiKey: string;
  projectId: string;
  /** OAuth client of type "Web", which Google signs the ID token for. */
  webClientId: string;
}

export interface FirebaseHosts {
  identity: string;
  token: string;
  firestore: string;
}

const PRODUCTION_HOSTS: FirebaseHosts = {
  identity: "https://identitytoolkit.googleapis.com",
  token: "https://securetoken.googleapis.com",
  firestore: "https://firestore.googleapis.com",
};

const REQUEST_TIMEOUT_MS = 20_000;

export type FirebaseErrorKind = "network" | "signed-out" | "conflict" | "server";

export class FirebaseError extends Error {
  kind: FirebaseErrorKind;

  constructor(kind: FirebaseErrorKind, message: string) {
    super(message);
    this.name = "FirebaseError";
    this.kind = kind;
  }
}

export interface FirebaseTokens {
  uid: string;
  idToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface StoredDocument {
  id: string;
  payload: string;
  updateTime: string;
}

interface FirestoreDocument {
  name: string;
  fields?: { payload?: { stringValue?: string } };
  updateTime: string;
}

export function createFirebaseClient(
  config: FirebaseConfig,
  hosts: FirebaseHosts = PRODUCTION_HOSTS
) {
  const root = `projects/${config.projectId}/databases/(default)/documents`;
  const collection = (uid: string) => `${root}/users/${uid}/backup`;

  async function send(url: string, init: RequestInit): Promise<any> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response: Response;
    let body: any;
    try {
      response = await fetch(url, { ...init, signal: controller.signal });
      body = await response.json().catch(() => null);
    } catch {
      throw new FirebaseError("network", "Tidak bisa terhubung. Cek internet.");
    } finally {
      clearTimeout(timer);
    }
    if (response.ok) return body;

    const status: string = body?.error?.status ?? "";
    const reason: string = body?.error?.message ?? "";
    if (
      status === "FAILED_PRECONDITION" ||
      status === "ALREADY_EXISTS" ||
      // The guarded document was deleted from another phone.
      status === "NOT_FOUND"
    ) {
      throw new FirebaseError("conflict", "Cadangan berubah di HP lain.");
    }
    if (
      response.status === 401 ||
      /TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH_TOKEN|INVALID_ID_TOKEN/.test(
        reason
      )
    ) {
      throw new FirebaseError("signed-out", "Masuk lagi dengan Google.");
    }
    if (response.status === 429 || status === "RESOURCE_EXHAUSTED") {
      throw new FirebaseError("server", "Penyimpanan cadangan sedang penuh. Catatan di HP tetap aman.");
    }
    throw new FirebaseError(
      "server",
      `Server cadangan menolak (${response.status}).`
    );
  }

  const postJson = (url: string, body: unknown, idToken?: string) =>
    send(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify(body),
    });

  const toDocument = (doc: FirestoreDocument): StoredDocument => ({
    id: doc.name.slice(doc.name.lastIndexOf("/") + 1),
    payload: doc.fields?.payload?.stringValue ?? "",
    updateTime: doc.updateTime,
  });

  const expiresAt = (seconds: string) =>
    // A minute early, so a token does not run out during a request.
    Date.now() + (Number(seconds) - 60) * 1000;

  return {
    async signInWithGoogle(
      googleIdToken: string,
      rawNonce: string
    ): Promise<FirebaseTokens> {
      const postBody = new URLSearchParams({
        id_token: googleIdToken,
        providerId: "google.com",
        nonce: rawNonce,
      }).toString();
      const body = await postJson(
        `${hosts.identity}/v1/accounts:signInWithIdp?key=${config.apiKey}`,
        {
          postBody,
          requestUri: "http://localhost",
          returnSecureToken: true,
        }
      );
      return {
        uid: body.localId,
        idToken: body.idToken,
        refreshToken: body.refreshToken,
        expiresAt: expiresAt(body.expiresIn),
      };
    },

    async refresh(refreshToken: string): Promise<FirebaseTokens> {
      const body = await send(
        `${hosts.token}/v1/token?key=${config.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "refresh_token",
            refresh_token: refreshToken,
          }).toString(),
        }
      );
      return {
        uid: body.user_id,
        idToken: body.id_token,
        refreshToken: body.refresh_token,
        expiresAt: expiresAt(body.expires_in),
      };
    },

    async deleteAccount(idToken: string): Promise<void> {
      await postJson(
        `${hosts.identity}/v1/accounts:delete?key=${config.apiKey}`,
        { idToken }
      );
    },

    async listDocuments(
      uid: string,
      idToken: string
    ): Promise<StoredDocument[]> {
      const documents: StoredDocument[] = [];
      let pageToken = "";
      do {
        const query = new URLSearchParams({ pageSize: "50" });
        if (pageToken) query.set("pageToken", pageToken);
        const body = await send(
          `${hosts.firestore}/v1/${collection(uid)}?${query.toString()}`,
          { headers: { Authorization: `Bearer ${idToken}` } }
        );
        documents.push(...(body.documents ?? []).map(toDocument));
        pageToken = body.nextPageToken ?? "";
      } while (pageToken);
      return documents;
    },

    /**
     * Saves all changes or none. `guard` is refused when that document is no
     * longer at `updateTime`, or already exists when `updateTime` is null.
     */
    async commit(
      uid: string,
      idToken: string,
      changes: {
        upload: Record<string, string>;
        remove: string[];
        guard?: { id: string; updateTime: string | null };
      }
    ): Promise<string> {
      const name = (id: string) => `${collection(uid)}/${id}`;
      const { guard } = changes;
      const writes = [
        ...Object.entries(changes.upload).map(([id, payload]) => ({
          update: {
            name: name(id),
            fields: { payload: { stringValue: payload } },
          },
          updateTransforms: [
            { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" },
          ],
          ...(guard?.id === id
            ? {
                currentDocument: guard.updateTime
                  ? { updateTime: guard.updateTime }
                  : { exists: false },
              }
            : {}),
        })),
        ...changes.remove.map((id) => ({ delete: name(id) })),
      ];
      const body = await postJson(
        `${hosts.firestore}/v1/${root}:commit`,
        { writes },
        idToken
      );
      return body.commitTime;
    },
  };
}

export type FirebaseClient = ReturnType<typeof createFirebaseClient>;
