import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AnalysisReviewFooter,
  AnalysisReviewList,
  AnalyzingNote,
} from "@/components/analysis-review";
import { ApiKeyCard } from "@/components/api-key-card";
import { Button } from "@/components/button";
import { CameraInput } from "@/components/camera-input";
import {
  CameraAction,
  CameraPermissionNote,
  CameraStage,
  type FoodScanMode,
} from "@/components/camera-stage";
import { ErrorNote, IconButton, TextLink } from "@/components/controls";
import { FoodSpotlight } from "@/components/food-outlines";
import { HeadStatusBar } from "@/components/head-status-bar";
import { Icon } from "@/components/icon";
import { Field } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import { useAnalysisReview } from "@/hooks/use-analysis-review";
import { useCameraTilt } from "@/hooks/use-camera-tilt";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { getStoredApiKey } from "@/services/api-key-storage";
import { getCameraHeight, rememberCameraHeight } from "@/services/camera-height";
import { getFocalRatio } from "@/services/camera-lens";
import {
  analyzeFoodPhoto,
  correctPhotoFood,
  stripBase64DataPrefix,
} from "@/services/food-photo-analyzer";
import {
  outlineBoxes,
  outlinePhoto,
  SegmenterAccountError,
} from "@/services/food-segmenter";
import { resizeForSegmenter } from "@/services/photo-resize";
import { CAMERA, radius } from "@/theme";
import type { MealType } from "@/types/nutrition";
import { MAX_PHOTO_CONTEXT_LENGTH } from "@/utils/ai-guard";
import { getTodayDateKey } from "@/utils/date";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import { parseMealParamOrDefault } from "@/utils/my-foods";
import { goBackOrHome } from "@/utils/navigation";
import { formatNumber } from "@/utils/number";
import type { PhotoBox, PhotoOutlines } from "@/utils/photo-outlines";
import type { CameraPose } from "@/utils/portion-geometry";

import { BarcodeModeView } from "./barcode-mode-view";

interface SelectedImageState {
  uri: string;
  base64: string;
  mimeType: string;
  camera?: CameraPose;
}

const MAX_PHOTO_CHIPS = 4;
const PHOTO_HEIGHT = 320;

