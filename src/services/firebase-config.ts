import type { FirebaseConfig } from "@/services/firebase";

/**
 * From google-services.json. These values only name the project; the rules in
 * firestore.rules protect the data. Null hides the account screens.
 */
export const FIREBASE_CONFIG: FirebaseConfig | null = {
  apiKey: "AIzaSyA-KmXBwGFmAQNyzLQnv7TcySczdhKidJc",
  projectId: "kaloop-79851",
  webClientId:
    "73444419755-k5gde6e47hh1k3lv31mhh5eqdto9s8ss.apps.googleusercontent.com",
};
