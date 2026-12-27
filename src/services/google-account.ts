import * as Crypto from "expo-crypto";

/** Loaded on first use, because the native part does not exist on the web. */
const loadGoogleSignIn = () => import("react-native-nitro-google-signin");

export interface GoogleAccount {
  idToken: string;
  /** Firebase checks it against the hash inside the ID token. */
  rawNonce: string;
  email: string;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Opens Google's account sheet. Resolves to null when the user closes it. */
export async function pickGoogleAccount(
  webClientId: string
): Promise<GoogleAccount | null> {
  const rawNonce = toHex(await Crypto.getRandomBytesAsync(32));
  const nonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    rawNonce
  );
  const { GoogleOneTapSignIn, GoogleSignInError } = await loadGoogleSignIn();
  try {
    GoogleOneTapSignIn.configure({ webClientId, nonce });
    const response = await GoogleOneTapSignIn.presentExplicitSignIn();
    if (response.type !== "success" || !response.data) return null;
    return {
      idToken: response.data.idToken,
      rawNonce,
      email: response.data.user.email ?? "Akun Google",
    };
  } catch (error) {
    if (error instanceof GoogleSignInError) {
      if (error.code === "SIGN_IN_CANCELLED") return null;
      if (error.code === "PLAY_SERVICES_NOT_AVAILABLE") {
        throw new Error("HP ini tidak punya layanan Google Play yang aktif.");
      }
    }
    throw new Error("Tidak bisa masuk dengan Google. Coba lagi.");
  }
}

export async function forgetGoogleAccount(): Promise<void> {
  // The Kaloop session is already gone, so a failure here changes nothing.
  await loadGoogleSignIn()
    .then(({ GoogleOneTapSignIn }) => GoogleOneTapSignIn.signOut())
    .catch(() => {});
}
