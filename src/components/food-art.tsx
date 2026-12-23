import { Image } from "expo-image";

import { type FoodArtName, inferFoodArt } from "@/utils/food-icon";

const ART: Record<FoodArtName, number> = {
  ayam: require("../../assets/foods/ayam.png"),
  bayam: require("../../assets/foods/bayam.png"),
  biskuit: require("../../assets/foods/biskuit.png"),
  daging: require("../../assets/foods/daging.png"),
  gado: require("../../assets/foods/gado.png"),
  ikan: require("../../assets/foods/ikan.png"),
  jeruk: require("../../assets/foods/jeruk.png"),
  kuah: require("../../assets/foods/kuah.png"),
  mie: require("../../assets/foods/mie.png"),
  nasi: require("../../assets/foods/nasi.png"),
  "piring-kecil": require("../../assets/foods/piring-kecil.png"),
  pisang: require("../../assets/foods/pisang.png"),
  roti: require("../../assets/foods/roti.png"),
  susu: require("../../assets/foods/susu.png"),
  tahu: require("../../assets/foods/tahu.png"),
  teh: require("../../assets/foods/teh.png"),
  telur: require("../../assets/foods/telur.png"),
  "telur-rebus": require("../../assets/foods/telur-rebus.png"),
  tempe: require("../../assets/foods/tempe.png"),
};

/** Drawing that stands for a food, chosen from its name. */
export function FoodArt({
  foodName,
  size = 42,
}: {
  foodName: string;
  size?: number;
}) {
  return (
    <Image
      accessible={false}
      source={ART[inferFoodArt(foodName)]}
      style={{ width: size, height: size }}
      contentFit="contain"
    />
  );
}