/** Camera for food photos and barcodes, and the check of what a photo contains. */
export function FoodScannerScreen({
  initialMode,
}: {
  initialMode?: FoodScanMode;
} = {}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const params = useLocalSearchParams<{
    meal?: string;
    mode?: string;
    source?: string;
  }>();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { setSelectedDate } = useSwaboga();
  const review = useAnalysisReview();

  const [scanMode, setScanMode] = useState<FoodScanMode>(() =>
    initialMode === "barcode" || params.mode === "barcode" ? "barcode" : "photo"
  );

  useEffect(() => {
    if (initialMode === "barcode" || params.mode === "barcode") {
      setScanMode("barcode");
    }
  }, [initialMode, params.mode]);

  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const didAutoAskRef = useRef(false);
  const [torch, setTorch] = useState(false);

  const [apiKey, setApiKey] = useState<string | null>(null);
  const [segmenterKey, setSegmenterKey] = useState<string | null>(null);
  const [keyLoading, setKeyLoading] = useState(true);

  const [mealType, setMealType] = useState<MealType>(() =>
    parseMealParamOrDefault(params.meal)
  );
  const [contextHint, setContextHint] = useState("");
  const [selectedImage, setSelectedImage] = useState<SelectedImageState | null>(
    null
  );
  const [outlines, setOutlines] = useState<PhotoOutlines>();
  const getTilt = useCameraTilt(scanMode === "photo" && !selectedImage);
  const [capturing, setCapturing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        setKeyLoading(true);
        const [gemini, roboflow] = await Promise.all([
          getStoredApiKey("gemini"),
          getStoredApiKey("roboflow"),
        ]);
        if (active) {
          setApiKey(gemini);
          setSegmenterKey(roboflow);
          setKeyLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  useEffect(() => {
    if (
      scanMode === "photo" &&
      !selectedImage &&
      !didAutoAskRef.current &&
      permission &&
      !permission.granted &&
      permission.canAskAgain
    ) {
      didAutoAskRef.current = true;
      void requestPermission();
    }
  }, [permission, requestPermission, scanMode, selectedImage]);

  // A widget tap always means "log what I am eating now", even when the app was
  // left open on another day, meal, or scan mode. An unsaved photo is kept.
  const prepareForWidgetTap = useEffectEvent(() => {
    if (selectedImage) return;
    setSelectedDate(getTodayDateKey());
    setMealType(parseMealParamOrDefault(undefined));
    setScanMode("photo");
  });

  const openedFromWidget = params.source === "widget";
  useEffect(() => {
    if (!openedFromWidget) return;
    prepareForWidgetTap();
    // Repeat taps reuse this screen with the same params, so listen for the link too.
    const sub = Linking.addEventListener("url", () => prepareForWidgetTap());
    return () => sub.remove();
  }, [openedFromWidget]);

  // The weights the AI gives are still usable without outlines.
  const reportSegmenterError = (err: unknown) => {
    if (err instanceof SegmenterAccountError) showToast(err.message, "error");
    return undefined;
  };

  const outlineFoods = async (key: string, uri: string) => {
    try {
      const found = await outlinePhoto(key, await resizeForSegmenter(uri));
      if (found.foods.length === 0) return undefined;
      setOutlines(found);
      return found;
    } catch (err) {
      return reportSegmenterError(err);
    }
  };

  const outlineAgain = async (
    key: string,
    uri: string,
    boxes: readonly PhotoBox[]
  ) => {
    try {
      const resized = await resizeForSegmenter(uri);
      return await outlineBoxes(key, resized, boxes);
    } catch (err) {
      return reportSegmenterError(err);
    }
  };

  const runAnalysis = async (
    image: SelectedImageState,
    hint: string,
    key: string,
    outlined?: PhotoOutlines
  ) => {
    if (analyzing || saving) return;
    setAnalyzing(true);
    setErrorText(null);
    review.clear();
    try {
      const result = await analyzeFoodPhoto({
        apiKey: key,
        base64Image: image.base64,
        mimeType: image.mimeType,
        userContext: hint,
        mealType,
        outlines: outlined
          ? Promise.resolve(outlined)
          : segmenterKey
            ? outlineFoods(segmenterKey, image.uri)
            : undefined,
        outlineBoxes: segmenterKey
          ? (photo, boxes) => outlineAgain(segmenterKey, photo.uri, boxes)
          : undefined,
        camera: image.camera,
      });
      if (!result.isFood || result.items.length === 0) {
        setErrorText(
          "Makanan di foto ini tidak dikenali. Coba foto ulang dari atas dengan cahaya cukup."
        );
      } else {
        review.load(result, "scan");
        if (result.cameraHeight) void rememberCameraHeight(result.cameraHeight);
        triggerSuccessHaptic();
      }
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Foto ini gagal dihitung."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePickFromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Galeri belum diizinkan",
        "Izinkan akses galeri untuk memilih foto makanan."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) {
      return;
    }

    const asset = result.assets[0];
    const rawBase64 = asset.base64 || asset.uri;
    if (!rawBase64) {
      showToast("Foto ini tidak bisa dibaca. Coba foto lain.", "error");
      return;
    }

    const img: SelectedImageState = {
      uri: asset.uri,
      base64: stripBase64DataPrefix(rawBase64),
      mimeType: asset.mimeType || "image/jpeg",
    };
    setSelectedImage(img);
    setOutlines(undefined);
    if (apiKey) await runAnalysis(img, contextHint, apiKey);
  };

  const handleCaptureLivePhoto = async () => {
    if (capturing || analyzing) return;
    triggerSelectionHaptic();

    if (permission?.granted && cameraRef.current) {
      setCapturing(true);
      const tilt = getTilt();
      const focalRatio = getFocalRatio();
      try {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.7,
          base64: true,
        });
        const rawBase64 = photo.base64 || (photo.uri.startsWith("data:") ? photo.uri : "");
        if (!rawBase64) {
          throw new Error("Kamera belum siap.");
        }
        const img: SelectedImageState = {
          uri: photo.uri,
          base64: stripBase64DataPrefix(rawBase64),
          mimeType: photo.format === "png" ? "image/png" : "image/jpeg",
          camera:
            focalRatio !== undefined && tilt !== undefined
              ? { focalRatio, tilt, height: await getCameraHeight() }
              : undefined,
        };
        setSelectedImage(img);
        if (apiKey) await runAnalysis(img, contextHint, apiKey);
        return;
      } catch {
        // Fall through to library picker when live capture is unavailable (e.g. desktop browser without webcam).
      } finally {
        setCapturing(false);
      }
    }

    await handlePickFromLibrary();
  };

  const handleRetake = () => {
    setSelectedImage(null);
    setOutlines(undefined);
    review.clear();
    setErrorText(null);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setErrorText(null);
    try {
      await review.save(mealType);
      triggerSuccessHaptic();
      showToast(`${review.items.length} makanan tersimpan.`);
      goBackOrHome(router);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan makanan."
      );
    } finally {
      setSaving(false);
    }
  };

  const switchMode = (next: FoodScanMode) => {
    setErrorText(null);
    setTorch(false);
    setScanMode(next);
  };

  if (scanMode === "barcode") {
    return (
      <BarcodeModeView
        mealType={mealType}
        onChangeMealType={setMealType}
        onChangeMode={switchMode}
      />
    );
  }

  if (!selectedImage) {
    const busy = capturing || analyzing;
    return (
      <CameraStage
        mode="photo"
        onChangeMode={switchMode}
        onClose={() => goBackOrHome(router)}
        torch={torch}
        onToggleTorch={() => setTorch(!torch)}
        camera={
          permission?.granted ? (
            <CameraView
              ref={cameraRef}
              style={styles.flexOne}
              facing="back"
              enableTorch={torch}
            />
          ) : null
        }
        overlay={
          !keyLoading && !apiKey ? (
            <ApiKeyCard onSaved={setApiKey} />
          ) : (
            <CameraPermissionNote
              permission={permission}
              onRequest={() => void requestPermission()}
            />
          )
        }
      >
        <View style={styles.row}>
          <CameraInput
            accessibilityLabel="Keterangan makanan"
            placeholder="Keterangan, misalnya: pakai santan"
            maxLength={MAX_PHOTO_CONTEXT_LENGTH}
            value={contextHint}
            onChangeText={setContextHint}
          />
        </View>
        <View style={styles.cameraActions}>
          <CameraAction
            icon="gallery"
            label="Galeri"
            disabled={busy}
            onPress={() => void handlePickFromLibrary()}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ambil foto"
            disabled={busy}
            onPress={() => void handleCaptureLivePhoto()}
            style={({ pressed }) => [
              styles.shutterRing,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.shutter}>
              {capturing ? (
                <ActivityIndicator color={CAMERA.onHighlight} />
              ) : (
                <Icon name="camera" size={30} color={CAMERA.onHighlight} />
              )}
            </View>
          </Pressable>
          <CameraAction
            icon="pen"
            label="Tulis saja"
            onPress={() =>
              router.replace({
                pathname: "/add-food",
                params: { meal: mealType },
              })
            }
          />
        </View>
      </CameraStage>
    );
  }

  const hiddenChips = review.items.length - MAX_PHOTO_CHIPS;
  const retakeLink = (
    <TextLink
      title="Foto ulang"
      disabled={analyzing || saving}
      onPress={handleRetake}
    />
  );

  return (
    <View style={[styles.flexOne, { backgroundColor: palette.surface }]}>
      <HeadStatusBar />
      <ScrollView keyboardShouldPersistTaps="handled">
        <View style={styles.photo}>
          <Image
            accessibilityLabel="Foto makanan Anda"
            source={{ uri: selectedImage.uri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          {outlines ? (
            <FoodSpotlight
              photo={outlines}
              labels={review.entries.map(({ key, food }) => ({
                key,
                name: food.base.name,
                outlines: food.base.outlines ?? [],
              }))}
              width={screenWidth}
              height={PHOTO_HEIGHT}
              busy={analyzing}
            />
          ) : null}
          <IconButton
            icon="back"
            label="Kembali ke kamera"
            color={CAMERA.bg}
            background="#FFFFFF"
            disabled={analyzing || saving}
            onPress={handleRetake}
            style={{ marginTop: insets.top + 12 }}
          />
          {outlines ? null : (
            <View style={styles.chips}>
              {review.items.slice(0, MAX_PHOTO_CHIPS).map((item, index) => (
                <ThemedText
                  key={review.entries[index].key}
                  variant="caption"
                  numberOfLines={1}
                  style={styles.chip}
                >
                  {item.name} {formatNumber(item.calories)}
                </ThemedText>
              ))}
              {hiddenChips > 0 ? (
                <ThemedText variant="caption" style={styles.chip}>
                  +{hiddenChips}
                </ThemedText>
              ) : null}
            </View>
          )}
        </View>

        <View style={[styles.sheet, { backgroundColor: palette.surface }]}>
          {analyzing ? (
            <AnalyzingNote
              title={outlines ? "Menghitung porsi dan gizi" : "Mengenali makanan"}
            />
          ) : !apiKey ? (
            <ApiKeyCard
              onSaved={(key) => {
                setApiKey(key);
                void runAnalysis(selectedImage, contextHint, key);
              }}
            />
          ) : (
            <>
              {review.analysis ? (
                <AnalysisReviewList
                  review={review}
                  photo={outlines}
                  onCorrect={(food, correction) =>
                    correctPhotoFood({
                      apiKey,
                      base64Image: selectedImage.base64,
                      mimeType: selectedImage.mimeType,
                      food,
                      foods: review.entries.map((entry) => entry.food.base),
                      correction,
                      outlines,
                      camera: selectedImage.camera,
                    })
                  }
                  apiKey={apiKey}
                  mealType={mealType}
                  onChangeMealType={setMealType}
                  headerRight={retakeLink}
                />
              ) : null}
              {errorText ? <ErrorNote message={errorText} /> : null}
              <View style={styles.row}>
                <Field
                  accessibilityLabel="Keterangan untuk hitung ulang"
                  placeholder="Keterangan, misalnya: pakai santan"
                  maxLength={MAX_PHOTO_CONTEXT_LENGTH}
                  value={contextHint}
                  onChangeText={setContextHint}
                />
                <Button
                  title="Hitung ulang"
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onPress={() =>
                    void runAnalysis(
                      selectedImage,
                      contextHint,
                      apiKey,
                      outlines
                    )
                  }
                />
              </View>
              {review.analysis ? null : (
                <View style={styles.retry}>
                  <Button title="Foto ulang" onPress={handleRetake} />
                  <Button
                    title="Pilih dari galeri"
                    variant="secondary"
                    onPress={() => void handlePickFromLibrary()}
                  />
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
      {review.analysis && !analyzing ? (
        <AnalysisReviewFooter
          review={review}
          mealType={mealType}
          saving={saving}
          onSave={() => void handleSaveAll()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  pressed: {
    opacity: 0.75,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cameraActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  shutterRing: {
    width: 86,
    height: 86,
    borderWidth: 4,
    borderColor: CAMERA.highlight,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  shutter: {
    width: 68,
    height: 68,
    borderRadius: radius.full,
    backgroundColor: CAMERA.highlight,
    alignItems: "center",
    justifyContent: "center",
  },
  photo: {
    height: PHOTO_HEIGHT,
    paddingHorizontal: 16,
    paddingBottom: 30,
    justifyContent: "space-between",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    maxWidth: "100%",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: CAMERA.bg,
    color: CAMERA.text,
    fontWeight: "700",
  },
  sheet: {
    marginTop: -18,
    padding: 20,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderCurve: "continuous",
    gap: 14,
  },
  retry: {
    gap: 6,
  },
});
